import test from "node:test";
import assert from "node:assert/strict";
import { conRelevo } from "../src/utils/relevo.js";

const probar = (respuestas, extra) => {
  const pedidas = [];
  const cortadas = [];
  const resultado = conRelevo(
    Object.keys(respuestas),
    (nombre, signal) => {
      pedidas.push(nombre);
      signal.addEventListener("abort", () => cortadas.push(nombre));
      return respuestas[nombre]();
    },
    { espera: 20, sigue: (error) => error.message === "sin cupo", ...extra },
  );
  return { resultado, pedidas, cortadas };
};
const colgada = () => new Promise(() => {});
const falla = (mensaje) => async () => {
  throw new Error(mensaje);
};

test("si la primera responde, no se usa la segunda", async () => {
  const { resultado, pedidas } = probar({ a: async () => "A", b: colgada });
  assert.equal(await resultado, "A");
  await new Promise((listo) => setTimeout(listo, 40));
  assert.deepEqual(pedidas, ["a"]);
});

test("si la primera se cuelga, responde la segunda y se corta la primera", async () => {
  const { resultado, cortadas } = probar({ a: colgada, b: async () => "B" });
  assert.equal(await resultado, "B");
  assert.ok(cortadas.includes("a"));
});

test("la primera todavía puede responder después de sumar la segunda", async () => {
  const lenta = () => new Promise((listo) => setTimeout(() => listo("A"), 50));
  const { resultado, pedidas } = probar({ a: lenta, b: falla("otro") });
  assert.equal(await resultado, "A");
  assert.deepEqual(pedidas, ["a", "b"]);
});

test("sin cupo pasa a la segunda; otros errores se informan enseguida", async () => {
  const cupo = probar({ a: falla("sin cupo"), b: async () => "B" });
  assert.equal(await cupo.resultado, "B");
  const otro = probar({ a: falla("rechazada"), b: async () => "B" });
  await assert.rejects(otro.resultado, /rechazada/);
  assert.deepEqual(otro.pedidas, ["a"]);
});

test("al cancelar se cortan los pedidos y no se suman más", async () => {
  const control = new AbortController();
  const { resultado, pedidas, cortadas } = probar(
    { a: colgada, b: colgada },
    { signal: control.signal },
  );
  control.abort();
  await assert.rejects(resultado, { name: "AbortError" });
  await new Promise((listo) => setTimeout(listo, 40));
  assert.deepEqual(pedidas, ["a"]);
  assert.deepEqual(cortadas, ["a"]);
});
