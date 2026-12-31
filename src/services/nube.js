import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  runTransaction,
  setDoc,
} from "firebase/firestore";
import {
  contenido,
  estaPendiente,
  mudar,
  paraFirebase,
} from "../utils/fusion.js";
import { guardarFoto, leerFoto } from "./almacen.js";
import {
  avisarCambioDeDatos,
  getPendientes,
  guardarDescartados,
  guardarTodo,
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
// De quién son los datos del celular: { uid, email, familia, nombre }.
const CLAVE_CUENTA = "ff_datos_cuenta";
// Cambio de lugar pedido desde este celular: { destino, llevar }.
const CLAVE_MUDANZA = "ff_mudanza";
// Un documento de Firestore admite hasta 1 MiB; las fotos van en partes.
const LARGO_PARTE = 900_000;

// modo: "celular" (sin cuenta), "conectando", "conectado", "reconectar" (la
// sesión venció), "otra-cuenta" (los datos del celular son de otra cuenta) o
// "fuera-de-familia" (la cuenta ya no es parte de la familia).
// familia: null o { id, duenio, miembros: [{ uid, nombre }] }.
let estado = { modo: "celular", ultimaVez: null, error: null, familia: null };
let conexion = null;
const oyentes = new Set();

const cambiarEstado = (cambios) => {
  estado = { ...estado, ...cambios };
  oyentes.forEach((oyente) => oyente());
};
export const getEstadoNube = () => ({
  ...estado,
  uid: conexion?.uid,
  pendientes: getPendientes().length,
});
export const alCambiarNube = (oyente) => {
  oyentes.add(oyente);
  return () => oyentes.delete(oyente);
};
export const hayCuenta = () => estado.modo !== "celular";

const getCuenta = () =>
  JSON.parse(localStorage.getItem(CLAVE_CUENTA) || "null");
const guardarCuenta = (cambios) =>
  localStorage.setItem(
    CLAVE_CUENTA,
    JSON.stringify({ ...getCuenta(), ...cambios }),
  );

// El nombre de la persona en la familia. Sin familia alcanza con el texto de
// siempre, porque hay una sola.
export const quienSoy = (sinFamilia) => {
  const cuenta = getCuenta();
  return (cuenta?.familia && cuenta.nombre) || sinFamilia;
};

// Al día: ya llegó lo de Firebase y no queda nada del celular por subir.
export const estaAlDia = () =>
  !!conexion &&
  conexion.recibidas.size === HOJAS.length &&
  getPendientes().length === 0;

export const desconectarNube = (modo = "celular") => {
  conexion?.cortarPerfil?.();
  conexion?.cortar.forEach((cortar) => cortar());
  conexion = null;
  cambiarEstado({ modo, error: null, familia: null });
};

export const conectarNube = (db, { uid, email }) => {
  if (conexion?.uid === uid) return;
  desconectarNube();
  const cuenta = getCuenta();
  if (cuenta && cuenta.uid !== uid) {
    cambiarEstado({
      modo: "otra-cuenta",
      error: `Los datos de este celular son de ${cuenta.email || "otra cuenta"}. Iniciá sesión con esa cuenta.`,
    });
    return;
  }
  guardarCuenta({ uid, email });
  conexion = {
    db,
    uid,
    // Dónde están los datos del celular y dónde dice la cuenta que van.
    familia: cuenta?.familia || null,
    destino: undefined,
    vuelta: 0,
    recibidas: new Set(),
    cortar: [],
  };
  cambiarEstado({ modo: "conectando", error: null });
  escucharPerfil(conexion);
};

const rutaDe = (con) =>
  con.familia ? `familias/${con.familia}` : `usuarios/${con.uid}`;

// El perfil dice si la cuenta es parte de una familia. Va primero, para no unir
// datos con el lugar equivocado.
const escucharPerfil = (con) => {
  con.cortarPerfil?.();
  con.perfilCortado = false;
  con.cortarPerfil = onSnapshot(
    doc(con.db, `usuarios/${con.uid}`),
    { includeMetadataChanges: true },
    (perfil) => {
      if (perfil.metadata.fromCache || perfil.metadata.hasPendingWrites) return;
      const primera = con.destino === undefined;
      con.destino = perfil.data()?.familia || null;
      if (primera) escuchar(con);
      revisarLugar(con).catch(fallo);
    },
    (error) => {
      con.perfilCortado = true;
      fallo(error);
    },
  );
};

// Lleva los datos del celular al lugar que dice la cuenta. Si lo pidió esta
// persona desde acá, ya eligió si los lleva; si no, primero se sube todo a donde
// estaban y después se muestra lo del lugar nuevo.
const revisarLugar = async (con) => {
  if (con !== conexion || con.destino === undefined) return;
  if (con.destino === con.familia) return;
  const pedido = JSON.parse(localStorage.getItem(CLAVE_MUDANZA) || "null");
  const propio = !!pedido && pedido.destino === con.destino;
  if (!propio && !con.sinAcceso && !estaAlDia()) return;
  const llevar = propio && pedido.llevar;
  const { destino } = con;
  // Lo que no llegó a subirse y no se lleva queda en el respaldo.
  let guardado;
  while (!llevar && guardado !== JSON.stringify(getPendientes())) {
    const pendientes = getPendientes();
    guardado = JSON.stringify(pendientes);
    for (const { hoja, registro } of pendientes) {
      await guardarDescartados(hoja, [registro]);
    }
  }
  if (con !== conexion || con.familia === destino) return;
  // Desde acá no hay esperas: los datos y su lugar cambian juntos.
  con.vuelta++;
  for (const hoja of HOJAS) {
    guardarTodo(hoja, llevar ? mudar(leerTodo(hoja), con.uid, !!destino) : []);
  }
  guardarCuenta({ familia: destino });
  localStorage.removeItem(CLAVE_MUDANZA);
  con.familia = destino;
  con.sinAcceso = false;
  con.recibidas.clear();
  cambiarEstado({ modo: "conectando", error: null, familia: null });
  escuchar(con);
  avisarCambioDeDatos();
};

// Para crear una familia, sumarse o salir: hace falta que todo esté subido, así
// lo que queda en el lugar anterior está completo.
export const prepararMudanza = async ({ sinRevisar = false } = {}) => {
  await sincronizarNube();
  if (!conexion || !navigator.onLine || (!sinRevisar && !estaAlDia())) {
    throw new Error(
      "Hace falta internet, la cuenta de Google conectada y que esté todo guardado.",
    );
  }
  const con = conexion;
  if (!sinRevisar) await bajarFotos(con);
  return {
    db: con.db,
    uid: con.uid,
    familia: con.familia,
    // `cambiar` es la transacción que mueve la cuenta en Firebase.
    mudarse: async (destino, llevar, cambiar) => {
      localStorage.setItem(CLAVE_MUDANZA, JSON.stringify({ destino, llevar }));
      await cambiar();
      con.destino = destino;
      await revisarLugar(con);
    },
  };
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

// El perfil se pudo leer y la familia no: sacaron a esta cuenta. Si está
// saliendo por su cuenta, de eso se ocupa la mudanza.
const perderAcceso = (con) => {
  const pedido = JSON.parse(localStorage.getItem(CLAVE_MUDANZA) || "null");
  if (pedido && pedido.destino !== con.familia) return;
  con.cortar.forEach((cortar) => cortar());
  con.cortado = true;
  con.sinAcceso = true;
  cambiarEstado({
    modo: "fuera-de-familia",
    error: "Ya no sos parte de la cuenta familiar.",
  });
  revisarLugar(con).catch(fallo);
};

const escucharFamilia = (con, vuelta) =>
  onSnapshot(
    doc(con.db, rutaDe(con)),
    (foto) => {
      const datos = foto.data();
      if (!datos || vuelta !== con.vuelta) return;
      const nombre = datos.miembros[con.uid]?.nombre;
      if (nombre) guardarCuenta({ nombre });
      cambiarEstado({
        familia: {
          id: con.familia,
          duenio: datos.duenio,
          miembros: Object.entries(datos.miembros)
            .map(([uid, miembro]) => ({ uid, nombre: miembro.nombre }))
            .sort((a, b) => a.nombre.localeCompare(b.nombre)),
        },
      });
    },
    // Firebase avisa acá enseguida; las otras escuchas pueden tardar.
    (error) => {
      if (vuelta !== con.vuelta || con !== conexion) return;
      if (error.code === "permission-denied") perderAcceso(con);
    },
  );

const escuchar = (con) => {
  con.cortar.forEach((cortar) => cortar());
  con.cortado = false;
  const vuelta = ++con.vuelta;
  const sigue = () => con === conexion && vuelta === con.vuelta;
  con.cortar = HOJAS.map((hoja) => {
    // De a uno por hoja, para no mezclar dos avisos seguidos.
    let turno = Promise.resolve();
    return onSnapshot(
      collection(con.db, `${rutaDe(con)}/${COLECCIONES[hoja]}`),
      { includeMetadataChanges: true },
      (foto) => {
        // Sin conexión Firestore contesta con una lista vacía de su memoria. Solo
        // vale lo que confirma el servidor.
        if (foto.metadata.fromCache) return;
        const remotos = foto.docs.map((d) => ({ ...d.data(), ID: d.id }));
        turno = turno
          .then(async () => {
            await recibirDeFirebase(hoja, remotos, sigue);
            if (!sigue()) return;
            con.sinAcceso = false;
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
        if (!sigue()) return;
        con.cortado = true;
        fallo(error);
        if (con.familia && error.code === "permission-denied") {
          perderAcceso(con);
        }
      },
    );
  });
  if (con.familia) con.cortar.push(escucharFamilia(con, vuelta));
};

const refFoto = (con, id) => doc(con.db, `${rutaDe(con)}/fotos/${id}`);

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
  const { vuelta } = con;
  await subirFotos(con, registro._fotos || []);
  const ref = doc(con.db, `${rutaDe(con)}/${COLECCIONES[hoja]}/${registro.ID}`);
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
  if (subido && vuelta === con.vuelta)
    marcarSubido(hoja, registro.ID, registro._updatedAt);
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
      if (con.perfilCortado) escucharPerfil(con);
      if (con.cortado) escuchar(con);
      if (con.recibidas.size < HOJAS.length) return;
      const { vuelta } = con;
      let error = null;
      let intentos = 0;
      for (const { hoja, registro } of getPendientes()) {
        if (con !== conexion || vuelta !== con.vuelta) break;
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
      await revisarLugar(con);
    }
  })().finally(() => {
    enCurso = null;
  });
  return enCurso;
};
