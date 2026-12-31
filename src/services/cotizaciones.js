import { Capacitor, CapacitorHttp } from "@capacitor/core";
import { hoyTexto } from "../utils/fecha.js";
import { valorEnFecha } from "../utils/uva.js";

// Valores públicos para los préstamos en dólares o ajustados. Solo se piden si
// hacen falta, y no se manda ningún dato de la persona.
const URL_DOLAR = "https://dolarapi.com/v1/dolares/blue";
const URL_UVA = "https://api.argentinadatos.com/v1/finanzas/indices/uva";
const CLAVE = "ff_cotizaciones";

const pedir = async (url) => {
  if (Capacitor.isNativePlatform()) {
    const { status, data } = await CapacitorHttp.get({
      url,
      connectTimeout: 10000,
      readTimeout: 15000,
    });
    if (status !== 200) throw new Error(`Respuesta ${status}`);
    return typeof data === "string" ? JSON.parse(data) : data;
  }
  const respuesta = await fetch(url);
  if (!respuesta.ok) throw new Error(`Respuesta ${respuesta.status}`);
  return respuesta.json();
};

const leer = () => JSON.parse(localStorage.getItem(CLAVE) || "{}");
const guardar = (cambios) =>
  localStorage.setItem(CLAVE, JSON.stringify({ ...leer(), ...cambios }));

// Dólar blue, punta de venta. Sin conexión devuelve null y se escribe a mano.
export const getDolar = async () => {
  try {
    const venta = Number((await pedir(URL_DOLAR)).venta);
    return venta > 0 ? venta : null;
  } catch {
    return null;
  }
};

// La lista completa se pide una vez por día y queda en memoria.
let lista = null;
const getLista = async () => {
  const hoy = hoyTexto();
  if (lista?.dia !== hoy) {
    lista = { dia: hoy, valores: await pedir(URL_UVA) };
  }
  return lista.valores;
};

export const getUva = async (fecha) => {
  try {
    return valorEnFecha(await getLista(), fecha);
  } catch {
    return null;
  }
};

// La última UVA conocida, para mostrar enseguida y sin conexión.
export const getUvaGuardada = () => leer().uva?.valor || null;

export const actualizarUva = async () => {
  const hoy = hoyTexto();
  if (leer().uva?.fecha === hoy) return getUvaGuardada();
  const valor = await getUva(hoy);
  if (valor) guardar({ uva: { valor, fecha: hoy } });
  return getUvaGuardada();
};
