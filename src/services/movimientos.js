import {
  actualizarGasto,
  actualizarPrestamo,
  agregarRegistro,
  eliminarGasto,
  eliminarIngreso,
  leerRegistros,
  pagarCuota,
} from "./datos.js";
import { quienSoy } from "./nube.js";
import { monedaDe } from "../utils/moneda.js";
import { hoyTexto } from "../utils/fecha.js";
import {
  cuotasGuardadas,
  esConTarjeta,
  esPrestamoDado,
  montoDe,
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

// `pago` ({ montoPagado, cotizacion }) solo hace falta si el préstamo es en
// dólares o se ajusta: dice cuántos pesos se pagaron.
export const registrarCuota = (prestamo, numero, medioPago, pago) =>
  conDeshacer(prestamo, () =>
    pagarCuota(prestamo.ID, numero, hoyTexto(), medioPago, pago),
  );

// `medioPago` vacío: se da por saldado sin que haya entrado ni salido dinero.
export const saldarPrestamo = (prestamo, medioPago, pago = {}) =>
  conDeshacer(prestamo, async (hoja) => {
    const saldo = pago.montoPagado ?? saldoDe(prestamo);
    const hoy = hoyTexto();
    const pendiente = cuotasGuardadas(prestamo)
      .filter((cuota) => cuota.estado !== "Pagada")
      .reduce((total, cuota) => total + (parseFloat(cuota.monto) || 0), 0);
    // Lo que se pagó de más o de menos se reparte entre las cuotas que faltaban.
    const pagoDe = (cuota) =>
      pago.montoPagado > 0 && pendiente > 0
        ? {
            ...pago,
            montoPagado:
              Math.round(((pago.montoPagado * cuota.monto) / pendiente) * 100) /
              100,
          }
        : pago;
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
              ...(medioPago && { medioPago, ...pagoDe(cuota) }),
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

// Anota la salida o la entrada de dinero de un préstamo nuevo. `montoPesos` es
// 0 si se entregaron dólares. Con la tarjeta de otra persona no entra dinero.
export const anotarEntrega = async (prestamo, montoPesos) => {
  const { ID, Fecha } = prestamo;
  const persona = personaDe(prestamo);
  const conTarjeta = esConTarjeta(prestamo);
  if (!(montoPesos > 0)) {
    return;
  }
  if (esPrestamoDado(prestamo)) {
    const cantidad = cuotasGuardadas(prestamo).length || 1;
    await agregarRegistro("Gastos", [
      Fecha,
      conTarjeta ? "Préstamos / Tarjeta" : "Préstamos",
      conTarjeta
        ? `Compra en tarjeta (${cantidad} cuotas) para ${persona} (${ID})`
        : `Préstamo otorgado a ${persona} (${ID})`,
      montoPesos,
      quienSoy("Juan"),
      conTarjeta ? "Tarjeta de Crédito" : "Efectivo",
      "-",
    ]);
  } else if (!conTarjeta) {
    await agregarRegistro("Ingresos", [
      Fecha,
      "Préstamo Recibido",
      `Préstamo recibido de ${persona} (${ID})`,
      montoPesos,
      quienSoy("Juan"),
      "Efectivo",
    ]);
  }
};

// Al editar un préstamo se cambió entre efectivo y tarjeta: lo anotado tiene que
// acompañar. Un ingreso que sobra se deja de contar solo, en ingresosReales.
export const corregirOrigen = async (id) => {
  const prestamo = (await leerRegistros("Prestamos")).find((p) => p.ID === id);
  const esEntrega = (r) =>
    /^Préstamo(s| Recibido)/.test(r.Categoría) &&
    String(r.Detalle).includes(`(${id})`);
  if (esPrestamoDado(prestamo)) {
    const gasto = (await leerRegistros("Gastos")).find(esEntrega);
    if (gasto) {
      const conTarjeta = esConTarjeta(prestamo);
      await actualizarGasto(gasto.ID, {
        Categoría: conTarjeta ? "Préstamos / Tarjeta" : "Préstamos",
        "Medio de Pago": conTarjeta ? "Tarjeta de Crédito" : "Efectivo",
      });
    }
  } else if (
    monedaDe(prestamo) !== "USD" &&
    !(await leerRegistros("Ingresos")).some(esEntrega)
  ) {
    await anotarEntrega(prestamo, montoDe(prestamo));
  }
};
