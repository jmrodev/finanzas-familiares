import test from "node:test";
import assert from "node:assert/strict";
import { ls } from "./entorno.js";

const foto = "data:image/jpeg;base64,AAAA";
ls.setItem(
  "ff_local_db_gastos",
  JSON.stringify([
    { ID: "G-1", Fecha: "2026-09-01", Monto: "10", ticketFotos: [foto] },
    { ID: "G-1", Fecha: "2026-09-01", Monto: "20", Ticket: "-" },
  ]),
);
ls.setItem(
  "ff_local_db_prestamos",
  JSON.stringify([
    {
      ID: "P-1",
      Tipo: "Dado (Presté)",
      "Familiar/Persona": "Ana",
      "Monto Total": "100",
      Cuotas: [
        { numero: 1, monto: 50, estado: "Pendiente" },
        { numero: 2, monto: 50, estado: "Pendiente" },
      ],
    },
  ]),
);
const datos = await import("../src/services/datos.js");

test("pasa los datos de la app original sin perder nada", async () => {
  const gastos = await datos.leerRegistros("Gastos", { fotos: true });
  assert.deepEqual(
    gastos.map((g) => g.Monto),
    ["10", "20"],
  );
  assert.notEqual(gastos[0].ID, gastos[1].ID);
  assert.deepEqual(gastos[0].ticketFotos, [foto]);
  assert.ok(!ls.getItem("ff_local_db_gastos").includes(foto));
  const { original } = await datos.armarRespaldo();
  assert.ok(original.ff_local_db_gastos.includes(foto));
});
test("pagar una cuota deja el préstamo y el ingreso pendientes de subir", async () => {
  await datos.pagarCuota("P-1", 1, "2027-01-05");
  const [p] = await datos.leerRegistros("Prestamos");
  assert.equal(p["Saldo Pendiente"], "50");
  assert.ok(p._updatedAt);
  assert.equal((await datos.leerRegistros("Ingresos"))[0].Monto, 50);
});
test("borrar oculta el registro pero conserva el borrado", async () => {
  const [g] = await datos.leerRegistros("Gastos");
  await datos.eliminarGasto(g.ID);
  assert.equal((await datos.leerRegistros("Gastos")).length, 1);
  assert.equal(datos.leerTodo("Gastos").length, 2);
});
test("rechaza un archivo que no es un respaldo", async () => {
  await assert.rejects(datos.restaurarRespaldo("hola"), /no es un respaldo/);
  await assert.rejects(datos.restaurarRespaldo('{"a":1}'), /no es un respaldo/);
});
test("la configuración se reemplaza, se borra y se vuelve a crear", async () => {
  await datos.guardarConfig("tope-Super / Comida", { monto: 1, viejo: true });
  await datos.guardarConfig("tope-Super / Comida", { monto: 2 });
  const [tope, ...resto] = await datos.leerConfig();
  assert.equal(resto.length, 0);
  assert.equal(tope.ID, "tope-Super - Comida");
  assert.equal(tope.monto, 2);
  assert.equal(tope.viejo, undefined);
  await datos.eliminarConfig("tope-Super / Comida");
  assert.equal((await datos.leerConfig()).length, 0);
  await datos.guardarConfig("tope-Super / Comida", { monto: 3 });
  assert.equal((await datos.leerConfig())[0].monto, 3);
});
