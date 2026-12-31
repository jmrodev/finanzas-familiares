import {
  actualizarPrestamo,
  agregarRegistro,
  eliminarGasto,
  eliminarIngreso,
  leerRegistros,
  pagarCuota,
} from "./datos.js";
import { quienSoy } from "./nube.js";
import { hoyTexto } from "../utils/fecha.js";
import {
  cuotasGuardadas,
  esPrestamoDado,
  personaDe,
  saldoDe,
} from "../utils/prestamo.js";

// Hace un cambio que además anota un ingreso o un gasto, y devuelve la función
// que deja todo como estaba.
const conDeshacer = async (prestamo, accion) => {
  const hoja = esPrestamoDado(prestamo) ? "Ingresos" : "Gastos";
  const anteriores = new Set((await leerRegistros(hoja)).map((r) => r.ID));
  await accion(hoja);
  // El detalle trae el ID del préstamo: así no se confunde con otro registro que
  // haya llegado de la nube en ese momento.
  const anotados = (await leerRegistros(hoja)).filter(
    (r) =>
      !anteriores.has(r.ID) && String(r.Detalle).includes(`(${prestamo.ID})`),
  );
  return async () => {
    await actualizarPrestamo(prestamo.ID, {
      "Saldo Pendiente": prestamo["Saldo Pendiente"],
      Estado: prestamo.Estado,
      Cuotas: prestamo.Cuotas,
    });
    const eliminar = hoja === "Ingresos" ? eliminarIngreso : eliminarGasto;
    for (const { ID } of anotados) {
      await eliminar(ID);
    }
  };
};

export const registrarCuota = (prestamo, numero) =>
  conDeshacer(prestamo, () => pagarCuota(prestamo.ID, numero, hoyTexto()));

// `medioPago` vacío: se da por saldado sin que haya entrado ni salido dinero.
export const saldarPrestamo = (prestamo, medioPago) =>
  conDeshacer(prestamo, async (hoja) => {
    const saldo = saldoDe(prestamo);
    const hoy = hoyTexto();
    await actualizarPrestamo(prestamo.ID, {
      "Saldo Pendiente": "0",
      Estado: "Cancelado",
      Cuotas: cuotasGuardadas(prestamo).map((cuota) =>
        cuota.estado === "Pagada"
          ? cuota
          : {
              ...cuota,
              estado: "Pagada",
              fechaPago: hoy,
              ...(medioPago && { medioPago }),
            },
      ),
    });
    if (medioPago && saldo > 0) {
      const cobro = hoja === "Ingresos";
      await agregarRegistro(hoja, [
        hoy,
        cobro ? "Cobro Préstamo" : "Pago Préstamo",
        `${cobro ? "Cobro" : "Pago"} del saldo ${cobro ? "de" : "a"} ${personaDe(prestamo)} (${prestamo.ID})`,
        saldo,
        quienSoy("Yo"),
        medioPago,
      ]);
    }
  });
