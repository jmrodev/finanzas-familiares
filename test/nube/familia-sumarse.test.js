// Este celular es el de Leo, que se suma a la familia de Mia.
import { ls } from "../entorno.js";
import test, { after } from "node:test";
import assert from "node:assert/strict";
import {
  deleteField,
  doc,
  getDoc,
  setDoc,
  Timestamp,
  updateDoc,
} from "firebase/firestore";
import { abrir, cerrar, hasta } from "./emulador.js";

ls.setItem(
  "ff_local_db_prestamos",
  JSON.stringify([
    { ID: "P-1234", "Familiar/Persona": "De Leo", "Monto Total": "5" },
  ]),
);
const datos = await import("../../src/services/datos.js");
const nube = await import("../../src/services/nube.js");
const flia = await import("../../src/services/familia.js");
const mia = abrir("mia");
const enMia = (ruta) => doc(mia, `familias/fmia/${ruta}`);
const invitar = (codigo, vence = Date.now() + 3600_000) =>
  setDoc(doc(mia, `invitaciones/${codigo}`), {
    familia: "fmia",
    vence: Timestamp.fromMillis(vence),
  });
const personas = async () =>
  (await datos.leerRegistros("Prestamos"))
    .map((p) => p["Familiar/Persona"])
    .sort();

after(async () => {
  nube.desconectarNube();
  await cerrar();
});

test("preparar la familia de Mia y conectar a Leo", async () => {
  await setDoc(doc(mia, "familias/fmia"), {
    duenio: "mia",
    creada: "2027-01-01",
    miembros: { mia: { nombre: "Mia" } },
  });
  await setDoc(enMia("prestamos/P-1234"), {
    ID: "P-1234",
    "Familiar/Persona": "De Mia",
    "Monto Total": "9",
    _v: 2,
    _updatedAt: "2027-01-01T00:00:00.000Z",
  });
  nube.conectarNube(abrir("leo2"), { uid: "leo2", email: "leo@example.com" });
  await hasta(nube.estaAlDia, "conectar");
});
test("rechaza códigos mal escritos y vencidos", async () => {
  await assert.rejects(flia.sumarse("abc", "Leo", false), /12 letras/);
  await assert.rejects(flia.sumarse("AAAABBBBCCCC", "Leo", false), /venció/);
  await invitar("AAAABBBBDDDD", Date.now() - 1000);
  await assert.rejects(flia.sumarse("AAAABBBBDDDD", "Leo", false), /venció/);
  assert.deepEqual(await personas(), ["De Leo"]);
});
test("sumarse dejando lo propio aparte", async () => {
  await invitar("AAAABBBBEEEE");
  await flia.sumarse("aaaa-bbbb-eeee", "Leo", false);
  await hasta(nube.estaAlDia, "sumarse");
  assert.deepEqual(await personas(), ["De Mia"]);
});
test("al salir vuelve lo propio", async () => {
  await flia.salirDeFamilia(false);
  await hasta(nube.estaAlDia, "salir");
  assert.deepEqual(await personas(), ["De Leo"]);
});
test("sumarse compartiendo: dos préstamos con el mismo número no se pisan", async () => {
  await invitar("AAAABBBBFFFF");
  await flia.sumarse("AAAABBBBFFFF", "Leo", true);
  await hasta(nube.estaAlDia, "sumarse");
  assert.deepEqual(await personas(), ["De Leo", "De Mia"]);
  assert.equal(
    (await getDoc(enMia("prestamos/P-1234-leo2"))).data()["Familiar/Persona"],
    "De Leo",
  );
  await datos.pagarCuota("P-1234", 1, "2027-01-05");
  const [gasto] = await datos.leerRegistros("Gastos");
  assert.equal(gasto["Pagado por"], "Leo");
});
test("si lo sacan, deja de sincronizar y puede volver a lo suyo", async () => {
  await datos.sincronizarCola();
  navigator.onLine = false;
  await datos.agregarRegistro("Gastos", [
    "2027-01-06",
    "Otro",
    "sin subir",
    "7",
    "Leo",
    "Efectivo",
  ]);
  await updateDoc(doc(mia, "familias/fmia"), {
    "miembros.leo2": deleteField(),
  });
  navigator.onLine = true;
  await datos.sincronizarCola();
  await hasta(() => nube.getEstadoNube().modo === "fuera-de-familia", "aviso");
  await flia.volverAMisDatos();
  await hasta(nube.estaAlDia, "volver");
  assert.deepEqual(await personas(), ["De Leo"]);
  assert.equal((await datos.leerRegistros("Gastos")).length, 0);
  const { descartados } = await datos.armarRespaldo();
  assert.ok(descartados.some((d) => d.registro.Detalle === "sin subir"));
});
