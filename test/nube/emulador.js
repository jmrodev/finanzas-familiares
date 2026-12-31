import assert from "node:assert/strict";
import { deleteApp, initializeApp } from "firebase/app";
import { connectFirestoreEmulator, getFirestore } from "firebase/firestore";

const apps = [];
export const abrir = (uid) => {
  const app = initializeApp(
    { projectId: "demo-ff", apiKey: "x" },
    `${uid}-${apps.length}`,
  );
  apps.push(app);
  const db = getFirestore(app);
  connectFirestoreEmulator(db, "127.0.0.1", 8085, {
    mockUserToken: { sub: uid, user_id: uid },
  });
  return db;
};
export const hasta = async (condicion, que) => {
  for (let i = 0; i < 100; i++) {
    if (await condicion()) return;
    await new Promise((r) => setTimeout(r, 100));
  }
  assert.fail(`no pasó: ${que}`);
};

export const cerrar = () => Promise.all(apps.map(deleteApp));
