import test from "node:test";
import assert from "node:assert/strict";
import { ls } from "./entorno.js";
import { hoyTexto } from "../src/utils/fecha.js";
import { correrMes, resumenDelMes } from "../src/utils/mes.js";
import { coincide } from "../src/utils/busqueda.js";
import { proximosAvisos } from "../src/utils/avisos.js";

ls.setItem(
  "ff_local_db_prestamos",
  JSON.stringify([
    {
      ID: "P-1",
      Tipo: "Dado (Presté)",
      "Familiar/Persona": "Ana",
      "Monto Total": "150",
      "Saldo Pendiente": "100",
      Estado: "Parcial",
      Cuotas: [
        { numero: 1, monto: 50, estado: "Pagada", fechaPago: "2026-10-01" },
        { numero: 2, monto: 50, estado: "Pendiente" },
        { numero: 3, monto: 50, estado: "Pendiente" },
      ],
    },
  ]),
);
const datos = await import("../src/services/datos.js");
const { registrarCuota, saldarPrestamo } =
  await import("../src/services/movimientos.js");
const prestamo = async () => (await datos.leerRegistros("Prestamos"))[0];
const visible = ({ Estado, Cuotas, "Saldo Pendiente": saldo }) => ({
  Estado,
  Cuotas,
  saldo,
});

test("cobrar una cuota se puede deshacer", async () => {
  const antes = await prestamo();
  const deshacer = await registrarCuota(antes, 2);
  assert.equal((await prestamo())["Saldo Pendiente"], "50");
  assert.equal((await datos.leerRegistros("Ingresos")).length, 1);
  await deshacer();
  assert.deepEqual(visible(await prestamo()), visible(antes));
  assert.equal((await datos.leerRegistros("Ingresos")).length, 0);
});

test("saldar anota lo que faltaba y no cambia las cuotas ya pagadas", async () => {
  const antes = await prestamo();
  const deshacer = await saldarPrestamo(antes, "Transferencia");
  const [ingreso] = await datos.leerRegistros("Ingresos");
  assert.equal(ingreso.Monto, 100);
  assert.equal(ingreso["Medio de Pago"], "Transferencia");
  const saldado = await prestamo();
  assert.equal(saldado["Saldo Pendiente"], "0");
  assert.equal(saldado.Cuotas[0].fechaPago, "2026-10-01");
  assert.equal(saldado.Cuotas[2].estado, "Pagada");
  await deshacer();
  assert.deepEqual(visible(await prestamo()), visible(antes));
  assert.equal((await datos.leerRegistros("Ingresos")).length, 0);
});

test("saldar sin dinero no anota nada", async () => {
  const deshacer = await saldarPrestamo(await prestamo(), "");
  assert.equal((await prestamo()).Estado, "Cancelado");
  assert.equal((await datos.leerRegistros("Ingresos")).length, 0);
  await deshacer();
});

test("un registro eliminado se puede recuperar", async () => {
  await datos.eliminarPrestamo("P-1");
  assert.equal(await prestamo(), undefined);
  await datos.actualizarPrestamo("P-1", { _borrado: false });
  assert.equal((await prestamo())["Familiar/Persona"], "Ana");
});

test("hoy es la fecha del celular, también de noche", () => {
  assert.equal(hoyTexto(new Date(2026, 11, 31, 23, 50)), "2026-12-31");
});

test("el resumen del mes compara hasta el mismo día y no cuenta préstamos", () => {
  const gasto = (Fecha, Categoría, Monto) => ({ Fecha, Categoría, Monto });
  const gastos = [
    gasto("2027-01-05", "Comida", "100"),
    gasto("2027-01-08", "Salud", "300"),
    gasto("2027-01-08", "Préstamos", "9999"),
    gasto("2026-12-10", "Comida", "150"),
    gasto("2026-12-11", "Comida", "5000"),
  ];
  const enero = resumenDelMes(gastos, "2027-01", "2027-01-10");
  assert.equal(enero.total, 400);
  assert.equal(enero.totalAnterior, 150);
  assert.equal(enero.nombreAnterior, "diciembre");
  assert.deepEqual(
    enero.categorias.map((c) => c.nombre),
    ["Salud", "Comida"],
  );
  assert.equal(resumenDelMes(gastos, "2026-12", "2027-01-10").total, 5150);
  assert.equal(correrMes("2027-01", -1), "2026-12");
});

test("la búsqueda ignora acentos y puntos de miles", () => {
  const campos = ["Compra de la semana", "Educación", "48250"];
  assert.ok(coincide("educacion", campos));
  assert.ok(coincide("compra 48.250", campos));
  assert.ok(coincide("  ", campos));
  assert.ok(!coincide("compra nafta", campos));
});

test("avisa el día anterior y el mismo día, sin decir montos", () => {
  const avisos = proximosAvisos(
    [
      {
        ID: "P-9",
        Tipo: "Recibido (Me prestaron)",
        Persona: "Beto",
        Cuotas: [
          { numero: 1, monto: 777, fechaVencimiento: "2026-12-20" },
          { numero: 2, monto: 777, fechaVencimiento: "2027-01-01" },
        ],
      },
    ],
    [],
    [],
    new Date(2026, 11, 31, 9, 0),
  );
  assert.deepEqual(
    avisos.map((a) => [a.title, a.at.getDate(), a.at.getHours()]),
    [
      ["Mañana le pagás a Beto", 31, 10],
      ["Hoy le pagás a Beto", 1, 10],
    ],
  );
  assert.ok(!JSON.stringify(avisos).includes("777"));
});
