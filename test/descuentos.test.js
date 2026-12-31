import test from "node:test";
import assert from "node:assert/strict";
import "./entorno.js";
import {
  DESCUENTO,
  armarCuotas,
  cuotasDe,
  destildar,
  elegirPersona,
  filasDelMes,
  pasarAlSiguiente,
  proximoMes,
  resultadoDelControl,
  siVino,
  sumarCuotas,
  tildar,
} from "../src/utils/descuentos.js";
import { calcularTotales } from "../src/utils/totales.js";

const datos = await import("../src/services/datos.js");
const { agregarDelResumen, cambiarCuota, corregirCuota } =
  await import("../src/services/descuentos.js");

const HOY = "2026-12-31";
const gastos = () => datos.leerRegistros("Gastos");
const buscar = async (id) => (await gastos()).find((g) => g.ID === id);
const comprar = async (monto, cantidad, quien = "Juan") =>
  (
    await datos.agregarRegistro(
      "Gastos",
      [HOY, "Varios / Hogar", "Casa Pérez", String(monto), quien, DESCUENTO],
      null,
      {
        Descuentos: armarCuotas([], {
          monto,
          cantidad,
          primerMes: "2027-01",
        }),
      },
    )
  ).id;

test("reparte en cuotas sin perder centavos y cruza el año", () => {
  const cuotas = armarCuotas([], {
    monto: "100",
    cantidad: 3,
    primerMes: "2026-12",
  });
  assert.deepEqual(
    cuotas.map((c) => [c.mes, c.monto]),
    [
      ["2026-12", 33.33],
      ["2027-01", 33.33],
      ["2027-02", 33.34],
    ],
  );
});

test("no resta del disponible, porque el sueldo ya viene descontado", () => {
  const gasto = { "Medio de Pago": DESCUENTO, Monto: "500" };
  const totales = calcularTotales([], [gasto], [{ Monto: "1000" }]);
  assert.equal(totales.salidas, 0);
  assert.equal(totales.tarjeta, 0);
  assert.equal(totales.entradas, 1000);
});

test("tildar, no vino y sí vino mueven solo esa cuota", async () => {
  const id = await comprar(300, 3);
  const filas = async (mes) =>
    filasDelMes([await buscar(id)], "juan", mes, HOY).map((f) => [
      f.cuota.numero,
      f.estado,
    ]);
  await cambiarCuota(id, 1, (c) => pasarAlSiguiente(c, "2027-01"));
  assert.deepEqual(await filas("2027-01"), [[1, "no-vino"]]);
  assert.deepEqual(await filas("2027-02"), [
    [1, "pendiente"],
    [2, "pendiente"],
  ]);
  await cambiarCuota(id, 1, (c) => siVino(c, "2027-01"));
  assert.deepEqual(await filas("2027-01"), [[1, "descontada"]]);
  assert.deepEqual(await filas("2027-02"), [[2, "pendiente"]]);
  assert.equal(proximoMes([await buscar(id)], "juan", HOY), "2027-02");
  await cambiarCuota(id, 1, destildar);
  assert.deepEqual(await filas("2027-01"), [[1, "pendiente"]]);
});

test("corregir el monto lo tilda y cambia el gasto; el resto, si se pide", async () => {
  const id = await comprar(300, 3);
  await corregirCuota(id, 1, "110", "2027-01", false);
  let gasto = await buscar(id);
  assert.equal(gasto.Monto, "310");
  assert.equal(gasto.Descuentos[0].previsto, 100);
  assert.equal(gasto.Descuentos[0].estado, "Descontada");
  await corregirCuota(id, 2, "120", "2027-02", true);
  gasto = await buscar(id);
  assert.deepEqual(
    gasto.Descuentos.map((c) => c.monto),
    [110, 120, 120],
  );
  // Volver al monto previsto saca el aviso.
  await corregirCuota(id, 1, "100", "2027-01", false);
  assert.equal((await buscar(id)).Descuentos[0].previsto, undefined);
});

