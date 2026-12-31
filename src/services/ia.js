import { initializeApp } from "firebase/app";
import {
  inMemoryPersistence,
  initializeAuth,
  updateCurrentUser,
} from "firebase/auth";
import { CATEGORIAS } from "../components/categoriasGasto";
import {
  PEDIDO,
  convieneOtroModelo,
  interpretarLectura,
} from "../utils/ticket";
import { conRelevo } from "../utils/relevo";
import { auth } from "./firebase";
import { pedirComprobante } from "./appCheck";

// Primero el más rápido. El otro lo cubre si demora, no tiene cupo o lo dan de
// baja. Los dos se pueden usar sin plan pago (visto el 31/12/2026):
// https://firebase.google.com/docs/ai-logic/models
const MODELOS = ["gemini-3.5-flash-lite", "gemini-helium"];
const ESPERA_RELEVO = 8_000;
const ESPERA = 40_000;
const LADO_MAXIMO = 1600;
// La app de Android del proyecto de Firebase, que es la registrada en App Check.
// Es un identificador público, no una clave.
const APP_ANDROID = "1:631533723475:android:654096a25bf9d94f6b0ba6";

// Cada persona lo elige en su celular. Arranca apagada.
const CLAVE_ACTIVA = "ff_ia_activa";
export const iaActiva = () => localStorage.getItem(CLAVE_ACTIVA) === "si";
export const activarIa = (activa) =>
  activa
    ? localStorage.setItem(CLAVE_ACTIVA, "si")
    : localStorage.removeItem(CLAVE_ACTIVA);

const fallo = (code, message) => Object.assign(new Error(message), { code });

let preparada = null;
// Falso mientras Google todavía está comprobando el celular.
let comprobado = false;

// La IA usa una conexión aparte de la de los datos: si App Check falla, la
// sincronización sigue igual.
const preparar = async () => {
  const [ai, appCheck] = await Promise.all([
    import("firebase/ai"),
    import("firebase/app-check"),
  ]);
  const config = { ...auth.app.options, appId: APP_ANDROID };
  const app = initializeApp(config, "ia");
  appCheck.initializeAppCheck(app, {
    provider: new appCheck.CustomProvider({
      getToken: async () => {
        try {
          const token = await pedirComprobante({
            apiKey: config.apiKey,
            appId: config.appId,
            projectId: config.projectId,
            senderId: config.messagingSenderId,
          });
          comprobado = true;
          return { token, expireTimeMillis: Date.now() + 5 * 60_000 };
        } catch (error) {
          throw fallo("app-check", `App Check: ${error.message}`);
        }
      },
    }),
    isTokenAutoRefreshEnabled: false,
  });
  const sesion = initializeAuth(app, { persistence: inMemoryPersistence });
  const servicio = ai.getAI(app, {
    backend: new ai.GoogleAIBackend(),
    useLimitedUseAppCheckTokens: true,
  });
  return { ai, servicio, sesion };
};

const pedir = async (partes, configuracion, signal) => {
  if (!navigator.onLine) throw fallo("sin-internet", "Sin internet");
  await auth.authStateReady();
  if (!auth.currentUser) throw fallo("sin-cuenta", "Sin cuenta de Google");
  preparada ??= preparar();
  const { ai, servicio, sesion } = await preparada.catch((error) => {
    preparada = null;
    throw error;
  });
  if (sesion.currentUser?.uid !== auth.currentUser.uid) {
    await updateCurrentUser(sesion, auth.currentUser);
  }
  return conRelevo(
    MODELOS,
    async (model, corte) => {
      const { response } = await ai
        .getGenerativeModel(servicio, {
          model,
          generationConfig: {
            ...configuracion(ai),
            // Copiar un ticket no necesita que piense: así responde antes.
            thinkingConfig: { thinkingLevel: ai.ThinkingLevel.MINIMAL },
          },
        })
        .generateContent(partes, { signal: corte });
      return response.text();
    },
    { espera: ESPERA_RELEVO, sigue: convieneOtroModelo, signal },
  );
};

// El límite cubre todo, también lo que tarde el celular en identificarse.
const conLimite = (tarea, cancelar) => {
  comprobado = false;
  const control = new AbortController();
  const cortar = () => control.abort();
  cancelar?.addEventListener("abort", cortar);
  let reloj;
  return Promise.race([
    tarea(control.signal),
    new Promise((_listo, rechazar) => {
      reloj = setTimeout(() => {
        rechazar(
          comprobado
            ? fallo("demora", "La IA tardó demasiado")
            : fallo("demora-celular", "No terminó de comprobar el celular"),
        );
        cortar();
      }, ESPERA);
    }),
  ]).finally(() => {
    clearTimeout(reloj);
    cancelar?.removeEventListener("abort", cortar);
  });
};

// Se vuelve a dibujar para mandar solo la imagen: el archivo original puede
// traer escondido el lugar y el celular con que se sacó.
const soloLaImagen = async (foto) => {
  const imagen = new Image();
  imagen.src = foto;
  await imagen.decode();
  const escala = Math.min(
    1,
    LADO_MAXIMO / Math.max(imagen.naturalWidth, imagen.naturalHeight),
  );
  const lienzo = document.createElement("canvas");
  lienzo.width = Math.round(imagen.naturalWidth * escala);
  lienzo.height = Math.round(imagen.naturalHeight * escala);
  lienzo.getContext("2d").drawImage(imagen, 0, 0, lienzo.width, lienzo.height);
  return lienzo.toDataURL("image/jpeg", 0.8).split(",")[1];
};

const formaDeLectura = ({ Schema }) => ({
  responseMimeType: "application/json",
  responseSchema: Schema.object({
    properties: {
      esTicket: Schema.boolean(),
      total: Schema.string({ nullable: true }),
      comercio: Schema.string({ nullable: true }),
      fecha: Schema.string({ nullable: true }),
      categoria: Schema.enumString({
        enum: CATEGORIAS.map(([valor]) => valor),
        nullable: true,
      }),
    },
  }),
});

// Lee la foto de un ticket. Devuelve { monto, detalle, fecha, categoria }, con
// null en lo que no se pudo leer, o null si no es un ticket.
export const leerTicket = (foto, cancelar) =>
  conLimite(async (signal) => {
    const data = await soloLaImagen(foto);
    const texto = await pedir(
      [{ inlineData: { mimeType: "image/jpeg", data } }, { text: PEDIDO }],
      formaDeLectura,
      signal,
    );
    return interpretarLectura(
      JSON.parse(texto),
      CATEGORIAS.map(([valor]) => valor),
    );
  }, cancelar);

// Un pedido mínimo, sin fotos ni datos, para saber si la conexión anda.
export const probarIa = () =>
  conLimite((signal) =>
    pedir([{ text: "Respondé solo: listo" }], () => ({}), signal),
  );
