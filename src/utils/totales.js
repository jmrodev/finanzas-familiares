import { monedaDe, montoHoy } from "./moneda.js";
import { esDescuento } from "./descuentos.js";
import { esPrestamoDado, ingresosReales, saldoDe } from "./prestamo.js";

// Lo prestado en dólares va aparte: no se suma con los pesos.
export const calcularTotales = (prestamos, gastos, ingresos, uvaHoy) => {
  const totales = {
    meDeben: 0,
    yoDebo: 0,
    meDebenUSD: 0,
    yoDeboUSD: 0,
    salidas: 0,
    tarjeta: 0,
    entradas: 0,
  };
  prestamos.forEach((prestamo) => {
    const saldo = montoHoy(prestamo, saldoDe(prestamo), uvaHoy);
    const moneda = monedaDe(prestamo) === "USD" ? "USD" : "";
    if (saldo > 0) {
      totales[(esPrestamoDado(prestamo) ? "meDeben" : "yoDebo") + moneda] +=
        saldo;
    }
  });
  gastos.forEach((gasto) => {
    // Viene restado del sueldo que se deposita: restarlo acá sería dos veces.
    if (esDescuento(gasto)) {
      return;
    }
    const medio = String(
      gasto["Medio de Pago"] || gasto.MedioPago || gasto.medioPago || "",
    ).toLowerCase();
    // El débito sale de la cuenta en el momento; el crédito, con el resumen.
    const esCredito = medio.includes("tarjeta") && !/d[eé]bito/.test(medio);
    totales[esCredito ? "tarjeta" : "salidas"] +=
      parseFloat(gasto.Monto || gasto.monto || 0) || 0;
  });
  ingresosReales(ingresos, prestamos).forEach((ingreso) => {
    totales.entradas += parseFloat(ingreso.Monto || ingreso.monto || 0) || 0;
  });
  return totales;
};
