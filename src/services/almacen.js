// Fotos y respaldos internos. Van en IndexedDB porque localStorage tiene un
// límite de unos 5 MB, que se llena con pocas fotos.
let base;

const abrir = () => {
  base ??= new Promise((resolver, rechazar) => {
    const pedido = indexedDB.open("finanzas-familiares", 1);
    pedido.onupgradeneeded = () => pedido.result.createObjectStore("datos");
    pedido.onsuccess = () => resolver(pedido.result);
    pedido.onerror = () => {
      base = undefined;
      rechazar(pedido.error);
    };
  });
  return base;
};

export const leer = async (clave) => {
  const db = await abrir();
  return new Promise((resolver, rechazar) => {
    const pedido = db.transaction("datos").objectStore("datos").get(clave);
    pedido.onsuccess = () => resolver(pedido.result);
    pedido.onerror = () => rechazar(pedido.error);
  });
};

export const guardar = async (clave, valor) => {
  const db = await abrir();
  return new Promise((resolver, rechazar) => {
    const tx = db.transaction("datos", "readwrite");
    tx.objectStore("datos").put(valor, clave);
    tx.oncomplete = () => resolver();
    tx.onerror = () => rechazar(tx.error);
    tx.onabort = () => rechazar(tx.error);
  });
};

// Agrega a una lista guardada en una sola transacción, para no pisar otra alta.
export const sumar = async (clave, elementos) => {
  if (!elementos.length) return;
  const db = await abrir();
  return new Promise((resolver, rechazar) => {
    const tx = db.transaction("datos", "readwrite");
    const datos = tx.objectStore("datos");
    const pedido = datos.get(clave);
    pedido.onsuccess = () =>
      datos.put([...(pedido.result || []), ...elementos], clave);
    tx.oncomplete = () => resolver();
    tx.onerror = () => rechazar(tx.error);
    tx.onabort = () => rechazar(tx.error);
  });
};

export const calcularHuella = async (texto) => {
  const hash = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(texto),
  );
  return [...new Uint8Array(hash)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
};

export const guardarFotos = async (fotos) => {
  const ids = [];
  for (const foto of fotos) {
    const id = await calcularHuella(foto);
    await guardar(`foto:${id}`, foto);
    ids.push(id);
  }
  return ids;
};

export const leerFoto = (id) => leer(`foto:${id}`);
export const guardarFoto = (id, foto) => guardar(`foto:${id}`, foto);
