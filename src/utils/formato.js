const entero = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 0 });
const conDecimales = new Intl.NumberFormat("es-AR", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

// 1234 -> "1.234" y 1234.5 -> "1.234,50"
export const formatearNumero = (valor) => {
  const numero = Math.round((parseFloat(valor) || 0) * 100) / 100;
  return (Number.isInteger(numero) ? entero : conDecimales).format(numero);
};

export const formatearMonto = (monto) => {
  const numero = parseFloat(monto) || 0;
  return `${numero < 0 ? "-" : ""}$${formatearNumero(Math.abs(numero))}`;
};

const MESES = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre",
];

// "2026-12-31" -> { dia: "31", mes: "dic", titulo: "Diciembre 2026" }
export const partesDeFecha = (fecha) => {
  const partes = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(String(fecha || ""));
  const nombre = partes && MESES[Number(partes[2]) - 1];
  if (!nombre) {
    return null;
  }
  return {
    dia: String(Number(partes[3])),
    mes: nombre.slice(0, 3),
    titulo: `${nombre[0].toUpperCase()}${nombre.slice(1)} ${partes[1]}`,
  };
};
