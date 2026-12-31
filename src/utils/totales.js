import { esPrestamoDado, saldoDe } from "./prestamo.js";

export const calcularTotales = (prestamos, gastos, ingresos) => {
  const totales = {
    meDeben: 0,
    yoDebo: 0,
    salidas: 0,
    tarjeta: 0,
    entradas: 0,
  };
  prestamos.forEach((prestamo) => {
    const saldo = saldoDe(prestamo);
    if (saldo > 0) {
      totales[esPrestamoDado(prestamo) ? "meDeben" : "yoDebo"] += saldo;
    }
  });
  gastos.forEach((gasto) => {
    const medio = String(
      gasto["Medio de Pago"] || gasto.MedioPago || gasto.medioPago || "",
    ).toLowerCase();
    // El débito sale de la cuenta en el momento; el crédito, con el resumen.
    const esCredito = medio.includes("tarjeta") && !/d[eé]bito/.test(medio);
    totales[esCredito ? "tarjeta" : "salidas"] +=
      parseFloat(gasto.Monto || gasto.monto || 0) || 0;
  });
  ingresos.forEach((ingreso) => {
    totales.entradas += parseFloat(ingreso.Monto || ingreso.monto || 0) || 0;
  });
  return totales;
};
