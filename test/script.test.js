import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

// Planilla simulada: solo lo que usa la copia completa.
const crearHoja = (nombre, filas) => ({
  nombre,
  filas,
  protegida: false,
  getLastRow() {
    return this.filas.findLastIndex((f) => f.some((c) => c !== "")) + 1;
  },
  getLastColumn: () => filas[0].length,
  getMaxRows() {
    return this.filas.length;
  },
  insertRowsAfter(_fila, n) {
    for (let i = 0; i < n; i++) this.filas.push(filas[0].map(() => ""));
  },
  getRange(f, c, nf, nc) {
    const rango = {
      getValues: () =>
        this.filas
          .slice(f - 1, f - 1 + nf)
          .map((x) => x.slice(c - 1, c - 1 + nc)),
      setValues: (v) => {
        assert.ok(f - 1 + nf <= this.filas.length, "faltan filas");
        v.forEach((fila, i) =>
          this.filas[f - 1 + i].splice(c - 1, nc, ...fila),
        );
      },
      clearContent: () => {
        for (let i = 0; i < nf; i++)
          this.filas[f - 1 + i].fill("", c - 1, c - 1 + nc);
      },
      setNumberFormat: () => rango,
    };
    return rango;
  },
  copyTo(ss) {
    const copia = crearHoja("", structuredClone(this.filas));
    ss.hojas.push(copia);
    return copia;
  },
  setName(n) {
    this.nombre = n;
  },
  getProtections() {
    return this.protegida ? [1] : [];
  },
  protect() {
    this.protegida = true;
    const p = { setDescription: () => p, setWarningOnly: () => p };
    return p;
  },
});

const preparar = () => {
  const ss = {
    hojas: [
      crearHoja("📊 Resumen", [["x"]]),
      crearHoja("Prestamos", [
        ["ID", "Familiar / Persona", "Monto Total"],
        ["P-9", "Viejo", 1],
      ]),
      // Como la planilla real: sin columna ID.
      crearHoja("Gastos", [
        ["Fecha", "Detalle", "Monto"],
        ["a", "repetido", 1],
        ["a", "repetido", 1],
        ["a", "repetido", 1],
      ]),
      crearHoja("Ingresos", [["Fecha", "Monto"]]),
    ],
    getSheetByName(n) {
      return this.hojas.find((h) => h.nombre === n) || null;
    },
  };
  const props = {};
  const contexto = vm.createContext({
    SpreadsheetApp: {
      getActiveSpreadsheet: () => ss,
      ProtectionType: { SHEET: 1 },
    },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    PropertiesService: {
      getScriptProperties: () => ({
        getProperty: (k) => props[k] ?? null,
        setProperty: (k, v) => (props[k] = v),
      }),
    },
    ContentService: {
      MimeType: {},
      createTextOutput: (t) => ({ setMimeType: () => JSON.parse(t) }),
    },
  });
  vm.runInContext(
    readFileSync(new URL("../apps-script/Codigo.gs", import.meta.url), "utf8"),
    contexto,
  );
  const enviar = (cuenta, Gastos, Prestamos = []) =>
    contexto.doPost({
      postData: {
        contents: JSON.stringify({
          action: "copiaCompleta",
          cuenta,
          hojas: { Prestamos, Gastos, Ingresos: [] },
        }),
      },
    });
  return { ss, enviar };
};
const con = (hoja) => JSON.parse(JSON.stringify(hoja.filas));

test("reemplaza las filas, saca repetidos y guarda cómo estaba", () => {
  const { ss, enviar } = preparar();
  const r = enviar(
    "ana",
    [{ ID: "G-1", Fecha: "2027-01-01", Detalle: "=1+1", Monto: 10 }],
    [
      { ID: "P-1", "Familiar/Persona": "Ana", "Monto Total": 5 },
      { ID: "P-2", "Familiar/Persona": "Leo", "Monto Total": 6 },
    ],
  );
  assert.equal(r.copia, true);
  assert.deepEqual(con(ss.getSheetByName("Gastos")).slice(1), [
    ["2027-01-01", "'=1+1", 10],
    ["", "", ""],
    ["", "", ""],
  ]);
  assert.deepEqual(con(ss.getSheetByName("Prestamos")).slice(1), [
    ["P-1", "Ana", 5],
    ["P-2", "Leo", 6],
  ]);
  enviar("ana", []);
  assert.equal(
    con(ss.getSheetByName("Gastos (antes de la copia)"))[1][1],
    "repetido",
  );
});
test("otra cuenta no puede pisar la planilla", () => {
  const { ss, enviar } = preparar();
  enviar("ana", [{ Monto: 10 }]);
  const r = enviar("leo", []);
  assert.equal(r.status, "error");
  assert.equal(con(ss.getSheetByName("Gastos"))[1][2], 10);
});
