import test from "node:test";
import assert from "node:assert/strict";
import {
  asegurarIds,
  estaPendiente,
  fusionar,
  marcarCambio,
  sumarRespaldo,
} from "../src/utils/fusion.js";

const nuevo = (datos, fecha, subido = fecha) => ({
  ...datos,
  _v: 2,
  _updatedAt: fecha,
  _subido: subido,
});
const T1 = "2027-01-01T00:00:00.000Z";
const T2 = "2027-01-02T00:00:00.000Z";
const T3 = "2027-01-03T00:00:00.000Z";

test("sin nada en Firebase, lo del celular queda y se sube", () => {
  const { registros } = fusionar([{ ID: "G-1", Monto: "5" }], []);
  assert.equal(registros.length, 1);
  assert.ok(estaPendiente(registros[0]));
});
test("con Firebase vacío no se borra lo que ya estaba subido: se vuelve a subir", () => {
  const { registros } = fusionar([nuevo({ ID: "G-1" }, T1)], []);
  assert.equal(registros.length, 1);
  assert.ok(estaPendiente(registros[0]));
});
test("una cuota pagada en la app original le gana a la copia atrasada", () => {
  const { registros, descartados } = fusionar(
    [{ ID: "P-1", "Saldo Pendiente": "0" }],
    [{ ID: "P-1", "Saldo Pendiente": "100", _updatedAt: T1 }],
  );
  assert.equal(registros[0]["Saldo Pendiente"], "0");
  assert.ok(registros[0]._updatedAt > T1);
  assert.ok(estaPendiente(registros[0]));
  assert.equal(descartados[0]["Saldo Pendiente"], "100");
});
test("gana el cambio más nuevo y la otra versión se guarda", () => {
  const local = nuevo({ ID: "G-1", Monto: "2" }, T3, T1);
  const remoto = { ID: "G-1", Monto: "3", _v: 2, _updatedAt: T2 };
  const a = fusionar([local], [remoto]);
  assert.equal(a.registros[0].Monto, "2");
  assert.equal(a.descartados[0].Monto, "3");
  const b = fusionar(
    [nuevo({ ID: "G-1", Monto: "2" }, T2, T1)],
    [{ ...remoto, _updatedAt: T3 }],
  );
  assert.equal(b.registros[0].Monto, "3");
  assert.equal(b.descartados[0].Monto, "2");
  assert.ok(!estaPendiente(b.registros[0]));
});
test("un borrado hecho en otro celular llega", () => {
  const { registros, descartados } = fusionar(
    [nuevo({ ID: "G-1" }, T1)],
    [{ ID: "G-1", _v: 2, _updatedAt: T2, _borrado: true }],
  );
  assert.equal(registros[0]._borrado, true);
  assert.equal(descartados.length, 0);
});
test("dos registros con el mismo ID pasan a tener uno cada uno", () => {
  const r = asegurarIds(
    [{ ID: "G-1", a: 1 }, { ID: "G-1", a: 2 }, { a: 3 }],
    "Gastos",
  );
  assert.equal(new Set(r.map((x) => x.ID)).size, 3);
  assert.equal(r[0].ID, "G-1");
});
test("la fecha de cambio avanza aunque el reloj atrase", () => {
  const futuro = "2099-01-01T00:00:00.000Z";
  assert.ok(marcarCambio({ _updatedAt: futuro })._updatedAt > futuro);
});
test("restaurar agrega lo que falta, no pisa lo actual y corrige lo atrasado", () => {
  const actuales = [
    nuevo({ ID: "G-1", Monto: "1" }, T1),
    { ...nuevo({ ID: "P-1", Saldo: "100" }, T1), _viejo: true },
  ];
  const r = sumarRespaldo(actuales, [
    { ID: "G-1", Monto: "9" },
    { ID: "G-2", Monto: "2" },
    { ID: "P-1", Saldo: "0" },
  ]);
  const por = Object.fromEntries(r.registros.map((x) => [x.ID, x]));
  assert.equal(r.agregados, 1);
  assert.equal(por["G-1"].Monto, "1");
  assert.equal(por["P-1"].Saldo, "0");
  assert.ok(estaPendiente(por["P-1"]) && estaPendiente(por["G-2"]));
  assert.equal(r.descartados.length, 2);
});
