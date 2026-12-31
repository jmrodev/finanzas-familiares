import { useLayoutEffect, useRef, useState } from "react";
import {
  escribirMonto,
  textoDeMonto,
  valorDeMonto,
} from "../utils/entradaMonto";

// Campo para escribir un monto con puntos de miles y coma. `valor` y lo que
// recibe `onChange` son números como se guardan: "1234.5".
const CampoMonto = ({ valor, onChange, ...resto }) => {
  const [escrito, setEscrito] = useState({ texto: textoDeMonto(valor) });
  const input = useRef(null);
  // Cifras a la derecha del cursor: los puntos se corren, pero eso no cambia.
  const cursor = useRef(null);
  // Si el valor cambió desde afuera, manda ese.
  const vigente =
    (parseFloat(valorDeMonto(escrito.texto)) || 0) === (parseFloat(valor) || 0);
  const texto = vigente ? escrito.texto : textoDeMonto(valor);
  useLayoutEffect(() => {
    if (cursor.current === null) {
      return;
    }
    let posicion = texto.length;
    for (let faltan = cursor.current; faltan > 0 && posicion > 0;) {
      posicion--;
      if (texto[posicion] !== ".") {
        faltan--;
      }
    }
    // Detrás de un punto, borrar no haría nada: va delante.
    if (texto[posicion - 1] === ".") {
      posicion--;
    }
    cursor.current = null;
    input.current.setSelectionRange(posicion, posicion);
  });
  const cambiar = ({ target }) => {
    const lugar = target.selectionStart ?? target.value.length;
    const nuevo = escribirMonto(texto, target.value, lugar, escrito.punto);
    cursor.current = target.value.slice(lugar).replace(/\./g, "").length;
    setEscrito(nuevo);
    onChange(valorDeMonto(nuevo.texto));
  };
  return (
    <input
      type="text"
      inputMode="decimal"
      autoComplete="off"
      {...resto}
      ref={input}
      value={texto}
      onChange={cambiar}
    />
  );
};

export default CampoMonto;
