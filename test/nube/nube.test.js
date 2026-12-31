// Contra el emulador de Firestore: npm run test:nube
import "../entorno.js";
import { ls } from "../entorno.js";
import test, { after } from "node:test";
import assert from "node:assert/strict";
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  setDoc,
} from "firebase/firestore";
import { abrir, cerrar, hasta } from "./emulador.js";

const fotoGrande = "data:image/jpeg;base64," + "A1b2".repeat(500_000);
ls.setItem(
  "ff_local_db_prestamos",
  JSON.stringify([
    {
      ID: "P-1",
      "Familiar/Persona": "Ana",
      "Monto Total": "100",
      "Saldo Pendiente": "0",
    },
  ]),
);
ls.setItem(
  "ff_local_db_gastos",
  JSON.stringify([
    { ID: "G-1", Fecha: "2026-09-01", Monto: "10", ticketFotos: [fotoGrande] },
  ]),
);
const datos = await import("../../src/services/datos.js");
const nube = await import("../../src/services/nube.js");
const db = abrir("ana");
const otro = abrir("ana");
const en = (base, ruta) => doc(base, `usuarios/ana/${ruta}`);

after(async () => {
  nube.desconectarNube();
  await cerrar();
});

test("primera conexión: une, sube y no pierde nada", async () => {
  // Lo que dejó la app original: el préstamo sin la cuota pagada, y un gasto más.
  await setDoc(en(otro, "prestamos/P-1"), {
    ID: "P-1",
    "Familiar/Persona": "Ana",
    "Monto Total": "100",
    "Saldo Pendiente": "100",
    _updatedAt: "2026-09-02T00:00:00.000Z",
  });
  await setDoc(en(otro, "gastos/G-2"), {
    ID: "G-2",
    Fecha: "2026-09-02",
    Monto: "20",
    _updatedAt: "2026-09-02T00:00:00.000Z",
  });
  nube.conectarNube(db, { uid: "ana", email: "ana@example.com" });
  await hasta(() => nube.estaAlDia(), "quedar al día");
  assert.equal(
    (await getDoc(en(otro, "prestamos/P-1"))).data()["Saldo Pendiente"],
    "0",
  );
  const g1 = (await getDoc(en(otro, "gastos/G-1"))).data();
  assert.equal(g1.Monto, "10");
  assert.equal(g1.ticketFotos, undefined);
  assert.equal((await datos.leerRegistros("Gastos")).length, 2);
  const partes = await getDocs(collection(otro, "usuarios/ana/fotos"));
  assert.equal(partes.size, 4);
  const texto = [0, 1, 2]
    .map((i) => partes.docs.find((d) => d.id.endsWith(`_${i}`)).data().datos)
    .join("");
  assert.equal(texto, fotoGrande);
  assert.equal((await datos.armarRespaldo()).descartados.length, 1);
});
test("un cambio de otro celular llega solo", async () => {
  await setDoc(en(otro, "gastos/G-2"), {
    ID: "G-2",
    Fecha: "2026-09-02",
    Monto: "25",
    _v: 2,
    _updatedAt: new Date().toISOString(),
  });
  await hasta(
    () => datos.leerTodo("Gastos").some((g) => g.Monto === "25"),
    "recibir el cambio",
  );
});
test("sin conexión queda pendiente y se sube al volver", async () => {
  navigator.onLine = false;
  await datos.agregarRegistro("Ingresos", [
    "2027-01-01",
    "Sueldo",
    "Enero",
    "500",
    "Yo",
    "Efectivo",
  ]);
  assert.equal(datos.getColaPendiente().length, 1);
  navigator.onLine = true;
  await datos.sincronizarCola();
  assert.equal(datos.getColaPendiente().length, 0);
  assert.equal(
    (await getDocs(collection(otro, "usuarios/ana/ingresos"))).size,
    1,
  );
});
test("si se borra algo en Firebase, el celular lo repone", async () => {
  await deleteDoc(en(otro, "gastos/G-1"));
  await hasta(
    async () => (await getDoc(en(otro, "gastos/G-1"))).exists(),
    "reponer",
  );
});
test("un borrado en el celular viaja como borrado", async () => {
  await datos.eliminarGasto("G-2");
  await datos.sincronizarCola();
  assert.equal((await getDoc(en(otro, "gastos/G-2"))).data()._borrado, true);
});
test("las reglas cierran los datos de otra cuenta y los que no tienen sesión", async () => {
  const leo = abrir("leo");
  await assert.rejects(getDoc(en(leo, "gastos/G-1")), {
    code: "permission-denied",
  });
  await assert.rejects(setDoc(doc(leo, "usuarios/default_user/gastos/x"), {}), {
    code: "permission-denied",
  });
});
test("otra cuenta en el mismo celular no mezcla los datos", async () => {
  nube.conectarNube(abrir("leo"), { uid: "leo", email: "leo@example.com" });
  assert.equal(nube.getEstadoNube().modo, "otra-cuenta");
  assert.equal(nube.estaAlDia(), false);
});
