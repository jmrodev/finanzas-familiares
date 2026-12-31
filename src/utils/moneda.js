import { montoDe } from "./prestamo.js";
import { formatearMonto } from "./formato.js";

// En qué está un préstamo. Sin datos es en pesos, como siempre.
//   "USD"  monto, saldo y cuotas en dólares
//   "UVA"  en pesos del día del préstamo; se ajusta por cuánto cambió la UVA,
//          que sigue a la inflación, desde "UVA inicial"
export const monedaDe = (prestamo) =>
  prestamo.Moneda === "USD"
    ? "USD"
    : prestamo.Ajuste === "UVA" && parseFloat(prestamo["UVA inicial"]) > 0
      ? "UVA"
      : "ARS";

const redondear = (monto) => Math.round(monto * 100) / 100;

// Un monto del préstamo a valor de hoy: en dólares si es en dólares, y si no en
// pesos. Sin la UVA de hoy queda el monto original.
export const montoHoy = (prestamo, monto, uvaHoy) => {
  const numero = parseFloat(monto) || 0;
  return monedaDe(prestamo) === "UVA" && uvaHoy > 0
    ? redondear((numero * uvaHoy) / parseFloat(prestamo["UVA inicial"]))
    : numero;
};

export const formatearEn = (moneda, monto) =>
  moneda === "USD"
    ? formatearMonto(monto).replace("$", "US$ ")
    : formatearMonto(monto);

export const formatearDe = (prestamo, monto, uvaHoy) =>
  formatearEn(monedaDe(prestamo), montoHoy(prestamo, monto, uvaHoy));

export const textoAjuste = (prestamo, uvaHoy) => {
  if (monedaDe(prestamo) !== "UVA") {
    return "";
  }
  if (!(uvaHoy > 0)) {
    return "Se ajusta por inflación. Falta el valor de hoy: conectate a internet.";
  }
  const subio = (uvaHoy / parseFloat(prestamo["UVA inicial"]) - 1) * 100;
  return `Ajustado por inflación: ${subio.toLocaleString("es-AR", { maximumFractionDigits: 1 })}% desde el préstamo de ${formatearMonto(montoDe(prestamo))}.`;
};
