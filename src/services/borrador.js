import { App } from "@capacitor/app";
import { guardar, leer } from "./almacen.js";

// Con la cámara abierta, Android puede cerrar la app para liberar memoria. Antes
// de abrirla se guarda el gasto a medio cargar, y al volver se retoma.
const CLAVE = "borrador-gasto";
const DURACION = 60 * 60_000;

export const guardarBorrador = (borrador) =>
  guardar(CLAVE, { ...borrador, cuando: Date.now() });

export const borrarBorrador = () => guardar(CLAVE, null);

// Se usa una sola vez: si algo sale mal al retomarlo, no vuelve a aparecer.
export const tomarBorrador = async () => {
  const borrador = await leer(CLAVE);
  if (!borrador) return null;
  await borrarBorrador();
  return Date.now() - borrador.cuando < DURACION ? borrador : null;
};

let foto = null;
let alLlegar = null;

const entregar = () => {
  if (foto && alLlegar) {
    alLlegar(foto);
    foto = null;
  }
};

// La foto que se sacó mientras la app estaba cerrada. Puede llegar antes o
// después de que el formulario se vuelva a abrir.
export const escucharFotoRecuperada = () =>
  App.addListener("appRestoredResult", ({ pluginId, success, data }) => {
    if (pluginId === "Camera" && success && data?.base64String) {
      foto = data.base64String;
      entregar();
    }
  });

export const alRecuperarFoto = (oyente) => {
  alLlegar = oyente;
  entregar();
  return () => {
    alLlegar = null;
  };
};
