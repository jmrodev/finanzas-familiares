import test from "node:test";
import assert from "node:assert/strict";
import "./entorno.js";
import {
  escribirMonto,
  textoDeMonto,
  valorDeMonto,
} from "../src/utils/entradaMonto.js";
import { formatearMonto } from "../src/utils/formato.js";
import { hojasDeExcel } from "../src/utils/excel.js";
import { calcularTotales } from "../src/utils/totales.js";

const datos = await import("../src/services/datos.js");
const { anotarEntrega, corregirOrigen, registrarCuota } =
  await import("../src/services/movimientos.js");

// Escribe tecla por tecla, con el cursor al final.
const teclear = (teclas) =>
  [...teclas].reduce(
    ({ texto, punto }, tecla) =>
      tecla === "<"
        ? escribirMonto(texto, texto.slice(0, -1), texto.length - 1, punto)
        : escribirMonto(texto, texto + tecla, texto.length + 1, punto),
    { texto: "", punto: false },
  ).texto;

test("al escribir un monto aparecen los puntos y la coma", () => {
  assert.equal(teclear("1234567"), "1.234.567");
  assert.equal(teclear("1234,5"), "1.234,5");
  assert.equal(teclear("1234,567"), "1.234,56");
  assert.equal(teclear("12345<<"), "123");
  assert.equal(teclear(",5"), "0,5");
  assert.equal(teclear("007"), "7");
  assert.equal(teclear("12a-"), "12");
});

test("un punto escrito es la coma, salvo que siga un grupo de tres", () => {
  assert.equal(teclear("12.50"), "12,50");
  assert.equal(teclear("1.500"), "1.500");
  assert.equal(teclear("1.500.000"), "1.500.000");
  assert.equal(teclear("1.500,25"), "1.500,25");
});

test("pegar un número y corregir en el medio", () => {
  const pegar = (texto) => escribirMonto("", texto, texto.length).texto;
  assert.equal(pegar("$ 1.234,56"), "1.234,56");
  assert.equal(pegar("1,234.56"), "1.234,56");
  assert.equal(pegar("1234.5"), "1.234,5");
  assert.equal(pegar("150.000"), "150.000");
  assert.equal(escribirMonto("1.234", "19.234", 2).texto, "19.234");
});

test("se guarda como siempre y se muestra con dos decimales", () => {
  assert.equal(valorDeMonto("1.234,5"), "1234.5");
  assert.equal(valorDeMonto("12,"), "12");
  assert.equal(valorDeMonto(""), "");
  assert.equal(textoDeMonto("245500.5"), "245.500,50");
  assert.equal(textoDeMonto(""), "");
  assert.equal(formatearMonto(1234.999), "$1.235");
});

const nuevo = async (ID, Tipo, Origen) => {
  const Fecha = "2026-12-31";
  const cuotas = [
    { numero: 1, monto: 500, estado: "Pendiente" },
    { numero: 2, monto: 500, estado: "Pendiente" },
  ];
  await datos.agregarRegistro(
    "Prestamos",
    [ID, Fecha, Tipo, "Ana", "-", "1000", "1000", "Pendiente", "", ""],
    cuotas,
    { Origen },
  );
  await anotarEntrega(await buscar(ID), 1000);
};
const buscar = async (id) =>
  (await datos.leerRegistros("Prestamos")).find((p) => p.ID === id);
const totales = async () =>
  calcularTotales(
    await datos.leerRegistros("Prestamos"),
    await datos.leerRegistros("Gastos"),
    await datos.leerRegistros("Ingresos"),
  );
const RECIBIDO = "Recibido (Me prestaron)";
const TARJETA = "Tarjeta de Crédito";

test("con la tarjeta de otro no entra dinero, y cada cuota sí lo baja", async () => {
  await nuevo("P-1", RECIBIDO, TARJETA);
  let t = await totales();
  assert.deepEqual([t.entradas, t.salidas, t.yoDebo], [0, 0, 1000]);
  await registrarCuota(await buscar("P-1"), 1);
  t = await totales();
  assert.deepEqual([t.entradas, t.salidas, t.yoDebo], [0, 500, 500]);
});

test("prestar la tarjeta propia no baja el efectivo, y cobrar lo sube", async () => {
  await nuevo("P-2", "Dado (Presté)", TARJETA);
  await registrarCuota(await buscar("P-2"), 1);
  const t = await totales();
  assert.deepEqual(
    [t.entradas, t.salidas, t.tarjeta, t.meDeben],
    [500, 500, 1000, 500],
  );
});

test("un ingreso anotado antes con tarjeta ajena deja de contar", async () => {
  const viejo = (Detalle, medio) => ({
    Fecha: "2026-12-01",
    Categoría: "Préstamo Recibido",
    Detalle,
    Monto: "1000",
    "Medio de Pago": medio,
  });
  const ingresos = [
    viejo("Préstamo recibido de Ana (P-1)", TARJETA),
    // Se cargó como efectivo y después se corrigió el préstamo.
    viejo("Préstamo recibido de Ana (P-1)", "Efectivo"),
    viejo("Préstamo recibido de Beto (P-eliminado)", TARJETA),
    viejo("Préstamo recibido de Beto (P-otro)", "Efectivo"),
  ];
  const prestamos = [await buscar("P-1")];
  assert.equal(calcularTotales(prestamos, [], ingresos).entradas, 1000);
  const hojas = hojasDeExcel({ prestamos, gastos: [], ingresos });
  assert.equal(hojas.find((h) => h.sheet === "Ingresos").data.length, 2);
});

test("corregir el origen de un préstamo corrige lo anotado", async () => {
  await nuevo("P-3", RECIBIDO, "Efectivo");
  const antes = (await totales()).entradas;
  const pasarA = async (id, Origen) => {
    await datos.actualizarPrestamo(id, { Origen });
    await corregirOrigen(id);
    return totales();
  };
  assert.equal((await pasarA("P-3", TARJETA)).entradas, antes - 1000);
  assert.equal((await pasarA("P-3", "Efectivo")).entradas, antes);
  assert.equal((await pasarA("P-1", "Efectivo")).entradas, antes + 1000);
  const t = await pasarA("P-2", "Efectivo");
  assert.deepEqual([t.tarjeta, t.salidas], [0, 1500]);
});