test("un crédito ya empezado que faltaba entra en su cuota", async () => {
  const { id } = await agregarDelResumen({
    comercio: "Mutual",
    categoria: "Varios / Hogar",
    montoCuota: "50",
    numero: 3,
    totalCuotas: 4,
    mes: "2027-01",
    quien: "Juan",
  });
  const gasto = await buscar(id);
  assert.equal(gasto.Fecha, "2026-10-01");
  assert.equal(gasto.Monto, "200");
  assert.deepEqual(
    gasto.Descuentos.map((c) => [c.mes, c.estado]),
    [
      ["2026-11", "Descontada"],
      ["2026-12", "Descontada"],
      ["2027-01", "Descontada"],
      ["2027-02", "Pendiente"],
    ],
  );
});

test("editar la compra conserva lo descontado y reparte lo que falta", () => {
  const cuotas = armarCuotas([], {
    monto: 300,
    cantidad: 3,
    primerMes: "2027-01",
  });
  cuotas[0] = tildar(cuotas[0], "2027-01");
  const igual = { monto: "300", cantidad: 3, primerMes: "2027-02" };
  assert.equal(armarCuotas(cuotas, igual), cuotas);
  const nuevas = armarCuotas(cuotas, { ...igual, monto: "500", cantidad: 5 });
  assert.equal(
    nuevas[0],
    nuevas.find((c) => c.estado === "Descontada"),
  );
  assert.deepEqual(
    nuevas.map((c) => c.monto),
    [100, 100, 100, 100, 100],
  );
  assert.equal(nuevas[4].mes, "2027-05");
  // Si se cancela el resto, no quedan pendientes.
  assert.equal(armarCuotas(cuotas, { ...igual, monto: "100" }).length, 1);
});

test("lo que no se controló aparece en el mes en curso", () => {
  const gasto = {
    ID: "G",
    "Medio de Pago": DESCUENTO,
    "Pagado por": "Juan",
    Fecha: "2026-10-05",
    Monto: "80",
  };
  assert.equal(cuotasDe(gasto)[0].mes, "2026-11");
  assert.equal(proximoMes([gasto], "juan", HOY), "2026-12");
  assert.equal(filasDelMes([gasto], "juan", "2026-12", HOY).length, 1);
  assert.equal(filasDelMes([gasto], "juan", "2027-01", HOY).length, 0);
});

test("cada sueldo se controla aparte", () => {
  const de = (quien) => ({
    "Medio de Pago": DESCUENTO,
    "Pagado por": quien,
    Fecha: HOY,
    Monto: "10",
  });
  const lista = [de("Ana"), de("juan "), de("Juan")];
  assert.equal(filasDelMes(lista, "juan", "2027-01", HOY).length, 2);
  assert.equal(elegirPersona(lista, "Titular", "Juan"), "juan");
  assert.equal(elegirPersona(lista, "Titular"), "ana");
  assert.equal(elegirPersona([], undefined, "Juan"), "juan");
});

test("el control dice si coincide con el total del resumen", () => {
  const fila = (monto, estado) => ({ cuota: { monto }, estado });
  const filas = [
    fila(100.1, "descontada"),
    fila(200.2, "descontada"),
    fila(50, "no-vino"),
  ];
  assert.equal(sumarCuotas(filas.map((f) => f.cuota)), 350.3);
  assert.ok(resultadoDelControl(filas, "300.3").coincide);
  assert.equal(resultadoDelControl(filas, "350").diferencia, 49.7);
  assert.equal(resultadoDelControl(filas, "").diferencia, null);
  const conPendiente = [...filas, fila(5, "pendiente")];
  assert.ok(!resultadoDelControl(conPendiente, "300.3").coincide);
  assert.equal(resultadoDelControl(conPendiente, "").esperado, 305.3);
});
