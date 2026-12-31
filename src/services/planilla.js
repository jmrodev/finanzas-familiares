import { calcularHuella } from "./almacen.js";
import { getUrlScript, leerRegistros } from "./datos.js";
import { estaAlDia, getUid } from "./nube.js";

// La planilla es una copia para consultar: la app la escribe completa y nunca
// la lee. Solo se envía cuando el celular está al día con Firebase.
const CLAVE_ENVIADA = "ff_planilla_enviada";
const CLAVE_FECHA = "ff_planilla_fecha";
const ESPERA_TRAS_ERROR = 10 * 60 * 1000;

let error = null;
let reintentarDesde = 0;

export const getEstadoPlanilla = () => ({
  conectada: !!getUrlScript(),
  ultimaVez: localStorage.getItem(CLAVE_FECHA),
  error,
});

const numero = (valor) =>
  valor === "" || valor == null || isNaN(Number(valor)) ? valor : Number(valor);

const textoCuotas = (cuotas) => {
  let lista = cuotas;
  if (typeof lista === "string") {
    try {
      lista = JSON.parse(lista);
    } catch {
      return "";
    }
  }
  if (!Array.isArray(lista) || lista.length === 0) return "";
  const pagadas = lista.filter((c) => c.estado === "Pagada").length;
  return `${pagadas} de ${lista.length} pagadas`;
};

const FILAS = {
  Prestamos: (p) => ({
    ID: p.ID,
    Fecha: p.Fecha,
    Tipo: p.Tipo || p["Tipo (Dado/Recibido)"],
    "Familiar/Persona": p["Familiar/Persona"] || p.Familiar || p.Persona,
    Teléfono: p.Teléfono || p.Telefono,
    "Monto Total": numero(p["Monto Total"] || p.Monto),
    "Saldo Pendiente": numero(p["Saldo Pendiente"] ?? p.Saldo),
    Estado: p.Estado,
    Observaciones: p.Observaciones,
    Cuotas: textoCuotas(p.Cuotas),
  }),
  Gastos: (g) => ({
    ID: g.ID,
    Fecha: g.Fecha,
    Categoría: g.Categoría || g.Categoria,
    Detalle: g.Detalle,
    Monto: numero(g.Monto),
    "Pagado por": g["Pagado por"] || g.PagadoPor,
    "Medio de Pago": g["Medio de Pago"] || g.MedioPago,
    Comprobante: g.Ticket,
  }),
  Ingresos: (i) => ({
    ID: i.ID,
    Fecha: i.Fecha,
    Categoría: i.Categoría || i.categoria,
    Detalle: i.Detalle || i.detalle,
    Monto: numero(i.Monto || i.monto),
    "Recibido por": i["Recibido por"] || i.RecibidoPor || i.recibidoPor,
    "Medio de Pago": i["Medio de Pago"] || i.MedioCobro || i.medioCobro,
  }),
};

const enviar = async (forzar) => {
  const url = getUrlScript();
  if (!url) throw new Error("No hay una planilla conectada.");
  if (!navigator.onLine) throw new Error("No hay conexión.");
  if (!estaAlDia()) {
    throw new Error(
      "Primero hay que conectar la cuenta de Google y terminar de subir los datos.",
    );
  }
  const cuenta = getUid();
  const hojas = {};
  for (const hoja of Object.keys(FILAS)) {
    hojas[hoja] = (await leerRegistros(hoja)).map(FILAS[hoja]);
  }
  const totales = {
    success: true,
    totalPrestamos: hojas.Prestamos.length,
    totalGastos: hojas.Gastos.length,
    totalIngresos: hojas.Ingresos.length,
  };
  const cuerpo = JSON.stringify({ action: "copiaCompleta", cuenta, hojas });
  const huella = await calcularHuella(`${url} ${cuerpo}`);
  if (!forzar) {
    if (huella === localStorage.getItem(CLAVE_ENVIADA)) return totales;
    if (Date.now() < reintentarDesde) return totales;
  }
  try {
    const respuesta = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: cuerpo,
    });
    const resultado = await respuesta.json().catch(() => ({}));
    if (resultado.status === "error") throw new Error(resultado.message);
    // El script anterior contesta bien sin haber copiado nada.
    if (!respuesta.ok || !resultado.copia) {
      throw new Error("Falta poner el script nuevo en la planilla.");
    }
  } catch (e) {
    error = e.message;
    reintentarDesde = Date.now() + ESPERA_TRAS_ERROR;
    throw e;
  }
  error = null;
  reintentarDesde = 0;
  localStorage.setItem(CLAVE_ENVIADA, huella);
  localStorage.setItem(CLAVE_FECHA, new Date().toISOString());
  return totales;
};

// Un envío a la vez, para que una copia vieja no llegue después de una nueva.
let turno = Promise.resolve();
export const enviarCopia = ({ forzar = false } = {}) => {
  const envio = turno.then(() => enviar(forzar));
  turno = envio.catch(() => {});
  return envio;
};
