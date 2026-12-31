import test from "node:test";
import assert from "node:assert/strict";
import {
  cuotasAlEditar,
  generarCuotas,
  sumarMeses,
} from "../src/utils/cuotas.js";

const vencimientos = (cuotas) => cuotas.map((c) => c.fechaVencimiento);
const original = {
  monto: "30000",
  cantidadCuotas: "3",
  frecuencia: "Mensual",
  fechaPrimerVencimiento: "2027-01-31",
};
const conUnaPaga = () => {
  const cuotas = generarCuotas("30000", "3", "2027-01-31", "Mensual");
  cuotas[0] = {
    ...cuotas[0],
    estado: "Pagada",
    fechaPago: "2027-01-30",
    medioPago: "Efectivo",
  };
  return cuotas;
};

test("los vencimientos del 31 caen el último día de los meses cortos", () => {
  assert.deepEqual(
    vencimientos(generarCuotas("400", 4, "2027-01-31", "Mensual")),
    ["2027-01-31", "2027-02-28", "2027-03-31", "2027-04-30"],
  );
  assert.equal(sumarMeses("2028-01-30", 1), "2028-02-29");
  assert.equal(sumarMeses("2026-12-31", 2), "2027-02-28");
});
test("semanal y quincenal", () => {
  assert.deepEqual(
    vencimientos(generarCuotas("1", 3, "2026-12-25", "Semanal")),
    ["2026-12-25", "2027-01-01", "2027-01-08"],
  );
  assert.deepEqual(
    vencimientos(generarCuotas("1", 2, "2026-12-25", "Quincenal")),
    ["2026-12-25", "2027-01-09"],
  );
});
test("editar sin tocar monto ni plan deja las cuotas igual", () => {
  const cuotas = conUnaPaga();
  const r = cuotasAlEditar(cuotas, original, { ...original, monto: 30000 });
  assert.equal(r.cambio, false);
  assert.equal(r.cuotas, cuotas);
});
test("cambiar monto y cantidad conserva la cuota pagada y reparte el resto", () => {
  const r = cuotasAlEditar(conUnaPaga(), original, {
    ...original,
    monto: "40000",
    cantidadCuotas: "4",
  });
  assert.deepEqual(
    r.cuotas.map((c) => c.monto),
    [10000, 10000, 10000, 10000],
  );
  assert.deepEqual(
    r.cuotas.map((c) => c.estado),
    ["Pagada", "Pendiente", "Pendiente", "Pendiente"],
  );
  assert.equal(r.cuotas[0].fechaPago, "2027-01-30");
  assert.equal(r.saldo, 30000);
  assert.equal(r.estado, "Parcial");
});
test("bajar a menos cuotas que las pagadas agrega una por el resto", () => {
  const r = cuotasAlEditar(conUnaPaga(), original, {
    ...original,
    cantidadCuotas: "1",
  });
  assert.deepEqual(
    r.cuotas.map((c) => [c.estado, c.monto, c.totalCuotas]),
    [
      ["Pagada", 10000, 2],
      ["Pendiente", 20000, 2],
    ],
  );
});
test("bajar el monto a lo ya pagado cancela el préstamo", () => {
  const r = cuotasAlEditar(conUnaPaga(), original, {
    ...original,
    monto: "10000",
  });
  assert.equal(r.estado, "Cancelado");
  assert.equal(r.cuotas.length, 1);
});
