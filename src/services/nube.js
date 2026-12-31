import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  runTransaction,
  setDoc,
} from "firebase/firestore";
import { contenido, estaPendiente, paraFirebase } from "../utils/fusion.js";
import { guardarFoto, leerFoto } from "./almacen.js";
import {
  avisarCambioDeDatos,
  getPendientes,
  guardarDescartados,
  HOJAS,
  leerTodo,
  marcarSubido,
  recibirDeFirebase,
} from "./datos.js";

const COLECCIONES = {
  Prestamos: "prestamos",
  Gastos: "gastos",
  Ingresos: "ingresos",
  Config: "config",
};
const CLAVE_CUENTA = "ff_datos_cuenta";
// Un documento de Firestore admite hasta 1 MiB; las fotos van en partes.
const LARGO_PARTE = 900_000;

// modo: "celular" (sin cuenta), "conectando", "conectado", "reconectar" (la
// sesión venció) u "otra-cuenta" (los datos del celular son de otra cuenta).
let estado = { modo: "celular", ultimaVez: null, error: null };
let conexion = null;
const oyentes = new Set();

const cambiarEstado = (cambios) => {
  estado = { ...estado, ...cambios };
  oyentes.forEach((oyente) => oyente());
};
export const getEstadoNube = () => ({
  ...estado,
  pendientes: getPendientes().length,
});
export const alCambiarNube = (oyente) => {
  oyentes.add(oyente);
  return () => oyentes.delete(oyente);
};
export const hayCuenta = () => estado.modo !== "celular";
export const getUid = () => conexion?.uid;

// Al día: ya llegó lo de Firebase y no queda nada del celular por subir.
export const estaAlDia = () =>
  !!conexion &&
  conexion.recibidas.size === HOJAS.length &&
  getPendientes().length === 0;

export const desconectarNube = (modo = "celular") => {
  conexion?.cortar.forEach((cortar) => cortar());
  conexion = null;
  cambiarEstado({ modo, error: null });
};

export const conectarNube = (db, { uid, email }) => {
  if (conexion?.uid === uid) return;
  desconectarNube();
  const duenio = JSON.parse(localStorage.getItem(CLAVE_CUENTA) || "null");
  if (duenio && duenio.uid !== uid) {
    cambiarEstado({
      modo: "otra-cuenta",
      error: `Los datos de este celular son de ${duenio.email || "otra cuenta"}. Iniciá sesión con esa cuenta.`,
    });
    return;
  }
  localStorage.setItem(CLAVE_CUENTA, JSON.stringify({ uid, email }));
  conexion = { db, uid, recibidas: new Set(), cortar: [] };
  cambiarEstado({ modo: "conectando", error: null });
  escuchar(conexion);
};

const fallo = (error) => {
  console.warn("[Firebase]", error);
  cambiarEstado({
    error:
      error.code === "permission-denied"
        ? "Firebase rechazó el acceso. Hay que revisar sus reglas."
        : error.code === "unavailable"
          ? "No hay conexión con Firebase."
          : `Error con Firebase: ${error.message}`,
  });
};

const escuchar = (con) => {
  con.cortar.forEach((cortar) => cortar());
  con.cortado = false;
  con.cortar = HOJAS.map((hoja) => {
    // De a uno por hoja, para no mezclar dos avisos seguidos.
    let turno = Promise.resolve();
    return onSnapshot(
      collection(con.db, `usuarios/${con.uid}/${COLECCIONES[hoja]}`),
      { includeMetadataChanges: true },
      (foto) => {
        // Sin conexión Firestore contesta con una lista vacía de su memoria. Solo
        // vale lo que confirma el servidor.
        if (foto.metadata.fromCache) return;
        const remotos = foto.docs.map((d) => ({ ...d.data(), ID: d.id }));
        turno = turno
          .then(async () => {
            if (con !== conexion) return;
            await recibirDeFirebase(hoja, remotos);
            con.recibidas.add(hoja);
            if (con.recibidas.size === HOJAS.length) {
              cambiarEstado({ modo: "conectado", error: null });
              await sincronizarNube();
              await bajarFotos(con);
            }
          })
          .catch(fallo);
      },
      (error) => {
        con.cortado = true;
        fallo(error);
      },
    );
  });
};

const refFoto = (con, id) => doc(con.db, `usuarios/${con.uid}/fotos/${id}`);

const subirFotos = async (con, ids) => {
  for (const id of ids) {
    const foto = await leerFoto(id);
    if (!foto || (await getDoc(refFoto(con, id))).exists()) continue;
    const partes = Math.ceil(foto.length / LARGO_PARTE);
    for (let i = 0; i < partes; i++) {
      await setDoc(refFoto(con, `${id}_${i}`), {
        datos: foto.slice(i * LARGO_PARTE, (i + 1) * LARGO_PARTE),
      });
    }
    // Va último: si existe, están todas las partes.
    await setDoc(refFoto(con, id), { partes });
  }
};

const bajarFotos = async (con) => {
  let nuevas = 0;
  for (const { _fotos = [], _borrado } of leerTodo("Gastos")) {
    if (_borrado) continue;
    for (const id of _fotos) {
      if (await leerFoto(id)) continue;
      const indice = await getDoc(refFoto(con, id));
      if (!indice.exists()) continue;
      let foto = "";
      for (let i = 0; i < indice.data().partes; i++) {
        foto += (await getDoc(refFoto(con, `${id}_${i}`))).data().datos;
      }
      await guardarFoto(id, foto);
      nuevas++;
    }
  }
  if (nuevas > 0) avisarCambioDeDatos();
};

const subir = async (con, hoja, registro) => {
  await subirFotos(con, registro._fotos || []);
  const ref = doc(
    con.db,
    `usuarios/${con.uid}/${COLECCIONES[hoja]}/${registro.ID}`,
  );
  const subido = await runTransaction(con.db, async (tx) => {
    const actual = (await tx.get(ref)).data();
    // Otro celular guardó algo más nuevo: llega solo y se resuelve al recibirlo.
    if (actual?._updatedAt > registro._updatedAt) return false;
    if (
      actual &&
      actual._updatedAt !== registro._subido &&
      contenido(actual) !== contenido(registro)
    ) {
      await guardarDescartados(hoja, [{ ...actual, ID: registro.ID }]);
    }
    tx.set(ref, paraFirebase(registro));
    return true;
  });
  if (subido) marcarSubido(hoja, registro.ID, registro._updatedAt);
};

let enCurso = null;
let repetir = false;
// Sube lo pendiente. Solo después de haber recibido lo que hay en Firebase, para
// comparar antes de escribir.
export const sincronizarNube = () => {
  repetir = true;
  enCurso ??= (async () => {
    while (repetir) {
      repetir = false;
      const con = conexion;
      if (!con || !navigator.onLine) return;
      if (con.cortado) escuchar(con);
      if (con.recibidas.size < HOJAS.length) return;
      let error = null;
      let intentos = 0;
      for (const { hoja, registro } of getPendientes()) {
        if (con !== conexion) return;
        // Pudo cambiar mientras subían los anteriores.
        const actual = leerTodo(hoja).find((r) => r.ID === registro.ID);
        if (!actual || !estaPendiente(actual)) continue;
        intentos++;
        try {
          await subir(con, hoja, actual);
        } catch (e) {
          error = e;
          if (e.code === "unavailable") break;
        }
      }
      if (error) fallo(error);
      else if (intentos > 0 || estado.error)
        cambiarEstado({ error: null, ultimaVez: new Date().toISOString() });
    }
  })().finally(() => {
    enCurso = null;
  });
  return enCurso;
};
