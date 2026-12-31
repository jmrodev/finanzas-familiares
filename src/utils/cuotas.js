const aTexto = (fecha) =>
  `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, "0")}-${String(fecha.getDate()).padStart(2, "0")}`;

const redondear = (monto) => Math.round(monto * 100) / 100;

// Suma meses sin pasarse al siguiente: 31/01 + 1 mes es 28/02 (o 29/02).
export const sumarMeses = (fechaTexto, meses) => {
  const [anio, mes, dia] = fechaTexto.split("-").map(Number);
  const ultimoDia = new Date(anio, mes + meses, 0).getDate();
  return aTexto(new Date(anio, mes - 1 + meses, Math.min(dia, ultimoDia)));
};

const sumarDias = (fechaTexto, dias) => {
  const [anio, mes, dia] = fechaTexto.split("-").map(Number);
  return aTexto(new Date(anio, mes - 1, dia + dias));
};

// Vencimiento por defecto para un préstamo nuevo: hoy más un mes.
export const vencimientoEnUnMes = () => sumarMeses(aTexto(new Date()), 1);

export const generarCuotas = (
  monto,
  cantidad,
  primerVencimiento,
  frecuencia,
) => {
  const total = Math.max(1, parseInt(cantidad, 10) || 1);
  const montoCuota = redondear(parseFloat(monto) / total);
  const inicio = primerVencimiento || aTexto(new Date());
  return Array.from({ length: total }, (_, i) => ({
    numero: i + 1,
    totalCuotas: total,
    monto: montoCuota,
    fechaVencimiento:
      frecuencia === "Quincenal"
        ? sumarDias(inicio, i * 15)
        : frecuencia === "Semanal"
          ? sumarDias(inicio, i * 7)
          : sumarMeses(inicio, i),
    fechaPago: null,
    estado: "Pendiente",
  }));
};

// Cuotas de un préstamo editado. `original` y `form` tienen monto,
// cantidadCuotas, frecuencia y fechaPrimerVencimiento.
// Si nada de eso cambió, las cuotas quedan como estaban. Si cambió, las pagadas
// se conservan y lo que falta se reparte entre las demás.
export const cuotasAlEditar = (cuotasActuales, original, form) => {
  const igual =
    parseFloat(original.monto) === parseFloat(form.monto) &&
    ["cantidadCuotas", "frecuencia", "fechaPrimerVencimiento"].every(
      (campo) => String(original[campo]) === String(form[campo]),
    );
  if (igual) {
    return { cuotas: cuotasActuales, cambio: false };
  }
  const pagadas = cuotasActuales.filter((c) => c.estado === "Pagada");
  const totalPagado = pagadas.reduce(
    (total, c) => total + (parseFloat(c.monto) || 0),
    0,
  );
  const falta = redondear(Math.max(0, parseFloat(form.monto) - totalPagado));
  const ultimaPagada = Math.max(0, ...pagadas.map((c) => Number(c.numero)));
  const pedidas = Math.max(1, parseInt(form.cantidadCuotas, 10) || 1);
  let total = Math.max(pedidas, ultimaPagada);
  if (falta > 0 && total <= pagadas.length) {
    total = pagadas.length + 1;
  }
  const pendientes = total - pagadas.length;
  const cuotas = generarCuotas(
    form.monto,
    total,
    form.fechaPrimerVencimiento,
    form.frecuencia,
  ).map((cuota) => {
    const pagada = pagadas.find((c) => Number(c.numero) === cuota.numero);
    return pagada
      ? { ...pagada, totalCuotas: total }
      : { ...cuota, monto: redondear(falta / pendientes) };
  });
  // Sin saldo por cobrar no quedan cuotas pendientes en cero.
  return {
    cuotas:
      falta > 0 || pagadas.length === 0
        ? cuotas
        : cuotas
            .filter((c) => c.estado === "Pagada")
            .map((c) => ({ ...c, totalCuotas: pagadas.length })),
    cambio: true,
    saldo: falta,
    estado:
      falta <= 0 ? "Cancelado" : pagadas.length > 0 ? "Parcial" : "Pendiente",
  };
};
