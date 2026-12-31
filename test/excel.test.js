import test from "node:test";
import assert from "node:assert/strict";
import escribirExcel from "write-excel-file/node";
import { hojasDeExcel } from "../src/utils/excel.js";

const datos = {
  prestamos: [
    {
      ID: "P-1",
      Tipo: "Dado (Presté)",
      "Familiar/Persona": "Ana",
      "Monto Total": "100",
      "Saldo Pendiente": "50",
      Cuotas: [
        {
          numero: 1,
          monto: 50,
          estado: "Pendiente",
          fechaVencimiento: "2027-01-31",
        },
      ],
    },
    {
      ID: "P-2",
      Tipo: "Dado (Presté)",
      "Familiar/Persona": "Leo",
      "Monto Total": "20",
      "Saldo Pendiente": "20",
      Moneda: "USD",
    },
  ],
  gastos: [{ Fecha: "2027-01-02", Detalle: "=1+1", Monto: "10" }],
  ingresos: [{ Fecha: "2027-01-03", Monto: 500 }],
};
const valores = (hoja) => hoja.data.map((f) => f.map((c) => c?.value ?? null));

test("no suma dólares con pesos", () => {
  const [resumen] = hojasDeExcel(datos);
  const filas = valores(resumen);
  assert.deepEqual(filas[1], ["Me deben", "Pesos", 50]);
  assert.deepEqual(filas[3], ["Me deben", "Dólares", 20]);
});
test("arma un archivo que Excel puede abrir, también sin datos", async () => {
  for (const caso of [datos, { prestamos: [], gastos: [], ingresos: [] }]) {
    const archivo = await escribirExcel(hojasDeExcel(caso)).toBuffer();
    assert.equal(archivo.subarray(0, 2).toString(), "PK");
  }
});
