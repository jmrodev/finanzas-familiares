import { hoyTexto } from "../utils/fecha.js";
import { nuevoId } from "../utils/fusion.js";
import { monedaDe } from "../utils/moneda.js";
import { agregarRegistro } from "./datos.js";

const ACLARACION = {
  ARS: "",
  USD: "(Los montos son en dólares) ",
  UVA: "(Se ajusta por inflación) ",
};

// Los campos que dicen en qué está el préstamo. En pesos no lleva ninguno.
export const camposDeMoneda = (moneda, uvaInicial) =>
  moneda === "USD"
    ? { Moneda: "USD" }
    : moneda === "UVA"
      ? { Ajuste: "UVA", "UVA inicial": Number(uvaInicial) }
      : {};

export const generarCodigoPrestamo = (prestamo, emisor = "Yo") => {
  const esDado =
    String(prestamo.Tipo || prestamo["Tipo (Dado/Recibido)"] || "")
      .toLowerCase()
      .includes("dado") ||
    String(prestamo.Tipo || "")
      .toLowerCase()
      .includes("presté") ||
    String(prestamo.Tipo || "")
      .toLowerCase()
      .includes("preste");
  const notas = prestamo.Observaciones || "";
  const datos = {
    v: 1,
    idOriginal: prestamo.ID,
    fecha: prestamo.Fecha,
    montoTotal: prestamo["Monto Total"] || prestamo.Monto,
    saldoPendiente: prestamo["Saldo Pendiente"] || prestamo.Saldo,
    estado: prestamo.Estado || "Pendiente",
    // La app original no conoce la moneda: ahí se lee en las observaciones.
    observaciones: ACLARACION[monedaDe(prestamo)] + notas,
    notas,
    moneda: monedaDe(prestamo),
    uvaInicial: prestamo["UVA inicial"],
    emisorNombre: emisor,
    rolParaReceptor: esDado ? "Recibido (Me prestaron)" : "Dado (Presté)",
    cuotas: Array.isArray(prestamo.Cuotas) ? prestamo.Cuotas : [],
  };
  const json = JSON.stringify(datos);
  return `FFA-LOAN:${btoa(unescape(encodeURIComponent(json)))}`;
};

export const leerCodigoPrestamo = (codigo) => {
  if (!codigo || typeof codigo != "string") {
    throw new Error("Código de préstamo inválido");
  }
  const limpio = codigo.trim();
  const base64 = limpio.startsWith("FFA-LOAN:")
    ? limpio.replace("FFA-LOAN:", "")
    : limpio;
  try {
    const json = decodeURIComponent(escape(atob(base64)));
    const datos = JSON.parse(json);
    if (!datos.montoTotal || !datos.rolParaReceptor) {
      throw new Error("Estructura de préstamo incompleta");
    }
    return datos;
  } catch {
    throw new Error(
      "No se pudo leer el código del préstamo. Verificá que esté completo.",
    );
  }
};

export const importarPrestamo = async (datos, nombre) => {
  const id = nuevoId("Prestamos").replace("P-", "P-IMP-");
  const persona = nombre || datos.emisorNombre || "Familiar";
  const valores = [
    id,
    datos.fecha || hoyTexto(),
    datos.rolParaReceptor,
    persona,
    "-",
    datos.montoTotal,
    datos.saldoPendiente || datos.montoTotal,
    datos.estado || "Pendiente",
    `Importado de ${persona}: ${datos.notas ?? datos.observaciones ?? ""}`.trim(),
    JSON.stringify(datos.cuotas || []),
  ];
  await agregarRegistro(
    "Prestamos",
    valores,
    datos.cuotas || [],
    camposDeMoneda(datos.moneda, datos.uvaInicial),
  );
  return {
    success: true,
    id,
  };
};
