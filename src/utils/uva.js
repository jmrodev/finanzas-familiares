// El valor de una fecha, o el último anterior. La lista llega hasta unos días
// después de hoy, porque el Banco Central la publica por adelantado. Si le
// falta más de una semana, ese valor no sirve para esa fecha.
export const valorEnFecha = (valores, fecha) => {
  let mejor = null;
  for (const v of valores) {
    if (v.fecha <= fecha && (!mejor || v.fecha > mejor.fecha)) mejor = v;
  }
  const dias = mejor
    ? (Date.parse(fecha) - Date.parse(mejor.fecha)) / 86400000
    : Infinity;
  return dias <= 7 && mejor.valor > 0 ? mejor.valor : null;
};
