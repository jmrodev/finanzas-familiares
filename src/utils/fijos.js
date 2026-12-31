import { sumarMeses } from "./cuotas.js";
import { diasHasta } from "./vencimientos.js";
import { hoyTexto } from "./fecha.js";

const DIAS_ANTES = 7;
const DIAS_DESPUES = 10;

export const fijosDe = (config) =>
  config
    .filter((c) => c.Tipo === "fijo")
    .sort((a, b) => Number(a.Día) - Number(b.Día));

export const nombreDeFijo = (fijo) => fijo.Detalle || fijo.Categoría;

// Lo que lleva el gasto que sale de un fijo. El ID es siempre el mismo para ese
// mes: si dos celulares lo anotan a la vez, queda uno solo.
export const deFijo = (id, mes) => ({
  ID: `G-${id}-${mes}`,
  Fijo: id,
  MesFijo: mes,
});

// Vencimiento en un mes ("2027-02"). Si el mes no tiene ese día, el último.
export const vencimientoEnMes = (fijo, mes) => {
  const [anio, numero] = mes.split("-").map(Number);
  const ultimo = new Date(anio, numero, 0).getDate();
  return `${mes}-${String(Math.min(Number(fijo.Día) || 1, ultimo)).padStart(2, "0")}`;
};

// Los que faltan anotar en esos meses, contados desde el actual.
const faltantes = (config, gastos, hoy, meses) => {
  const anotados = new Set(
    gastos.filter((g) => g.Fijo).map((g) => `${g.Fijo} ${g.MesFijo}`),
  );
  const primero = `${hoyTexto(hoy).slice(0, 7)}-01`;
  return meses
    .map((n) => sumarMeses(primero, n).slice(0, 7))
    .flatMap((mes) =>
      fijosDe(config)
        .filter(
          (fijo) =>
            mes >= (fijo.Desde || "") &&
            !(fijo.Omitidos || []).includes(mes) &&
            !anotados.has(`${fijo.ID} ${mes}`),
        )
        .map((fijo) => {
          const fecha = vencimientoEnMes(fijo, mes);
          return { fijo, mes, fecha, dias: diasHasta(fecha, hoy) };
        }),
    )
    .sort((a, b) => a.dias - b.dias);
};

// Los de este mes, los que quedaron de fines del anterior y los que vencen a
// principios del que viene.
export const fijosPorAnotar = (config, gastos, hoy = new Date()) => {
  const actual = hoyTexto(hoy).slice(0, 7);
  return faltantes(config, gastos, hoy, [-1, 0, 1]).filter(
    ({ mes, dias }) =>
      mes === actual || (dias >= -DIAS_DESPUES && dias <= DIAS_ANTES),
  );
};

// Para programar los avisos del celular con anticipación.
export const fijosProximos = (config, gastos, hoy = new Date()) =>
  faltantes(config, gastos, hoy, [0, 1, 2]);
