import {
  collection,
  deleteField,
  doc,
  getDoc,
  runTransaction,
  Timestamp,
} from "firebase/firestore";
import { prepararMudanza } from "./nube.js";

// Sin letras ni números que se confundan al dictarlos.
const LETRAS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const HORAS_INVITACION = 48;

const perfil = (db, uid) => doc(db, `usuarios/${uid}`);
const refFamilia = (db, id) => doc(db, `familias/${id}`);
const refInvitacion = (db, codigo) => doc(db, `invitaciones/${codigo}`);

const explicar = async (accion) => {
  try {
    return await accion();
  } catch (error) {
    if (error.code === "permission-denied") {
      throw new Error(
        "Firebase no lo permitió. Puede que falte publicar sus reglas nuevas.",
      );
    }
    throw error;
  }
};

const exigirNombre = (nombre) => {
  const limpio = String(nombre || "").trim();
  if (!limpio) throw new Error("Falta tu nombre.");
  return limpio.slice(0, 40);
};

// Los datos de quien la crea pasan a ser los de la familia.
export const crearFamilia = (nombre) =>
  explicar(async () => {
    const miNombre = exigirNombre(nombre);
    const { db, uid, familia, mudarse } = await prepararMudanza();
    if (familia) throw new Error("Ya sos parte de una cuenta familiar.");
    const { id } = doc(collection(db, "familias"));
    await mudarse(id, true, () =>
      runTransaction(db, async (tx) => {
        tx.set(refFamilia(db, id), {
          duenio: uid,
          creada: new Date().toISOString(),
          miembros: { [uid]: { nombre: miNombre } },
        });
        tx.set(perfil(db, uid), { familia: id }, { merge: true });
      }),
    );
  });

// Devuelve un código que sirve una sola vez.
export const invitar = () =>
  explicar(async () => {
    const { db, uid, familia } = await prepararMudanza();
    if (!familia) throw new Error("Primero hay que crear la cuenta familiar.");
    const codigo = [...crypto.getRandomValues(new Uint8Array(12))]
      .map((n) => LETRAS[n % LETRAS.length])
      .join("");
    await runTransaction(db, async (tx) => {
      tx.set(refInvitacion(db, codigo), {
        familia,
        creadaPor: uid,
        vence: Timestamp.fromMillis(Date.now() + HORAS_INVITACION * 3600_000),
      });
    });
    return codigo.match(/.{4}/g).join("-");
  });

const limpiarCodigo = (codigo) => {
  const limpio = String(codigo || "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
  if (limpio.length !== 12) {
    throw new Error("El código tiene 12 letras y números.");
  }
  return limpio;
};

// `llevar`: sumar a la familia lo que esta persona ya tenía cargado. Si no, eso
// queda guardado aparte en su cuenta.
export const sumarse = (codigo, nombre, llevar) =>
  explicar(async () => {
    const miNombre = exigirNombre(nombre);
    const limpio = limpiarCodigo(codigo);
    const { db, uid, familia, mudarse } = await prepararMudanza();
    if (familia) throw new Error("Ya sos parte de una cuenta familiar.");
    const ref = refInvitacion(db, limpio);
    const invitacion = (await getDoc(ref)).data();
    if (!invitacion || invitacion.vence.toMillis() < Date.now()) {
      throw new Error("El código venció o ya se usó. Pedí uno nuevo.");
    }
    await mudarse(invitacion.familia, llevar, () =>
      runTransaction(db, async (tx) => {
        tx.update(refFamilia(db, invitacion.familia), {
          [`miembros.${uid}`]: { nombre: miNombre, codigo: limpio },
        });
        tx.delete(ref);
        tx.set(
          perfil(db, uid),
          { familia: invitacion.familia },
          { merge: true },
        );
      }),
    );
  });

// `llevar`: quedarse con una copia de lo de la familia. La última persona en
// salir se la lleva siempre, porque después nadie más podría verla.
export const salirDeFamilia = (llevar) =>
  explicar(async () => {
    const { db, uid, familia, mudarse } = await prepararMudanza();
    if (!familia) return;
    const ref = refFamilia(db, familia);
    const { miembros } = (await getDoc(ref)).data();
    const ultima = Object.keys(miembros).length === 1;
    await mudarse(null, llevar || ultima, () =>
      runTransaction(db, async (tx) => {
        const datos = (await tx.get(ref)).data();
        const quedan = Object.keys(datos.miembros).filter((m) => m !== uid);
        tx.update(ref, {
          [`miembros.${uid}`]: deleteField(),
          ...(datos.duenio === uid && quedan.length > 0
            ? { duenio: quedan.sort()[0] }
            : {}),
        });
        tx.set(perfil(db, uid), { familia: null }, { merge: true });
      }),
    );
  });

export const sacarDeFamilia = (uid) =>
  explicar(async () => {
    const { db, familia } = await prepararMudanza();
    await runTransaction(db, async (tx) => {
      tx.update(refFamilia(db, familia), {
        [`miembros.${uid}`]: deleteField(),
      });
    });
  });

// Para quien fue sacado de la familia: vuelve a lo que tenía en su cuenta.
export const volverAMisDatos = () =>
  explicar(async () => {
    const { db, uid, mudarse } = await prepararMudanza({ sinRevisar: true });
    await mudarse(null, false, () =>
      runTransaction(db, async (tx) => {
        tx.set(perfil(db, uid), { familia: null }, { merge: true });
      }),
    );
  });
