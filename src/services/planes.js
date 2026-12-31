import { eliminarConfig, guardarConfig } from "./datos.js";
import { nuevoId } from "../utils/fusion.js";
import { idDeTope } from "../utils/topes.js";

// Gastos fijos y topes. Viven en la configuración, que se sincroniza.
export const guardarFijo = async (fijo) => {
  const { id } = await guardarConfig(fijo.ID || nuevoId("fijo"), {
    ...fijo,
    Tipo: "fijo",
  });
  return id;
};

// Las dos devuelven la función para volver atrás.
export const eliminarFijo = async (fijo) => {
  await eliminarConfig(fijo.ID);
  return () => guardarFijo(fijo);
};
export const omitirFijo = async (fijo, mes) => {
  await guardarFijo({ ...fijo, Omitidos: [...(fijo.Omitidos || []), mes] });
  return () => guardarFijo(fijo);
};

export const guardarTope = (categoria, monto) =>
  parseFloat(monto) > 0
    ? guardarConfig(idDeTope(categoria), {
        Tipo: "tope",
        Categoría: categoria,
        Monto: String(monto),
      })
    : eliminarConfig(idDeTope(categoria));
