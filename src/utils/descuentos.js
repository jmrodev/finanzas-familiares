import { hoyTexto } from "./fecha.js";
import { correrMes } from "./mes.js";

// Compras en comercios que se descuentan del sueldo. Cada gasto lleva en
// `Descuentos` sus cuotas: { numero, totalCuotas, monto, mes, estado }, donde
// `mes` es el mes en que se cobra ese sueldo ("2027-01"). Además pueden tener
// `previsto`, lo que se esperaba si vino otro monto, y `noVino`, los meses en
// que se esperaba y no apareció en el resumen.
export const DESCUENTO = "Descuento de sueldo";

const PENDIENTE = "Pendiente";
const DESCONTADA = "Descontada";

const redondear = (monto) => Math.round(monto * 100) / 100;
export const sumarCuotas = (cuotas) =>
  redondear(cuotas.reduce((total, c) => total + (parseFloat(c.monto) || 0), 0));

export const esDescuento = (gasto) => gasto["Medio de Pago"] === DESCUENTO;
export const estaDescontada = (cuota) => cuota.estado === DESCONTADA;

const mesDeFecha = (fecha) => String(fecha || hoyTexto()).slice(0, 7);

// Una compra de este mes se descuenta del sueldo que se cobra el mes que viene.
export const mesSiguiente = (fecha) => correrMes(mesDeFecha(fecha), 1);

// Reparte el monto. Lo que sobra al redondear va en la última.
const repartir = (monto, numeros, totalCuotas, primerMes) => {
  const cadaUna = redondear(monto / numeros.length);
  return numeros.map((numero, i) => ({
    numero,
    totalCuotas,
    monto:
      i === numeros.length - 1
        ? redondear(monto - cadaUna * (numeros.length - 1))
        : cadaUna,
    mes: correrMes(primerMes, i),
    estado: PENDIENTE,
  }));
};

const enOrden = (lista) =>
  [...lista].sort((a, b) => a.mes.localeCompare(b.mes) || a.numero - b.numero);

export const primerPendiente = (cuotas) =>
  enOrden(cuotas.filter((c) => !estaDescontada(c)))[0];

// Cuotas de una compra nueva o editada. Si no cambió nada quedan como estaban.
// Si cambió, las descontadas se conservan y se reparte lo que falta.
export const armarCuotas = (actuales, { monto, cantidad, primerMes }) => {
  const total = parseFloat(monto);
  if (
    actuales.length === cantidad &&
    sumarCuotas(actuales) === total &&
    primerPendiente(actuales)?.mes === primerMes
  ) {
    return actuales;
  }
  const hechas = actuales.filter(estaDescontada);
  const falta = redondear(total - sumarCuotas(hechas));
  const totalCuotas =
    falta > 0 ? Math.max(cantidad, hechas.length + 1) : hechas.length;
  const usados = new Set(hechas.map((c) => c.numero));
  const libres = Array.from({ length: totalCuotas }, (_, i) => i + 1).filter(
    (numero) => !usados.has(numero),
  );
  return [
    ...hechas.map((c) => ({ ...c, totalCuotas })),
    ...(falta > 0 ? repartir(falta, libres, totalCuotas, primerMes) : []),
  ].sort((a, b) => a.numero - b.numero);
};

export const cuotasDe = (gasto) =>
  !esDescuento(gasto)
    ? []
    : gasto.Descuentos?.length
      ? gasto.Descuentos
      : armarCuotas([], {
          monto: gasto.Monto,
          cantidad: 1,
          primerMes: mesSiguiente(gasto.Fecha),
        });

// Un crédito que está en el resumen de `mes` y no estaba cargado. Las cuotas
// anteriores se dan por descontadas y la compra queda en el mes en que empezó.
export const creditoDelResumen = (montoCuota, numero, totalCuotas, mes) => {
  const cuotas = Array.from({ length: totalCuotas }, (_, i) => ({
    numero: i + 1,
    totalCuotas,
    monto: parseFloat(montoCuota),
    mes: correrMes(mes, i + 1 - numero),
    estado: i < numero ? DESCONTADA : PENDIENTE,
  }));
  return {
    cuotas,
    monto: sumarCuotas(cuotas),
    fecha: `${correrMes(mes, -numero)}-01`,
  };
};

