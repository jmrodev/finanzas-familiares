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

export const esConTarjeta = (prestamo) =>
  origenDe(prestamo) === "Tarjeta de Crédito";

// Si te prestan la tarjeta para una compra no entra dinero: es solo una deuda.
// Las versiones anteriores lo anotaban igual como ingreso. Acá se dejan afuera
// esos registros, sin borrarlos. Manda el préstamo; si ya no está, el medio.
export const ingresosReales = (ingresos, prestamos) => {
  const porId = new Map(prestamos.map((p) => [String(p.ID), p]));
  return ingresos.filter((ingreso) => {
    if ((ingreso.Categoría || ingreso.categoria) !== "Préstamo Recibido") {
      return true;
    }
    const [, id] = /\(([^()]+)\)\s*$/.exec(ingreso.Detalle || "") || [];
    const prestamo = porId.get(id);
    return prestamo
      ? !esConTarjeta(prestamo)
      : ingreso["Medio de Pago"] !== "Tarjeta de Crédito";
  });
};
