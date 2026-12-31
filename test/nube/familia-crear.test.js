// Este celular es el de Eva, que crea la familia. Teo usa Firebase directo.
import { ls } from "../entorno.js";
import test, { after } from "node:test";
import assert from "node:assert/strict";
import {
  collection,
  deleteField,
  doc,
  getDoc,
  getDocs,
  runTransaction,
  setDoc,
  updateDoc,
} from "firebase/firestore";
import { abrir, cerrar, hasta } from "./emulador.js";

ls.setItem(
  "ff_local_db_prestamos",
  JSON.stringify([
    { ID: "P-1234", "Familiar/Persona": "Ana", "Monto Total": "100" },
  ]),
);
ls.setItem(
  "ff_local_db_gastos",
  JSON.stringify([
    {
      ID: "G-1",
      Fecha: "2027-01-01",
      Monto: "10",
      ticketFotos: ["data:image/png;base64,AAAA"],
    },
  ]),
);
const datos = await import("../../src/services/datos.js");
const nube = await import("../../src/services/nube.js");
const flia = await import("../../src/services/familia.js");
const teo = abrir("teo");
const pia = abrir("pia");
let familia;
const enFamilia = (db, ruta) => doc(db, `familias/${familia}/${ruta}`);
const negado = { code: "permission-denied" };

const sumarA = (db, uid, codigo, cambios = {}) =>
  runTransaction(db, async (tx) => {
    tx.update(doc(db, `familias/${familia}`), {
      [`miembros.${uid}`]: { nombre: uid, codigo },
      ...cambios,
    });
    tx.delete(doc(db, `invitaciones/${codigo}`));
    tx.set(doc(db, `usuarios/${uid}`), { familia }, { merge: true });
  });

after(async () => {
  nube.desconectarNube();
  await cerrar();
});

test("crear la familia lleva lo que había, con fotos", async () => {
  nube.conectarNube(abrir("eva"), { uid: "eva", email: "eva@example.com" });
  await hasta(nube.estaAlDia, "conectar");
  assert.equal(nube.quienSoy("Yo"), "Yo");
  await flia.crearFamilia("Eva");
  await hasta(() => nube.estaAlDia() && nube.getEstadoNube().familia, "crear");
  const estado = nube.getEstadoNube();
  familia = estado.familia.id;
  assert.deepEqual(estado.familia.miembros, [{ uid: "eva", nombre: "Eva" }]);
  assert.equal(nube.quienSoy("Yo"), "Eva");
  // El número corto se podría repetir con el de otra persona.
  assert.equal((await datos.leerRegistros("Prestamos"))[0].ID, "P-1234-eva");
  const [gasto] = await datos.leerRegistros("Gastos", { fotos: true });
  assert.equal(gasto.ticketFotos.length, 1);
});
test("sin invitación no se puede ver ni entrar", async () => {
  await assert.rejects(getDoc(doc(teo, `familias/${familia}`)), negado);
  await assert.rejects(getDoc(enFamilia(teo, "gastos/G-1")), negado);
  await assert.rejects(sumarA(teo, "teo", "INVENTADO123"), negado);
  await assert.rejects(getDocs(collection(teo, "invitaciones")), negado);
  await assert.rejects(
    setDoc(doc(teo, "invitaciones/TRAMPA"), {
      familia,
      vence: new Date(Date.now() + 1000),
    }),
    negado,
  );
});
test("con el código entra una sola persona, y no puede tomar el control", async () => {
  const codigo = (await flia.invitar()).replaceAll("-", "");
  await assert.rejects(sumarA(teo, "teo", codigo, { duenio: "teo" }), negado);
  await sumarA(teo, "teo", codigo);
  assert.equal((await getDoc(enFamilia(teo, "gastos/G-1"))).data().Monto, "10");
  await assert.rejects(sumarA(pia, "pia", codigo), negado);
  await assert.rejects(
    updateDoc(doc(teo, `familias/${familia}`), {
      "miembros.eva": deleteField(),
    }),
    negado,
  );
  await assert.rejects(getDoc(doc(teo, "usuarios/eva/gastos/G-1")), negado);
  await hasta(
    () => nube.getEstadoNube().familia.miembros.length === 2,
    "verlo",
  );
});
test("lo que carga otra persona aparece en este celular", async () => {
  await setDoc(enFamilia(teo, "gastos/G-teo"), {
    ID: "G-teo",
    Fecha: "2027-01-02",
    Monto: "30",
    "Pagado por": "Teo",
    _v: 2,
    _updatedAt: new Date().toISOString(),
  });
  await hasta(
    () => datos.leerTodo("Gastos").some((g) => g.ID === "G-teo"),
    "recibirlo",
  );
});
test("quien administra puede sacar a otra persona", async () => {
  await flia.sacarDeFamilia("teo");
  await assert.rejects(getDoc(enFamilia(teo, "gastos/G-1")), negado);
});
test("al salir la última persona, todo vuelve a su cuenta", async () => {
  await flia.salirDeFamilia(false);
  await hasta(nube.estaAlDia, "volver");
  assert.equal(nube.getEstadoNube().familia, null);
  assert.equal((await datos.leerRegistros("Gastos")).length, 2);
  // Vuelve a ser el mismo préstamo de antes, no uno repetido.
  const prestamos = await datos.leerRegistros("Prestamos");
  assert.deepEqual(
    prestamos.map((p) => p.ID),
    ["P-1234"],
  );
});
