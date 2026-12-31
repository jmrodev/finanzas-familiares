import test from "node:test";
import assert from "node:assert/strict";
import {
  convieneOtroModelo,
  interpretarLectura,
  montoImpreso,
  textoDeError,
  textoLectura,
} from "../src/utils/ticket.js";

const hoy = new Date(2026, 11, 31, 22, 30);
const categorias = ["Supermercado / Comida", "Salud / Farmacia"];
const leer = (cambios) =>
  interpretarLectura(
    {
      esTicket: true,
      total: "$ 12.500,50",
      comercio: " Carrefour\n Tandil ",
      fecha: "2026-12-30",
      categoria: "Supermercado / Comida",
      ...cambios,
    },
    categorias,
    hoy,
  );

test("un ticket completa monto, comercio, fecha y categoría", () => {
  const lectura = leer();
  assert.deepEqual(lectura, {
    monto: "12500.5",
    detalle: "Carrefour Tandil",
    fecha: "2026-12-30",
    categoria: "Supermercado / Comida",
  });
  assert.match(textoLectura(lectura), /^Listo/);
});

test("el total impreso se entiende con puntos, comas o ninguno", () => {
  const casos = {
    "12.500": "12500",
    "12.500,00": "12500",
    "12500.00": "12500",
    "12,500.75": "12500.75",
    "TOTAL: $1.234.567,8": "1234567.8",
    850: "850",
    7: "7",
    "0,00": null,
    "-500,00": null,
    "sin total": null,
    "": null,
  };
  for (const [texto, monto] of Object.entries(casos)) {
    assert.equal(montoImpreso(texto), monto, texto);
  }
  assert.equal(montoImpreso(null), null);
  assert.equal(montoImpreso(850), null);
});

test("lo dudoso queda sin completar y se avisa", () => {
  for (const fecha of [
    "2027-01-01",
    "2024-05-01",
    "2026-02-30",
    "30/12/26",
    null,
  ]) {
    assert.equal(leer({ fecha }).fecha, null, String(fecha));
  }
  assert.equal(leer({ fecha: "2026-12-31" }).fecha, "2026-12-31");
  assert.equal(leer({ categoria: "Inventada" }).categoria, null);
  assert.equal(
    textoLectura(leer({ fecha: null, total: null })),
    "No pude leer el monto y la fecha. Completalo y revisá el resto antes de guardar.",
  );
});

test("una foto que no es un ticket no completa nada", () => {
  assert.equal(leer({ esTicket: false }), null);
  assert.equal(
    leer({ total: null, comercio: "", fecha: null, categoria: null }),
    null,
  );
  assert.equal(interpretarLectura(null, categorias, hoy), null);
});

test("los errores se explican y solo algunos prueban con otro modelo", () => {
  const conEstado = (status) => ({ customErrorData: { status }, message: "x" });
  assert.equal(convieneOtroModelo(conEstado(429)), true);
  assert.equal(convieneOtroModelo(conEstado(403)), false);
  assert.equal(convieneOtroModelo(new Error("x")), false);
  assert.match(textoDeError(conEstado(429)), /límite/);
  assert.match(textoDeError({ code: "sin-internet" }), /Sin internet/);
});

test("cada falla de App Check dice qué hacer", () => {
  // El SDK envuelve el error de App Check y le cambia el código.
  const texto = (causa) =>
    textoDeError({
      code: "error",
      message: `Error fetching from x: App Check: ${causa}`,
    });
  assert.match(
    texto("Error returned from API. code: 403 body: App attestation failed."),
    /huella/,
  );
  assert.match(texto("Too many attempts."), /Cerrá la app/);
  assert.match(texto("Integrity API error (-3): Network error"), /en un rato/);
  assert.match(texto("Integrity API error (-14): Play Store"), /Actualizá/);
  assert.match(texto("otra cosa"), /detalle técnico/);
  // El comprobante salió bien y lo rechazó la IA: no es la misma falla.
  assert.match(
    textoDeError({
      code: "fetch-error",
      message: "[401 ] Firebase App Check token is invalid.",
      customErrorData: { status: 401 },
    }),
    /no aceptó el comprobante/,
  );
});
