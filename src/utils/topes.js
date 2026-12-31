import { hoyTexto } from "./fecha.js";

const CERCA = 80;

export const idDeTope = (categoria) => `tope-${categoria}`;

// Categoría -> monto máximo por mes.
export const topesDe = (config) =>
  new Map(
    config
      .filter((c) => c.Tipo === "tope" && parseFloat(c.Monto) > 0)
      .map((c) => [c.Categoría, parseFloat(c.Monto)]),
  );

export const usoDelTope = (gastado, tope) => {
  const porcentaje = Math.floor((gastado / tope) * 100);
  return {
    porcentaje,
    nivel: gastado > tope ? "pasado" : porcentaje >= CERCA ? "cerca" : "bien",
  };
};

// Texto para mostrar después de guardar un gasto, o "" si no hace falta. No dice
// montos, porque pueden estar ocultos.
export const avisoDeTope = (
  { categoria, fecha, nombre },
  gastos,
  config,
  hoy = hoyTexto(),
) => {
  const tope = topesDe(config).get(categoria);
  const mes = hoy.slice(0, 7);
  if (!tope || !String(fecha).startsWith(mes)) {
    return "";
  }
  const gastado = gastos
    .filter(
      (g) =>
        (g.Categoría || g.Categoria) === categoria &&
        String(g.Fecha).startsWith(mes),
    )
    .reduce((total, g) => total + (parseFloat(g.Monto) || 0), 0);
  const { porcentaje, nivel } = usoDelTope(gastado, tope);
  return nivel === "pasado"
    ? `${nombre}: pasaste el tope del mes`
    : nivel === "cerca"
      ? `${nombre}: ya usaste el ${porcentaje}% del tope`
      : "";
};
