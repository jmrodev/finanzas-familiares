import test from "node:test";
import assert from "node:assert/strict";
import { formatearMonto, partesDeFecha } from "../src/utils/formato.js";
import {
  observacionesDe,
  origenDe,
  saldoDe,
  cuotasGuardadas,
} from "../src/utils/prestamo.js";
import { calcularTotales } from "../src/utils/totales.js";
import {
  cuotasPorVencer,
  textoVencimiento,
  urgencia,
} from "../src/utils/vencimientos.js";

const hoy = new Date(2026, 11, 31, 22, 30);

test("los montos se escriben como en Argentina", () => {
  assert.equal(formatearMonto("245500.5"), "$245.500,50");
  assert.equal(formatearMonto(-1200), "-$1.200");
  assert.equal(formatearMonto(undefined), "$0");
});

test("la fecha se separa en día y mes", () => {
  assert.deepEqual(partesDeFecha("2027-01-04"), {
    dia: "4",
    mes: "ene",
    titulo: "Enero 2027",
  });
  assert.equal(partesDeFecha("-"), null);
});

test("el vencimiento se cuenta por día, también de noche y al cambiar de año", () => {
  assert.equal(textoVencimiento("2026-12-31", hoy), "Vence hoy");
  assert.equal(textoVencimiento("2027-01-01", hoy), "Vence mañana");
  assert.equal(textoVencimiento("2026-12-28", hoy), "Venció hace 3 días");
  assert.equal(textoVencimiento("2027-03-10", hoy), "Vence el 10/03/2027");
  assert.equal(urgencia("2026-12-30", hoy), "vencida");
  assert.equal(urgencia("2027-01-07", hoy), "pronto");
  assert.equal(urgencia("2027-01-08", hoy), "normal");
});

test("las cuotas por vencer salen ordenadas y sin las pagadas", () => {
  const cuota = (numero, fechaVencimiento, estado = "Pendiente") => ({
    numero,
    monto: 100,
    fechaVencimiento,
    estado,
  });
  const lista = cuotasPorVencer(
    [
      {
        ID: "A",
        Tipo: "Dado (Presté)",
        "Familiar/Persona": "Ana",
        Cuotas: [cuota(1, "2026-12-01", "Pagada"), cuota(2, "2027-01-15")],
      },
      {
        ID: "B",
        Tipo: "Recibido (Me prestaron)",
        Familiar: "Beto",
        Cuotas: JSON.stringify([cuota(1, "2026-12-20")]),
      },
      { ID: "C", Tipo: "Dado (Presté)", Persona: "Caro", Cuotas: "roto" },
    ],
    hoy,
  );
  assert.deepEqual(
    lista.map((c) => [c.prestamoId, c.numero, c.dias, c.esDado]),
    [
      ["B", 1, -11, false],
      ["A", 2, 15, true],
    ],
  );
});

test("el origen del dinero se separa de las observaciones", () => {
  const tarjeta = { Observaciones: "[💳 Tarjeta] [💳 Tarjeta] Heladera" };
  assert.equal(observacionesDe(tarjeta), "Heladera");
  assert.equal(origenDe(tarjeta), "Tarjeta de Crédito");
  assert.equal(
    observacionesDe({ Observaciones: "[urgente] Auto" }),
    "[urgente] Auto",
  );
  assert.equal(origenDe({}), "Efectivo");
});

test("un préstamo saldado tiene saldo cero", () => {
  assert.equal(saldoDe({ "Monto Total": "500", "Saldo Pendiente": "0" }), 0);
  assert.deepEqual(cuotasGuardadas({}), []);
});

test("el débito resta del disponible y el crédito va aparte", () => {
  const gasto = (medio, Monto) => ({ "Medio de Pago": medio, Monto });
  const totales = calcularTotales(
    [],
    [
      gasto("Tarjeta Débito", "100"),
      gasto("Tarjeta de Debito", "20"),
      gasto("Efectivo", "3"),
      gasto("Tarjeta Crédito", "5000"),
      gasto("Tarjeta de Crédito", "700"),
    ],
    [{ Monto: "1000" }],
  );
  assert.equal(totales.salidas, 123);
  assert.equal(totales.tarjeta, 5700);
  assert.equal(totales.entradas, 1000);
});
