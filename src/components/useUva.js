import { useEffect, useState } from "react";
import { actualizarUva, getUvaGuardada } from "../services/cotizaciones";
import { monedaDe } from "../utils/moneda";

// La UVA de hoy, solo si algún préstamo se ajusta por inflación.
const useUva = (prestamos) => {
  const [uva, setUva] = useState(getUvaGuardada);
  const haceFalta = (prestamos || []).some((p) => monedaDe(p) === "UVA");
  useEffect(() => {
    if (haceFalta) {
      actualizarUva().then(setUva);
    }
  }, [haceFalta, prestamos]);
  return uva;
};

export default useUva;
