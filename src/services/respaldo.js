import { Capacitor } from "@capacitor/core";
import { Directory, Encoding, Filesystem } from "@capacitor/filesystem";
import { Share } from "@capacitor/share";
import { armarRespaldo } from "./datos.js";

// Arma un archivo con todo (también las fotos) y lo ofrece para guardar o mandar.
export const compartirRespaldo = async () => {
  const texto = JSON.stringify(await armarRespaldo());
  const nombre = `finanzas-familiares-${new Date().toISOString().slice(0, 10)}.json`;
  if (!Capacitor.isNativePlatform()) {
    const enlace = document.createElement("a");
    enlace.href = URL.createObjectURL(
      new Blob([texto], { type: "application/json" }),
    );
    enlace.download = nombre;
    enlace.click();
    setTimeout(() => URL.revokeObjectURL(enlace.href), 10000);
    return;
  }
  const { uri } = await Filesystem.writeFile({
    path: nombre,
    data: texto,
    directory: Directory.Cache,
    encoding: Encoding.UTF8,
  });
  await Share.share({ title: nombre, files: [uri] });
};
