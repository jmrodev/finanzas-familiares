import test from "node:test";
import assert from "node:assert/strict";
import { ls } from "./entorno.js";
import { hoyTexto } from "../src/utils/fecha.js";
import { formatearDe, monedaDe, montoHoy } from "../src/utils/moneda.js";
import { valorEnFecha } from "../src/utils/uva.js";
import { calcularTotales } from "../src/utils/totales.js";
import {
  deFijo,
  fijosPorAnotar,
  vencimientoEnMes,
} from "../src/utils/fijos.js";
import { proximosAvisos } from "../src/utils/avisos.js";
import { avisoDeTope } from "../src/utils/topes.js";

const cuotas = (monto) => [
  { numero: 1, monto, estado: "Pendiente" },
  { numero: 2, monto, estado: "Pendiente" },
];
const base = (ID, monto, campos) => ({
  ID,
  Tipo: "Dado (Presté)",
  "Familiar/Persona": "Ana",
  "Monto Total": String(monto * 2),
  "Saldo Pendiente": String(monto * 2),
  Estado: "Pendiente",
  Cuotas: cuotas(monto),
  ...campos,
});
const enUSD = base("P-USD", 50, { Moneda: "USD" });
const enUVA = base("P-UVA", 1000, { Ajuste: "UVA", "UVA inicial": 1000 });
const enPesos = base("P-ARS", 100);
ls.setItem("ff_local_db_prestamos", JSON.stringify([enUSD, enUVA, enPesos]));

const datos = await import("../src/services/datos.js");
const { registrarCuota, saldarPrestamo } =
  await import("../src/services/movimientos.js");
const { eliminarFijo, guardarFijo, guardarTope, omitirFijo } =
  await import("../src/services/planes.js");
const { generarCodigoPrestamo, importarPrestamo, leerCodigoPrestamo } =
  await import("../src/services/prestamoCompartido.js");
const buscar = async (ID) =>
  (await datos.leerRegistros("Prestamos")).find((p) => p.ID === ID);
const ingresos = () => datos.leerRegistros("Ingresos");

test("sin elegir nada, un préstamo es en pesos y no se ajusta", () => {
  assert.equal(monedaDe(enPesos), "ARS");
  assert.equal(montoHoy(enPesos, 100, 1500), 100);
});

test("con inflación sube lo mismo que la UVA; sin su valor queda igual", () => {
  assert.equal(montoHoy(enUVA, 1000, 1100), 1100);
  assert.equal(montoHoy(enUVA, 1000, null), 1000);
  assert.equal(formatearDe(enUSD, 50, 1100), "US$ 50");
});

test("los dólares no se suman con los pesos", () => {
  const totales = calcularTotales([enUSD, enUVA, enPesos], [], [], 1100);
  assert.equal(totales.meDeben, 2400);
  assert.equal(totales.meDebenUSD, 100);
});

test("la UVA de una fecha, o ninguna si la lista está vieja", () => {
  const lista = [
    { fecha: "2026-12-30", valor: 10 },
    { fecha: "2027-01-02", valor: 12 },
  ];
  assert.equal(valorEnFecha(lista, "2027-01-01"), 10);
  assert.equal(valorEnFecha(lista, "2027-01-20"), null);
  assert.equal(valorEnFecha(lista, "2026-12-01"), null);
});

test("una cuota en dólares cobrada en dólares no suma pesos", async () => {
  const deshacer = await registrarCuota(enUSD, 1, "Dólares", {
    montoPagado: 0,
  });
  assert.equal((await buscar("P-USD"))["Saldo Pendiente"], "50");
  assert.equal((await ingresos()).length, 0);
  await deshacer();
  assert.equal((await buscar("P-USD"))["Saldo Pendiente"], "100");
});

test("cobrada en pesos anota los pesos y baja el saldo en dólares", async () => {
  const deshacer = await registrarCuota(enUSD, 1, "Efectivo", {
    montoPagado: 75000,
    cotizacion: 1500,
  });
  const prestamo = await buscar("P-USD");
  assert.equal(prestamo["Saldo Pendiente"], "50");
  assert.equal(prestamo.Cuotas[0].cotizacion, 1500);
  assert.equal((await ingresos())[0].Monto, 75000);
  await deshacer();
  assert.equal((await ingresos()).length, 0);
});

test("saldar uno ajustado anota lo pagado y lo reparte en las cuotas", async () => {
  const deshacer = await saldarPrestamo(enUVA, "Efectivo", {
    montoPagado: 2200,
  });
  const prestamo = await buscar("P-UVA");
  assert.equal(prestamo.Estado, "Cancelado");
  assert.deepEqual(
    prestamo.Cuotas.map((c) => c.montoPagado),
    [1100, 1100],
  );
  assert.equal((await ingresos())[0].Monto, 2200);
  await deshacer();
});