// Cambios al controlar una cuota contra el resumen de `mes`.
export const tildar = (cuota, mes) => ({ ...cuota, mes, estado: DESCONTADA });
export const destildar = (cuota) => ({ ...cuota, estado: PENDIENTE });
export const pasarAlSiguiente = (cuota, mes) => ({
  ...cuota,
  estado: PENDIENTE,
  mes: correrMes(mes, 1),
  noVino: [...new Set([...(cuota.noVino || []), mes])],
});
export const siVino = (cuota, mes) => ({
  ...tildar(cuota, mes),
  noVino: (cuota.noVino || []).filter((m) => m !== mes),
});
export const conMonto = (cuota, monto) => {
  const { previsto = cuota.monto, ...resto } = cuota;
  const nuevo = parseFloat(monto);
  return {
    ...resto,
    monto: nuevo,
    ...(parseFloat(previsto) !== nuevo && { previsto }),
  };
};

// En una cuenta familiar puede haber más de un sueldo. El nombre se escribe a
// mano, así que "juan " y "Juan" son la misma persona.
export const clavePersona = (nombre) =>
  String(nombre || "")
    .trim()
    .toLowerCase();
const personaDe = (gasto) => clavePersona(gasto["Pagado por"]);

// [clave, nombre] de cada persona con descuentos.
export const personasConDescuentos = (gastos) => [
  ...new Map(
    gastos
      .filter(esDescuento)
      .map((g) => [personaDe(g), String(g["Pagado por"] || "").trim()]),
  ),
];
export const elegirPersona = (gastos, ...preferidas) => {
  const personas = personasConDescuentos(gastos).map(([clave]) => clave);
  const buscadas = preferidas.map(clavePersona);
  return (
    buscadas.find((clave) => personas.includes(clave)) ??
    personas[0] ??
    buscadas.at(-1)
  );
};

// Lo que hay que buscar en el resumen de un mes. Lo que quedó sin controlar de
// meses anteriores se ve en el mes en curso.
export const filasDelMes = (gastos, persona, mes, hoy = hoyTexto()) => {
  const enCurso = mes === hoy.slice(0, 7);
  return gastos
    .filter((g) => esDescuento(g) && personaDe(g) === persona)
    .flatMap((gasto) =>
      cuotasDe(gasto).flatMap((cuota) => {
        const estado = estaDescontada(cuota)
          ? cuota.mes === mes && "descontada"
          : (cuota.mes === mes || (enCurso && cuota.mes < mes)) && "pendiente";
        const queda = estado || (cuota.noVino?.includes(mes) && "no-vino");
        return queda ? [{ gasto, cuota, estado: queda }] : [];
      }),
    )
    .sort((a, b) =>
      String(a.gasto.Detalle).localeCompare(String(b.gasto.Detalle), "es"),
    );
};

// El próximo sueldo con algo por descontar, o null.
export const proximoMes = (gastos, persona, hoy = hoyTexto()) => {
  const meses = gastos
    .filter((g) => esDescuento(g) && personaDe(g) === persona)
    .flatMap(cuotasDe)
    .filter((c) => !estaDescontada(c))
    .map((c) => c.mes)
    .sort();
  const actual = hoy.slice(0, 7);
  return meses.length === 0 ? null : meses[0] < actual ? actual : meses[0];
};

export const idDeControl = (mes, persona) => `descuentos-${mes}-${persona}`;

// `total` es el del resumen, o vacío si no se cargó.
export const resultadoDelControl = (filas, total) => {
  const montoDe = (estado) =>
    sumarCuotas(filas.filter((f) => f.estado === estado).map((f) => f.cuota));
  const tildado = montoDe("descontada");
  const porRevisar = filas.filter((f) => f.estado === "pendiente").length;
  const conTotal = parseFloat(total) > 0;
  const diferencia = conTotal ? redondear(parseFloat(total) - tildado) : null;
  return {
    tildado,
    porRevisar,
    esperado: redondear(tildado + montoDe("pendiente")),
    diferencia,
    coincide: diferencia === 0 && porRevisar === 0,
  };
};
