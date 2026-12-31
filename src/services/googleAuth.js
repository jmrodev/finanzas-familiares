import { GoogleAuth } from "@codetrix-studio/capacitor-google-auth";
import { GoogleAuthProvider, signInWithCredential } from "firebase/auth";
import { auth } from "./firebase";

const CLAVE_SYNC_GOOGLE = "ff_google_sync_active";

const CLAVE_ID_PLANILLA = "ff_user_sheet_id";

export const estaSincronizado = () =>
  localStorage.getItem(CLAVE_SYNC_GOOGLE) === "true";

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
    let uid = usuario.id || usuario.userId;
    if (idToken) {
      try {
        const credencial = GoogleAuthProvider.credential(idToken);
        uid = (await signInWithCredential(auth, credencial)).user.uid;
      } catch (a) {
        console.warn("Firebase signInWithCredential warning:", a.message);
      }
    }
    return {
      uid,
      email: usuario.email,
      displayName: usuario.name || usuario.givenName || "Usuario Google",
      photoURL: usuario.imageUrl,
      idToken,
    };
  } catch (e) {
    console.warn("Native Google Auth Error:", e);
    throw e;
  }
};

export const cerrarSesionGoogle = async () => {
  try {
    if (inicializado) {
      await GoogleAuth.signOut().catch(() => {});
    }
  } catch (i) {
    console.warn("Google signOut caught:", i);
  }
};