test("el código compartido lleva la moneda, y lo aclara para la app vieja", async () => {
  for (const prestamo of [enUSD, enUVA, enPesos]) {
    const codigo = leerCodigoPrestamo(generarCodigoPrestamo(prestamo));
    const { id } = await importarPrestamo(codigo, "Beto");
    const importado = await buscar(id);
    assert.equal(monedaDe(importado), monedaDe(prestamo));
    assert.equal(importado["UVA inicial"], prestamo["UVA inicial"]);
    assert.equal(importado.Observaciones, "Importado de Beto:");
  }
  assert.match(
    leerCodigoPrestamo(generarCodigoPrestamo(enUSD)).observaciones,
    /dólares/,
  );
});

const gas = {
  ID: "F-1",
  Tipo: "fijo",
  Detalle: "Gas",
  Categoría: "Servicios",
  Monto: "100",
  Día: "31",
  Desde: "2026-12",
};
const meses = (config, gastos, hoy) =>
  fijosPorAnotar(config, gastos, hoy).map((p) => p.mes);

test("un gasto fijo se propone hasta que se anota o se omite", () => {
  const hoy = new Date(2027, 0, 15);
  assert.equal(vencimientoEnMes(gas, "2027-02"), "2027-02-28");
  assert.deepEqual(meses([gas], [], hoy), ["2027-01"]);
  const pago = { Fijo: "F-1", MesFijo: "2027-01" };
  assert.deepEqual(meses([gas], [pago], hoy), []);
  assert.deepEqual(meses([{ ...gas, Omitidos: ["2027-01"] }], [], hoy), []);
  // A principios de mes todavía se ve el que quedó sin anotar.
  assert.deepEqual(meses([gas], [], new Date(2027, 0, 5)), [
    "2026-12",
    "2027-01",
  ]);
  // Uno que vence el 1 aparece unos días antes.
  assert.deepEqual(
    meses([{ ...gas, Día: "1" }], [pago], new Date(2027, 0, 28)),
    ["2027-02"],
  );
  assert.deepEqual(meses([{ ...gas, Desde: "2027-02" }], [], hoy), []);
});

test("los gastos fijos también avisan, sin decir el monto", () => {
  const avisos = proximosAvisos([], [], [gas], new Date(2027, 0, 15));
  assert.equal(avisos[0].title, "Mañana vence Gas");
  assert.equal(avisos[0].at.getDate(), 30);
  assert.ok(!JSON.stringify(avisos).includes("100"));
});

test("omitir y eliminar un gasto fijo se pueden deshacer", async () => {
  const fijo = async () => (await datos.leerConfig())[0];
  await guardarFijo(gas);
  await (
    await omitirFijo(await fijo(), "2027-01")
  )();
  assert.equal((await fijo()).Omitidos, undefined);
  const deshacer = await eliminarFijo(await fijo());
  assert.equal(await fijo(), undefined);
  await deshacer();
  assert.equal((await fijo()).Detalle, "Gas");
});

test("avisa cerca del tope y al pasarse, solo por gastos de este mes", async () => {
  const categoria = "Transporte / Nafta";
  await guardarTope(categoria, "1000");
  const config = await datos.leerConfig();
  const probar = (Monto, fecha = hoyTexto()) =>
    avisoDeTope(
      { categoria, fecha, nombre: "Transporte" },
      [{ Categoría: categoria, Fecha: fecha, Monto }],
      config,
    );
  assert.equal(probar("700"), "");
  assert.equal(probar("850"), "Transporte: ya usaste el 85% del tope");
  assert.equal(probar("1000"), "Transporte: ya usaste el 100% del tope");
  assert.equal(probar("1001"), "Transporte: pasaste el tope del mes");
  assert.equal(probar("5000", "2020-01-01"), "");
  await guardarTope(categoria, "");
  assert.equal((await datos.leerConfig()).length, 1);
});

test("un gasto fijo eliminado se puede volver a anotar, sin repetirse", async () => {
  const valores = [hoyTexto(), "Servicios", "Gas", "100", "Ana", "Efectivo"];
  const campos = deFijo("F-1", "2027-01");
  const { id } = await datos.agregarRegistro("Gastos", valores, null, campos);
  await datos.eliminarGasto(id);
  await datos.agregarRegistro("Gastos", valores, null, campos);
  assert.equal((await datos.leerRegistros("Gastos")).length, 1);
  assert.equal(datos.leerTodo("Gastos").length, 1);
});
