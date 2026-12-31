import { useEffect, useState } from "react";
import { getDolar } from "../services/cotizaciones";
import { formatearMonto } from "../utils/formato";
import {
  formatearDe,
  formatearEn,
  monedaDe,
  montoHoy,
  textoAjuste,
} from "../utils/moneda";
import { esPrestamoDado, personaDe, saldoDe } from "../utils/prestamo";
import { Campo, Hoja, Opciones } from "./comunes";

// Pregunta cómo se pagó. Con `cuota` es esa cuota de un préstamo en dólares o
// ajustado; sin cuota, todo lo que falta.
const CobroPrestamo = ({ prestamo, cuota, uvaHoy, onConfirmar, onClose }) => {
  const moneda = monedaDe(prestamo);
  const cobro = esPrestamoDado(prestamo);
  const original = cuota ? parseFloat(cuota.monto) || 0 : saldoDe(prestamo);
  const [medio, setMedio] = useState(moneda === "USD" ? "Dólares" : "Efectivo");
  // null: todavía no lo tocó, así sigue el valor de hoy si llega después.
  const [montoEscrito, setMontoEscrito] = useState(null);
  const [cotizacion, setCotizacion] = useState("");
  const monto = montoEscrito ?? montoHoy(prestamo, original, uvaHoy);
  useEffect(() => {
    if (moneda === "USD") {
      getDolar().then((dolar) => dolar && setCotizacion((c) => c || dolar));
    }
  }, [moneda]);
  const enDolares = medio === "Dólares";
  const pesos = Math.round(original * cotizacion * 100) / 100;
  const confirmar = () => {
    if (moneda === "ARS") {
      return onConfirmar(medio, {});
    }
    if (moneda === "UVA") {
      return parseFloat(monto) > 0
        ? onConfirmar(medio, { montoPagado: parseFloat(monto) })
        : alert("Ingresá un monto válido");
    }
    if (enDolares) {
      return onConfirmar(medio, { montoPagado: 0 });
    }
    return pesos > 0
      ? onConfirmar(medio, {
          montoPagado: pesos,
          cotizacion: parseFloat(cotizacion),
        })
      : alert("Falta la cotización del dólar");
  };
  const persona = personaDe(prestamo);
  return (
    <Hoja
      titulo={
        cuota
          ? `${cobro ? "Cobrar" : "Pagar"} la cuota ${cuota.numero}`
          : cobro
            ? `¿${persona} te pagó lo que faltaba?`
            : `¿Le pagaste a ${persona} lo que faltaba?`
      }
      subtitulo={cuota && `${cobro ? "De" : "A"} ${persona}`}
      onClose={onClose}
    >
      <div className="formulario">
        <div className="repaso">
          <small>{cuota ? "Hoy es" : "Falta"}</small>
          <div>
            <strong>{formatearDe(prestamo, original, uvaHoy)}</strong>
          </div>
          {moneda === "UVA" && (
            <p className="nota">{textoAjuste(prestamo, uvaHoy)}</p>
          )}
        </div>
        {moneda === "UVA" && (
          <>
            <Campo
              etiqueta={cobro ? "¿Cuánto te pagó? ($)" : "¿Cuánto pagaste? ($)"}
            >
              <input
                type="number"
                inputMode="decimal"
                step="any"
                name="montoPagado"
                className="campo-monto"
                value={monto}
                onChange={(e) => setMontoEscrito(e.target.value)}
              />
            </Campo>
            {parseFloat(monto) !== original && (
              <button className="btn" onClick={() => setMontoEscrito(original)}>
                Sin ajuste: {formatearMonto(original)}
              </button>
            )}
          </>
        )}
        <Opciones
          etiqueta="¿Cómo se pagó?"
          valor={medio}
          onChange={setMedio}
          opciones={[
            ...(moneda === "USD" ? [["Dólares", "En dólares"]] : []),
            ["Efectivo", moneda === "USD" ? "Pesos en efectivo" : "Efectivo"],
            [
              "Transferencia",
              moneda === "USD" ? "Transferencia en pesos" : "Transferencia",
            ],
          ]}
        />
        {moneda === "USD" &&
          (enDolares ? (
            <p className="nota">
              No cambia tu dinero disponible, que está en pesos.
            </p>
          ) : (
            <Campo
              etiqueta="Cotización del dólar ($)"
              ayuda={
                pesos > 0
                  ? `${formatearEn("USD", original)} son ${formatearMonto(pesos)}. Propone el blue, venta.`
                  : "Escribí a cuánto lo toman."
              }
            >
              <input
                type="number"
                inputMode="decimal"
                step="any"
                name="cotizacion"
                value={cotizacion}
                onChange={(e) => setCotizacion(e.target.value)}
              />
            </Campo>
          ))}
        <button className="btn btn-principal btn-grande" onClick={confirmar}>
          {cobro ? "Sí, anotar el cobro" : "Sí, anotar el pago"}
        </button>
        {!cuota && (
          <button className="btn" onClick={() => onConfirmar("", {})}>
            No, cerrarlo sin anotar dinero
          </button>
        )}
      </div>
    </Hoja>
  );
};

export default CobroPrestamo;
