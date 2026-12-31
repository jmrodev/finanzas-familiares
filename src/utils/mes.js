import { partesDeFecha } from "./formato.js";

const montoDeGasto = (gasto) =>
  parseFloat(gasto.Monto || gasto.monto || 0) || 0;

// "2026-12" + -1 -> "2026-11"
export const correrMes = (mes, cantidad) => {
  const [anio, numero] = mes.split("-").map(Number);
  const fecha = new Date(anio, numero - 1 + cantidad, 1);
  return `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, "0")}`;
};

// Gastos de un mes por categoría, sin los préstamos: prestar o devolver plata
// no es gastarla. El mes en curso se compara con el anterior hasta el mismo día.
export const resumenDelMes = (gastos, mes, hoy) => {
  const enCurso = mes === hoy.slice(0, 7);
  const anterior = correrMes(mes, -1);
  const diaHasta = enCurso ? Number(hoy.slice(8, 10)) : 31;
  const categorias = new Map();
  let total = 0;
  let totalAnterior = 0;
  gastos.forEach((gasto) => {
    const fecha = String(gasto.Fecha || "");
    const categoria = gasto.Categoría || gasto.Categoria || "Otros";
    if (categoria.includes("Préstamo")) {
      return;
    }
    const monto = montoDeGasto(gasto);
    if (fecha.startsWith(mes)) {
      total += monto;
      categorias.set(categoria, (categorias.get(categoria) || 0) + monto);
    } else if (
      fecha.startsWith(anterior) &&
      Number(fecha.slice(8, 10)) <= diaHasta
    ) {
      totalAnterior += monto;
    }
  });
  return {
    enCurso,
    titulo: partesDeFecha(`${mes}-01`)?.titulo,
    nombreAnterior: partesDeFecha(`${anterior}-01`)
      ?.titulo.split(" ")[0]
      .toLowerCase(),
    total,
    totalAnterior,
    categorias: [...categorias]
      .map(([nombre, monto]) => ({ nombre, monto }))
      .sort((a, b) => b.monto - a.monto),
  };
};
