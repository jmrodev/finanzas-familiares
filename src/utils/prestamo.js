// Lectura de un préstamo guardado. Los nombres de los campos cambiaron con las
// versiones de la app, por eso cada dato se busca en varios lugares.

export const esPrestamoDado = (prestamo) =>
  String(prestamo.Tipo || prestamo["Tipo (Dado/Recibido)"] || "").includes(
    "Dado",
  ) || String(prestamo.Tipo || "").includes("Presté");

export const personaDe = (prestamo) =>
  prestamo["Familiar/Persona"] ||
  prestamo.Familiar ||
  prestamo.Persona ||
  "Familiar";

export const montoDe = (prestamo) =>
  parseFloat(prestamo["Monto Total"] || prestamo.Monto || 0);

export const saldoDe = (prestamo) =>
  parseFloat(
    prestamo["Saldo Pendiente"] || prestamo.Saldo || montoDe(prestamo),
  );

// Cuotas guardadas, o una lista vacía si el préstamo no tiene.
export const cuotasGuardadas = (prestamo) => {
  let cuotas = prestamo.Cuotas;
  if (typeof cuotas == "string") {
    try {
      cuotas = JSON.parse(cuotas);
    } catch {
      return [];
    }
  }
  return Array.isArray(cuotas) ? cuotas : [];
};

// Al guardar, la app antepone "[💵 Efectivo]" o "[💳 Tarjeta]" a las
// observaciones. Acá se separa para mostrarlo y editarlo sin repetirlo.
const PREFIJO = /^(\s*\[(💵 Efectivo|💳 Tarjeta)\]\s*)+/u;

export const observacionesDe = (prestamo) =>
  String(prestamo.Observaciones || "").replace(PREFIJO, "");

export const origenDe = (prestamo) =>
  prestamo.Origen ||
  (/^\s*\[💳 Tarjeta\]/u.test(String(prestamo.Observaciones || ""))
    ? "Tarjeta de Crédito"
    : "Efectivo");
