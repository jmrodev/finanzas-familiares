import {
  cuotasGuardadas,
  esPrestamoDado,
  ingresosReales,
  personaDe,
  saldoDe,
} from "./prestamo.js";
import { monedaDe } from "./moneda.js";

const titulo = (texto) => ({ value: texto, fontWeight: "bold" });
const texto = (valor) =>
  valor === undefined || valor === null || valor === ""
    ? null
    : { value: String(valor), type: String };
const monto = (valor) => {
  const numero = parseFloat(valor);
  return Number.isNaN(numero)
    ? null
    : { value: numero, type: Number, format: "#,##0.00" };
};
const fecha = (valor) => {
  const [, anio, mes, dia] =
    /^(\d{4})-(\d{2})-(\d{2})/.exec(String(valor || "")) || [];
  return anio
    ? {
        value: new Date(Date.UTC(anio, mes - 1, dia)),
        type: Date,
        format: "dd/mm/yyyy",
      }
    : texto(valor);
};

// Los dólares y lo ajustado por inflación no se suman con los pesos.
const NOMBRES_MONEDA = {
  ARS: "Pesos",
  USD: "Dólares",
  UVA: "Pesos, falta sumar inflación",
};
const nombreMoneda = (prestamo) => NOMBRES_MONEDA[monedaDe(prestamo)];

const hoja = (nombre, columnas, filas) => ({
  sheet: nombre,
  stickyRowsCount: 1,
  columns: columnas.map(([, width]) => ({ width })),
  data: [columnas.map(([nombreColumna]) => titulo(nombreColumna)), ...filas],
});

const resumen = (prestamos, gastos, ingresos) => {
  const filas = [];
  const monedas = [...new Set(["Pesos", ...prestamos.map(nombreMoneda)])];
  for (const moneda of monedas) {
    const saldo = (dado) =>
      prestamos
        .filter((p) => nombreMoneda(p) === moneda && esPrestamoDado(p) === dado)
        .reduce((total, p) => total + Math.max(0, saldoDe(p)), 0);
    filas.push([texto("Me deben"), texto(moneda), monto(saldo(true))]);
    filas.push([texto("Yo debo"), texto(moneda), monto(saldo(false))]);
  }
  const meses = {};
  const sumar = (lista, campo) =>
    lista.forEach((r) => {
      const mes = String(r.Fecha || "").slice(0, 7) || "Sin fecha";
      meses[mes] ??= { ingresos: 0, gastos: 0 };
      meses[mes][campo] += parseFloat(r.Monto) || 0;
    });
  sumar(ingresos, "ingresos");
  sumar(gastos, "gastos");
  return {
    sheet: "Resumen",
    columns: [{ width: 16 }, { width: 28 }, { width: 18 }, { width: 18 }],
    data: [
      [titulo("Préstamos"), titulo("Moneda"), titulo("Saldo")],
      ...filas,
      [],
      [
        titulo("Mes"),
        titulo("Ingresos"),
        titulo("Gastos"),
        titulo("Diferencia"),
      ],
      ...Object.keys(meses)
        .sort()
        .reverse()
        .map((mes) => [
          texto(mes),
          monto(meses[mes].ingresos),
          monto(meses[mes].gastos),
          monto(meses[mes].ingresos - meses[mes].gastos),
        ]),
    ],
  };
};

export const hojasDeExcel = ({ prestamos, gastos, ingresos }) =>
  armarHojas(prestamos, gastos, ingresosReales(ingresos, prestamos));

const armarHojas = (prestamos, gastos, ingresos) => [
  resumen(prestamos, gastos, ingresos),
  hoja(
    "Préstamos",
    [
      ["Fecha", 12],
      ["Persona", 22],
      ["Tipo", 14],
      ["Moneda", 24],
      ["Monto total", 16],
      ["Saldo pendiente", 16],
      ["Estado", 12],
      ["Teléfono", 18],
      ["Observaciones", 36],
      ["ID", 24],
    ],
    prestamos.map((p) => [
      fecha(p.Fecha),
      texto(personaDe(p)),
      texto(esPrestamoDado(p) ? "Presté" : "Me prestaron"),
      texto(nombreMoneda(p)),
      monto(p["Monto Total"] || p.Monto),
      monto(saldoDe(p)),
      texto(p.Estado),
      texto(p.Teléfono || p.Telefono),
      texto(p.Observaciones),
      texto(p.ID),
    ]),
  ),
  hoja(
    "Cuotas",
    [
      ["Persona", 22],
      ["Cuota", 10],
      ["Vence", 12],
      ["Moneda", 24],
      ["Monto", 16],
      ["Estado", 12],
      ["Pagada el", 12],
      ["Préstamo", 24],
    ],
    prestamos.flatMap((p) =>
      cuotasGuardadas(p).map((c) => [
        texto(personaDe(p)),
        texto(`${c.numero} de ${c.totalCuotas || cuotasGuardadas(p).length}`),
        fecha(c.fechaVencimiento),
        texto(nombreMoneda(p)),
        monto(c.monto),
        texto(c.estado),
        fecha(c.fechaPago),
        texto(p.ID),
      ]),
    ),
  ),
  ...[
    ["Gastos", gastos, "Pagado por"],
    ["Ingresos", ingresos, "Recibido por"],
  ].map(([nombre, lista, quien]) =>
    hoja(
      nombre,
      [
        ["Fecha", 12],
        ["Categoría", 26],
        ["Detalle", 40],
        ["Monto", 16],
        [quien, 18],
        ["Medio de pago", 22],
      ],
      lista.map((r) => [
        fecha(r.Fecha),
        texto(r.Categoría || r.Categoria || r.categoria),
        texto(r.Detalle || r.detalle),
        monto(r.Monto || r.monto),
        texto(r[quien] || r.PagadoPor || r.RecibidoPor),
        texto(r["Medio de Pago"] || r.MedioPago || r.MedioCobro),
      ]),
    ),
  ),
];
