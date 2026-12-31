import { GoogleAuth } from "@codetrix-studio/capacitor-google-auth";
import {
  GoogleAuthProvider,
  signInWithCredential,
  signOut,
} from "firebase/auth";
import { auth, db } from "./firebase";
import { conectarNube, getEstadoNube } from "./nube";

const CLAVE_SYNC_GOOGLE = "ff_google_sync_active";

const CLAVE_ID_PLANILLA = "ff_user_sheet_id";

export const estaSincronizado = () =>
  ["conectando", "conectado", "fuera-de-familia"].includes(
    getEstadoNube().modo,
  );

export const limpiarSincronizacion = () => {
  localStorage.removeItem(CLAVE_SYNC_GOOGLE);
  localStorage.removeItem(CLAVE_ID_PLANILLA);
};

let inicializado = false;

export const inicializarGoogleAuth = () => {
  if (!inicializado) {
    try {
      GoogleAuth.initialize({
        clientId: import.meta.env.VITE_GOOGLE_CLIENT_ID,
        scopes: ["profile", "email"],
        grantOfflineAccess: true,
      });
      inicializado = true;
    } catch (i) {
      console.warn("GoogleAuth init error:", i);
    }
  }
};

export const iniciarSesionGoogle = async () => {
  inicializarGoogleAuth();
  try {
    const usuario = await GoogleAuth.signIn();
    const idToken = usuario.authentication?.idToken;
    // Sin sesión de Firebase no hay dónde guardar: tiene que fallar a la vista.
    if (!idToken) throw new Error("Google no devolvió la credencial.");
    const credencial = GoogleAuthProvider.credential(idToken);
    const { user } = await signInWithCredential(auth, credencial);
    conectarNube(db, user);
    const { modo, error } = getEstadoNube();
    if (modo === "otra-cuenta") {
      await cerrarSesionGoogle();
      throw new Error(error);
    }
    return {
      uid: user.uid,
      email: usuario.email,
      displayName: usuario.name || usuario.givenName || "Usuario Google",
      photoURL: usuario.imageUrl,
    };
  } catch (e) {
    console.warn("Native Google Auth Error:", e);
    throw e;
  }
};

export const cerrarSesionGoogle = async () => {
  try {
    await signOut(auth);
    if (inicializado) {
      await GoogleAuth.signOut().catch(() => {});
    }
  } catch (i) {
    console.warn("Google signOut caught:", i);
  }
};
