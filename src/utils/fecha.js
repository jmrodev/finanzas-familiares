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
