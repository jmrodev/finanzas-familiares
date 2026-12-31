import { formatearNumero } from "./formato.js";

const conPuntos = (entero) => entero.replace(/\B(?=(\d{3})+$)/g, ".");

// Un número pegado o escrito de una vez, con el formato de acá o el inglés.
const interpretar = (texto) => {
  const limpio = texto.replace(/[^\d.,]/g, "");
  const separadores = limpio.match(/[.,]/g) || [];
  const ultimo = Math.max(limpio.lastIndexOf("."), limpio.lastIndexOf(","));
  const soloMiles =
    new Set(separadores).size === 1 && /^\d{1,3}([.,]\d{3})+$/.test(limpio);
  if (separadores.length === 0 || soloMiles) {
    return limpio.replace(/[.,]/g, "");
  }
  return `${limpio.slice(0, ultimo).replace(/[.,]/g, "")},${limpio.slice(ultimo + 1)}`;
};

// Lo que tiene que mostrar el campo después de una tecla: "1234,5" -> "1.234,5".
// Muchos teclados solo traen el punto, así que un punto escrito vale como coma.
// Si después siguen tres cifras era de miles ("1.500"), y se corrige.
// `punto` dice si la coma que se ve salió de un punto.
export const escribirMonto = (anterior, nuevo, cursor, punto = false) => {
  const agregado = nuevo.length - anterior.length;
  let texto;
  let dePunto = punto;
  if (agregado > 1) {
    texto = interpretar(nuevo);
    dePunto = false;
  } else if (agregado === 1 && nuevo[cursor - 1] === ".") {
    const antes = nuevo.slice(0, cursor - 1).replace(/\./g, "");
    const despues = nuevo.slice(cursor).replace(/\./g, "");
    if ((antes + despues).includes(",")) {
      texto = antes + despues;
    } else {
      texto = `${antes},${despues}`;
      dePunto = true;
    }
  } else {
    texto = nuevo.replace(/[^\d,]/g, "");
  }
  let [entero, ...resto] = texto.split(",");
  let decimales = resto.join("");
  if (resto.length === 0) {
    dePunto = false;
  } else if (dePunto && decimales.length > 2) {
    entero += decimales;
    decimales = "";
    resto = [];
    dePunto = false;
  }
  entero = entero.replace(/^0+(?=\d)/, "") || (resto.length > 0 ? "0" : "");
  const mostrado =
    conPuntos(entero) + (resto.length > 0 ? `,${decimales.slice(0, 2)}` : "");
  return { texto: mostrado, punto: dePunto };
};

// "1.234,5" -> "1234.5", como se guarda.
export const valorDeMonto = (texto) =>
  texto.replace(/\./g, "").replace(",", ".").replace(/\.$/, "");

// Lo guardado, para mostrarlo en el campo.
export const textoDeMonto = (valor) =>
  valor === "" || valor == null || Number.isNaN(parseFloat(valor))
    ? ""
    : formatearNumero(valor);
