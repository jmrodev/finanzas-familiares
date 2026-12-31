import { Capacitor } from "@capacitor/core";
import { LocalNotifications } from "@capacitor/local-notifications";
import { proximosAvisos } from "../utils/avisos";

const CLAVE = "ff_avisos_vencimientos";
const CANAL = "vencimientos";

// "si", "no" o null si todavía no eligió.
export const getAvisosActivos = () => localStorage.getItem(CLAVE);

export const hayAvisos = () => Capacitor.isNativePlatform();

const reemplazar = async (...datos) => {
  const { notifications: anteriores } = await LocalNotifications.getPending();
  if (anteriores.length > 0) {
    await LocalNotifications.cancel({
      notifications: anteriores.map(({ id }) => ({ id })),
    });
  }
  const avisos = getAvisosActivos() === "si" ? proximosAvisos(...datos) : [];
  if (avisos.length > 0) {
    await LocalNotifications.schedule({
      notifications: avisos.map(({ at, title, body }, indice) => ({
        id: indice + 1,
        title,
        body,
        channelId: CANAL,
        schedule: { at, allowWhileIdle: true },
      })),
    });
  }
};

// De a una por vez: dos a la vez podrían dejar avisos de cuotas ya pagadas.
let enCurso = Promise.resolve();
export const programarAvisos = (prestamos, gastos, config) => {
  if (!hayAvisos()) {
    return enCurso;
  }
  enCurso = enCurso
    .then(() => reemplazar(prestamos, gastos, config))
    .catch((error) => console.warn("No se programaron los avisos:", error));
  return enCurso;
};

// Pide el permiso del celular. Devuelve false si la persona no lo da.
export const activarAvisos = async () => {
  const { display } = await LocalNotifications.requestPermissions();
  if (display !== "granted") {
    return false;
  }
  // Los Android anteriores al 8 no tienen canales.
  await LocalNotifications.createChannel({
    id: CANAL,
    name: "Vencimientos",
    importance: 4,
    visibility: 0,
  }).catch(() => {});
  localStorage.setItem(CLAVE, "si");
  return true;
};

export const desactivarAvisos = () => localStorage.setItem(CLAVE, "no");
