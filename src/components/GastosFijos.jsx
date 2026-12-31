import { useState } from "react";
import { Plus, Repeat, Trash2 } from "lucide-react";
import { confirmarConHuella } from "../services/biometria";
import { eliminarFijo, guardarFijo } from "../services/planes";
import { hoyTexto } from "../utils/fecha";
import { fijosDe, nombreDeFijo } from "../utils/fijos";
import { formatearMonto } from "../utils/formato";
import { Campo, Hoja, Vacio } from "./comunes";
import { CATEGORIAS, MEDIOS, nombreDeCategoria } from "./categoriasGasto";

const NUEVO = {
  Detalle: "",
  Categoría: "Servicios / Facturas A4",
  Monto: "",
  Día: "10",
  "Medio de Pago": "Transferencia",
};

// Lista de gastos que se repiten todos los meses, para sumar, cambiar o quitar.
const GastosFijos = ({ config, quien, onClose, onCambio, onAviso }) => {
  const [form, setForm] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const fijos = fijosDe(config);
  const cambiar = (campo) => (e) =>
    setForm({ ...form, [campo]: e.target.value });
  const guardar = async (e) => {
    e.preventDefault();
    const dia = parseInt(form.Día, 10);
    if (!form.Detalle.trim()) {
      return alert("Poné un nombre, por ejemplo Gas");
    }
    if (!(parseFloat(form.Monto) > 0)) {
      return alert("Ingresá un monto válido");
    }
    if (!(dia >= 1 && dia <= 31)) {
      return alert("El día va del 1 al 31");
    }
    setGuardando(true);
    await guardarFijo({
      "Pagado por": quien,
      Desde: hoyTexto().slice(0, 7),
      ...form,
      Detalle: form.Detalle.trim(),
      Día: String(dia),
    });
    setGuardando(false);
    setForm(null);
    onCambio();
  };
  const eliminar = async () => {
    if (await confirmarConHuella(`eliminar el gasto fijo ${form.Detalle}`)) {
      const deshacer = await eliminarFijo(
        fijos.find((fijo) => fijo.ID === form.ID),
      );
      onAviso("Gasto fijo eliminado", deshacer);
      onCambio();
      onClose();
    }
  };
  if (form) {
    return (
      <Hoja
        titulo={form.ID ? "Editar gasto fijo" : "Nuevo gasto fijo"}
        onClose={() => setForm(null)}
      >
        <form className="formulario" onSubmit={guardar} noValidate>
          <Campo etiqueta="Nombre">
            <input
              type="text"
              name="detalle"
              placeholder="Ej: Gas, Escuela, Alquiler"
              value={form.Detalle}
              onChange={cambiar("Detalle")}
            />
          </Campo>
          <div className="dos-columnas">
            <Campo etiqueta="Monto habitual ($)">
              <input
                type="number"
                inputMode="decimal"
                step="any"
                name="monto"
                value={form.Monto}
                onChange={cambiar("Monto")}
              />
            </Campo>
            <Campo etiqueta="Día que vence">
              <input
                type="number"
                inputMode="numeric"
                min="1"
                max="31"
                name="dia"
                value={form.Día}
                onChange={cambiar("Día")}
              />
            </Campo>
          </div>
          <Campo etiqueta="Categoría">
            <select value={form.Categoría} onChange={cambiar("Categoría")}>
              {CATEGORIAS.map(([valor, texto]) => (
                <option value={valor} key={valor}>
                  {texto}
                </option>
              ))}
            </select>
          </Campo>
          <Campo etiqueta="Medio de pago">
            <select
              value={form["Medio de Pago"]}
              onChange={cambiar("Medio de Pago")}
            >
              {MEDIOS.map(([valor, texto]) => (
                <option value={valor} key={valor}>
                  {texto}
                </option>
              ))}
            </select>
          </Campo>
          <button
            type="submit"
            className="btn btn-principal btn-grande"
            disabled={guardando}
          >
            Guardar gasto fijo
          </button>
          {form.ID && (
            <button
              type="button"
              className="btn btn-peligro"
              onClick={eliminar}
            >
              <Trash2 size={16} /> Eliminar
            </button>
          )}
        </form>
      </Hoja>
    );
  }
  return (
    <Hoja
      titulo="Gastos fijos"
      subtitulo="Cada mes aparecen en Inicio para que los anotes."
      onClose={onClose}
    >
      <div className="formulario">
        {fijos.length === 0 ? (
          <Vacio icono={Repeat} titulo="Todavía no hay gastos fijos">
            <p>Sumá lo que pagás todos los meses, como el gas o la escuela.</p>
          </Vacio>
        ) : (
          <ul className="lista">
            {fijos.map((fijo) => (
              <li key={fijo.ID}>
                <button className="fila" onClick={() => setForm(fijo)}>
                  <span className="fila-texto">
                    <strong>{nombreDeFijo(fijo)}</strong>
                    <small>
                      El {fijo.Día} de cada mes,{" "}
                      {nombreDeCategoria(fijo.Categoría)}
                    </small>
                  </span>
                  <span className="monto">{formatearMonto(fijo.Monto)}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        <button
          className="btn btn-principal btn-grande"
          onClick={() => setForm(NUEVO)}
        >
          <Plus size={18} /> Agregar gasto fijo
        </button>
      </div>
    </Hoja>
  );
};

export default GastosFijos;
