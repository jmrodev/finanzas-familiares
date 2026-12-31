import { useState } from "react";
import { guardarTope } from "../services/planes";
import { topesDe } from "../utils/topes";
import { Campo, Hoja } from "./comunes";
import CampoMonto from "./CampoMonto";
import { CATEGORIAS } from "./categoriasGasto";

const Topes = ({ config, onClose, onGuardado }) => {
  const actuales = topesDe(config);
  const [montos, setMontos] = useState(() =>
    Object.fromEntries(
      CATEGORIAS.map(([valor]) => [valor, String(actuales.get(valor) || "")]),
    ),
  );
  const [guardando, setGuardando] = useState(false);
  const guardar = async (e) => {
    e.preventDefault();
    setGuardando(true);
    for (const [categoria, monto] of Object.entries(montos)) {
      if ((parseFloat(monto) || 0) !== (actuales.get(categoria) || 0)) {
        await guardarTope(categoria, monto);
      }
    }
    onGuardado();
  };
  return (
    <Hoja
      titulo="Topes por mes"
      subtitulo="Te aviso cuando llegues al 80% y cuando te pases. Dejá vacío lo que no quieras limitar."
      onClose={onClose}
    >
      <form className="formulario" onSubmit={guardar} noValidate>
        <div className="dos-columnas">
          {CATEGORIAS.map(([valor, texto]) => (
            <Campo etiqueta={`${texto} ($)`} key={valor}>
              <CampoMonto
                placeholder="Sin tope"
                valor={montos[valor]}
                onChange={(monto) => setMontos({ ...montos, [valor]: monto })}
              />
            </Campo>
          ))}
        </div>
        <button
          type="submit"
          className="btn btn-principal btn-grande"
          disabled={guardando}
        >
          Guardar topes
        </button>
      </form>
    </Hoja>
  );
};

export default Topes;
