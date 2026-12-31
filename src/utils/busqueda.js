const normalizar = (texto) =>
  String(texto ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

// Cada palabra buscada tiene que estar en alguno de los campos. Los montos se
// encuentran con o sin puntos de miles.
export const coincide = (busqueda, campos) => {
  const texto = campos.map(normalizar).join(" ");
  return normalizar(busqueda)
    .split(/\s+/)
    .filter(Boolean)
    .every(
      (palabra) =>
        texto.includes(palabra) ||
        (/^\$?[\d.,]+$/.test(palabra) &&
          texto.includes(palabra.replace(/[$.]/g, "").replace(",", "."))),
    );
};
