import {
  actualizarGasto,
  agregarRegistro,
  guardarConfig,
  leerRegistros,
} from "./datos.js";
import {
  DESCUENTO,
  conMonto,
  creditoDelResumen,
  cuotasDe,
  estaDescontada,
  idDeControl,
  sumarCuotas,
  tildar,
} from "../utils/descuentos.js";

// El monto del gasto es siempre la suma de sus cuotas.
const cambiarCuotas = async (gastoId, cambiar) => {
  const gasto = (await leerRegistros("Gastos")).find((g) => g.ID === gastoId);
  if (!gasto) {
    throw new Error("Esa compra ya no está");
  }
  const cuotas = cuotasDe(gasto).map(cambiar);
  await actualizarGasto(gastoId, {
    Descuentos: cuotas,
    Monto: String(sumarCuotas(cuotas)),
  });
};

export const cambiarCuota = (gastoId, numero, cambio) =>
  cambiarCuotas(gastoId, (c) => (c.numero === numero ? cambio(c) : c));

// Vino con otro monto: se corrige y queda tildada. `enLasQueFaltan` cambia
// también las que todavía no se descontaron.
export const corregirCuota = (gastoId, numero, monto, mes, enLasQueFaltan) =>
  cambiarCuotas(gastoId, (c) =>
    c.numero === numero
      ? tildar(conMonto(c, monto), mes)
      : enLasQueFaltan && !estaDescontada(c)
        ? { ...c, monto: parseFloat(monto) }
        : c,
  );

export const agregarDelResumen = ({
  comercio,
  categoria,
  montoCuota,
  numero,
  totalCuotas,
  mes,
  quien,
}) => {
  const { cuotas, monto, fecha } = creditoDelResumen(
    montoCuota,
    numero,
    totalCuotas,
    mes,
  );
  return agregarRegistro(
    "Gastos",
    [fecha, categoria, comercio, String(monto), quien, DESCUENTO],
    null,
    { Descuentos: cuotas },
  );
};

export const guardarTotalDelResumen = (mes, persona, total) =>
  guardarConfig(idDeControl(mes, persona), {
    Tipo: "control-descuentos",
    Mes: mes,
    Persona: persona,
    Total: String(total),
  });
