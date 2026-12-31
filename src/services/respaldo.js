import { Capacitor } from "@capacitor/core";
import { Directory, Filesystem } from "@capacitor/filesystem";
import { Share } from "@capacitor/share";
import { hoyTexto } from "../utils/fecha.js";
import { hojasDeExcel } from "../utils/excel.js";
import { armarRespaldo, leerRegistros } from "./datos.js";

const aBase64 = (archivo) =>
  new Promise((resolver, rechazar) => {
    const lector = new FileReader();
    lector.onload = () => resolver(lector.result.split(",")[1]);
    lector.onerror = () => rechazar(lector.error);
    lector.readAsDataURL(archivo);
  });

const compartirArchivo = async (nombre, archivo) => {
  if (!Capacitor.isNativePlatform()) {
    const enlace = document.createElement("a");
    enlace.href = URL.createObjectURL(archivo);
    enlace.download = nombre;
    enlace.click();
    setTimeout(() => URL.revokeObjectURL(enlace.href), 10000);
    return;
  }
  const { uri } = await Filesystem.writeFile({
    path: nombre,
    data: await aBase64(archivo),
    directory: Directory.Cache,
  });
  await Share.share({ title: nombre, files: [uri] });
};

// Arma un archivo con todo (también las fotos) y lo ofrece para guardar o mandar.
export const compartirRespaldo = async () =>
  compartirArchivo(
    `finanzas-familiares-${hoyTexto()}.json`,
    new Blob([JSON.stringify(await armarRespaldo())], {
      type: "application/json",
    }),
  );

// Para mirar o imprimir. Se abre con Excel o con Google Sheets.
export const exportarExcel = async () => {
  const { default: escribirExcel } =
    await import("write-excel-file/universal-single-thread");
  const [prestamos, gastos, ingresos] = await Promise.all(
    ["Prestamos", "Gastos", "Ingresos"].map((hoja) => leerRegistros(hoja)),
  );
  const archivo = await escribirExcel(
    hojasDeExcel({ prestamos, gastos, ingresos }),
  ).toBlob();
  await compartirArchivo(`finanzas-familiares-${hoyTexto()}.xlsx`, archivo);
};
