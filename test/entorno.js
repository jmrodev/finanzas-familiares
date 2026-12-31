// Lo mínimo del navegador que usan los servicios, para probarlos en Node.
import "fake-indexeddb/auto";

const valores = new Map();
globalThis.localStorage = {
  getItem: (k) => valores.get(k) ?? null,
  setItem: (k, v) => valores.set(k, String(v)),
  removeItem: (k) => valores.delete(k),
};
Object.defineProperty(globalThis, "navigator", {
  value: { onLine: true },
  configurable: true,
});
export const ls = globalThis.localStorage;
