import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  getFirestore,
  setDoc,
} from "firebase/firestore";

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

// La versión de prueba no escribe en Firestore.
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

export const guardarEnFirestore = async (coleccion, registro) => {
  if (SIN_NUBE) return;
  const usuario = getUsuarioSesion();
  const userId = usuario?.uid || usuario?.email || "default_user";
  const docId = registro.ID || registro.id || `doc_${Date.now()}`;
  try {
    const ref = doc(db, `usuarios/${userId}/${coleccion}`, String(docId));
    await setDoc(
      ref,
      {
        ...registro,
        _userEmail: usuario?.email || "",
        _updatedAt: new Date().toISOString(),
      },
      {
        merge: true,
      },
    );
    console.log(`[Firestore] Guardado en ${coleccion}:`, docId);
  } catch (l) {
    console.warn(`[Firestore] Error guardando en ${coleccion}:`, l.message);
  }
};

export const subirTodoAFirestore = async () => {
  const prestamos = JSON.parse(
    localStorage.getItem("ff_local_db_prestamos") || "[]",
  );
  const gastos = JSON.parse(localStorage.getItem("ff_local_db_gastos") || "[]");
  const ingresos = JSON.parse(
    localStorage.getItem("ff_local_db_ingresos") || "[]",
  );
  for (const registro of prestamos) {
    await guardarEnFirestore("prestamos", registro);
  }
  for (const registro of gastos) {
    await guardarEnFirestore("gastos", registro);
  }
  for (const registro of ingresos) {
    await guardarEnFirestore("ingresos", registro);
  }
};

export const descargarDeFirestore = async () => {
  const usuario = getUsuarioSesion();
  const userId = usuario?.uid || usuario?.email || "default_user";
  const prestamos = [];
  const gastos = [];
  const ingresos = [];
  try {
    (await getDocs(collection(db, `usuarios/${userId}/prestamos`))).forEach(
      (documento) => prestamos.push(documento.data()),
    );
    (await getDocs(collection(db, `usuarios/${userId}/gastos`))).forEach(
      (documento) => gastos.push(documento.data()),
    );
    (await getDocs(collection(db, `usuarios/${userId}/ingresos`))).forEach(
      (documento) => ingresos.push(documento.data()),
    );
    if (prestamos.length > 0) {
      localStorage.setItem("ff_local_db_prestamos", JSON.stringify(prestamos));
    }
    if (gastos.length > 0) {
      localStorage.setItem("ff_local_db_gastos", JSON.stringify(gastos));
    }
    if (ingresos.length > 0) {
      localStorage.setItem("ff_local_db_ingresos", JSON.stringify(ingresos));
    }
  } catch (l) {
    console.warn("[Firestore] Error descargando datos:", l.message);
  }
  return {
    prestamos,
    gastos,
    ingresos,
  };
};

export const eliminarDeFirestore = async (coleccion, id) => {
  if (SIN_NUBE) return;
  const usuario = getUsuarioSesion();
  const userId = usuario?.uid || usuario?.email || "default_user";
  try {
    const ref = doc(db, `usuarios/${userId}/${coleccion}`, String(id));
    await deleteDoc(ref);
    console.log(`[Firestore] Eliminado de ${coleccion}:`, id);
  } catch (a) {
    console.warn(`[Firestore] Error eliminando de ${coleccion}:`, a.message);
  }
};
