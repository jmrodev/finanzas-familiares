import { cuotasGuardadas, esPrestamoDado, personaDe } from "./prestamo.js";
import { formatearFecha } from "./fecha.js";

export const diasHasta = (fechaTexto, hoy = new Date()) => {
  const [anio, mes, dia] = String(fechaTexto)
    .split("T")[0]
    .split("-")
    .map(Number);
  const inicio = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
  return Math.round((new Date(anio, mes - 1, dia) - inicio) / 86400000);
};

export const textoVencimiento = (fechaTexto, hoy) => {
  const dias = diasHasta(fechaTexto, hoy);
  if (dias === 0) return "Vence hoy";
  if (dias === 1) return "Vence mañana";
  if (dias === -1) return "Venció ayer";
  if (dias < 0) return `Venció hace ${-dias} días`;
  if (dias <= 30) return `Vence en ${dias} días`;
  return `Vence el ${formatearFecha(fechaTexto)}`;
};

export const urgencia = (fechaTexto, hoy) => {
  const dias = diasHasta(fechaTexto, hoy);
  return dias < 0 ? "vencida" : dias <= 7 ? "pronto" : "normal";
};

// Todas las cuotas sin pagar, de la más atrasada a la más lejana.
export const cuotasPorVencer = (prestamos, hoy = new Date()) =>
  prestamos
    .flatMap((prestamo) => {
      const cuotas = cuotasGuardadas(prestamo);
      return cuotas
        .filter((c) => c.estado !== "Pagada" && c.fechaVencimiento)
        .map((cuota) => ({
          prestamo,
          prestamoId: prestamo.ID,
          persona: personaDe(prestamo),
          esDado: esPrestamoDado(prestamo),
          monto: cuota.monto,
          numero: cuota.numero,
          totalCuotas: cuota.totalCuotas || cuotas.length,
          fechaVencimiento: cuota.fechaVencimiento,
          dias: diasHasta(cuota.fechaVencimiento, hoy),
        }));
    })
    .sort((a, b) => a.dias - b.dias);
