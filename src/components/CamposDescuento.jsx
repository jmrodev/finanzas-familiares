import { hoyTexto } from "../utils/fecha";
import { formatearMonto, partesDeFecha } from "../utils/formato";
import { correrMes } from "../utils/mes";
import { Campo } from "./comunes";

const nombreDeMes = (mes) => partesDeFecha(`${mes}-01`)?.titulo;

// Cuotas y primer sueldo de una compra que se descuenta del sueldo.
// `descontadas` son las que ya se descontaron, al editar.
const CamposDescuento = ({
  monto,
  cuotas,
  primerMes,
  descontadas,
  onCambio,
}) => {
  const actual = hoyTexto().slice(0, 7);
  const meses = [
    ...new Set([primerMes, ...[0, 1, 2, 3].map((n) => correrMes(actual, n))]),
  ].sort();
  const cantidad = parseInt(cuotas, 10);
  return (
    <>
      <div className="dos-columnas">
        <Campo etiqueta="Cuotas">
          <input
            type="number"
            inputMode="numeric"
            min="1"
            max="60"
            name="cuotas"
            value={cuotas}
            onChange={(e) => onCambio({ cuotas: e.target.value })}
          />
        </Campo>
        <Campo
          etiqueta={descontadas > 0 ? "Próximo descuento" : "Primer descuento"}
        >
          <select
            name="primerMes"
            value={primerMes}
            onChange={(e) => onCambio({ primerMes: e.target.value })}
          >
            {meses.map((mes) => (
              <option value={mes} key={mes}>
                {nombreDeMes(mes)}
              </option>
            ))}
          </select>
        </Campo>
      </div>
      <p className="nota">
        {descontadas > 0
          ? `Ya te descontaron ${descontadas}. Si cambiás algo, se reparte lo que falta.`
          : cantidad > 1 && parseFloat(monto) > 0
            ? `${cantidad} cuotas de ${formatearMonto(parseFloat(monto) / cantidad)}. El monto de arriba es el total de la compra.`
            : "Es el mes en que cobrás el sueldo con el descuento."}
      </p>
    </>
  );
};

export default CamposDescuento;
