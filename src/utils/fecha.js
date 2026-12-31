// Fecha de hoy según el celular. toISOString() no sirve: usa la hora de
// Greenwich, y en Argentina desde las 21 ya devuelve el día siguiente.
export const hoyTexto = (hoy = new Date()) =>
  `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, "0")}-${String(hoy.getDate()).padStart(2, "0")}`;

export const formatearFecha = (fecha) => {
  if (!fecha || typeof fecha != "string") {
    return "-";
  }
  const partes = fecha.split("T")[0].split("-");
  if (partes.length === 3) {
    const [anio, mes, dia] = partes;
    return `${dia.padStart(2, "0")}/${mes.padStart(2, "0")}/${anio}`;
  }
  return fecha;
};
