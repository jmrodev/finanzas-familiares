import { initializeApp } from "firebase/app";
import { getAuth, onAuthStateChanged } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { conectarNube, desconectarNube } from "./nube.js";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);

export const db = getFirestore(app);

// La versión de prueba no usa Firestore.
const SIN_NUBE = import.meta.env.MODE === "prueba";
const CLAVE_SESION = "ff_firebase_user_session";

export const getUsuarioSesion = () => {
  const guardado = localStorage.getItem(CLAVE_SESION);
  if (guardado) {
    return JSON.parse(guardado);
  } else {
    return null;
  }
};

export const setUsuarioSesion = (usuario) => {
  if (usuario) {
    localStorage.setItem(CLAVE_SESION, JSON.stringify(usuario));
  } else {
    localStorage.removeItem(CLAVE_SESION);
  }
};

// Manda la sesión de Firebase y no la guardada: es la que Firestore acepta.
if (!SIN_NUBE) {
  onAuthStateChanged(auth, (usuario) => {
    if (usuario) {
      conectarNube(db, usuario);
    } else {
      desconectarNube(getUsuarioSesion() ? "reconectar" : "celular");
    }
  });
}
