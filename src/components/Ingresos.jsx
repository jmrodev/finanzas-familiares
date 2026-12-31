import { useEffect, useState } from "react";
import {
  Banknote,
  Briefcase,
  Fingerprint,
  HandCoins,
  Landmark,
  Plus,
  Tag,
  Wallet,
  Wrench,
} from "lucide-react";
import {
  leerRegistros,
  agregarRegistro,
  actualizarIngreso,
  eliminarIngreso,
} from "../services/datos";
import { confirmarConHuella } from "../services/biometria";
import { Campo, Hoja, Vacio } from "./comunes";
import ListaMovimientos from "./ListaMovimientos";

const CATEGORIAS = [
  ["Sueldo / Salario", "Sueldo"],
  ["Trabajo Temporal / Changas", "Changa o trabajo extra"],
  ["Venta / Comercio", "Venta o negocio"],
  ["Jubilación / Pensión", "Jubilación o pensión"],
  ["Devolución de Préstamo", "Devolución de préstamo"],
  ["Otro Ingreso", "Otro"],
];

const MEDIOS = [
  ["Transferencia / Cuenta", "Transferencia / Mercado Pago"],
  ["Efectivo", "Efectivo"],
  ["Cheque", "Cheque"],
];

const ICONOS = [
  ["Sueldo", Briefcase],
  ["Trabajo", Wrench],
  ["Venta", Tag],
  ["Jubilación", Landmark],
  ["Préstamo", HandCoins],
];

const Ingresos = ({ onDataChanged }) => {
  const [ingresos, setIngresos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [mostrarFormulario, setMostrarFormulario] = useState(false);
  const [ingresoEditando, setIngresoEditando] = useState(null);
  const [form, setForm] = useState({
    fecha: new Date().toISOString().split("T")[0],
    categoria: "Sueldo / Salario",
    detalle: "",
    monto: "",
    recibidoPor: "Titular",
    medioCobro: "Transferencia / Cuenta",
  });
  const cargarIngresos = async () => {
    try {
      setCargando(true);
      const datos = await leerRegistros("Ingresos");
      setIngresos(datos);
    } catch (ae) {
      console.error(ae);
    } finally {
      setCargando(false);
    }
  };
  useEffect(() => {
    cargarIngresos();
  }, []);
  const abrirNuevo = () => {
    setIngresoEditando(null);
    setForm({
      fecha: new Date().toISOString().split("T")[0],
      categoria: "Sueldo / Salario",
      detalle: "",
      monto: "",
      recibidoPor: "Titular",
      medioCobro: "Transferencia / Cuenta",
    });
    setMostrarFormulario(true);
  };
  const abrirEditar = async (ingreso, indice) => {
    if (
      await confirmarConHuella(
        `editar el ingreso de ${ingreso.Categoría || ingreso.categoria || "Ingreso"}`,
      )
    ) {
      setIngresoEditando({
        ...ingreso,
        _index: indice,
      });
      setForm({
        fecha:
          ingreso.Fecha ||
          ingreso.fecha ||
          new Date().toISOString().split("T")[0],
        categoria: ingreso.Categoría || ingreso.categoria || "Sueldo / Salario",
        detalle: ingreso.Detalle || ingreso.detalle || "",
        monto: ingreso.Monto || ingreso.monto || "",
        recibidoPor:
          ingreso["Recibido por"] ||
          ingreso.RecibidoPor ||
          ingreso.recibidoPor ||
          "Titular",
        medioCobro:
          ingreso["Medio de Pago"] ||
          ingreso.MedioCobro ||
          ingreso.medioCobro ||
          "Transferencia / Cuenta",
      });
      setMostrarFormulario(true);
    }
  };
  const eliminar = async (ingreso, indice) => {
    if (
      await confirmarConHuella(
        `ELIMINAR el ingreso de ${ingreso.Categoría || ingreso.categoria || "Ingreso"}`,
      )
    ) {
      await eliminarIngreso(ingreso.ID || indice);
      await cargarIngresos();
      if (onDataChanged) {
        onDataChanged();
      }
    }
  };
  const handleChange = (e) =>
    setForm({
      ...form,
      [e.target.name]: e.target.value,
    });
  const guardar = async (e) => {
    e.preventDefault();
    if (!form.monto || !form.detalle) {
      return alert("Completar concepto y monto");
    }
    if (
      await confirmarConHuella(
        ingresoEditando
          ? "guardar los cambios en el ingreso"
          : "crear este nuevo ingreso",
      )
    ) {
      setGuardando(true);
      try {
        if (ingresoEditando) {
          await actualizarIngreso(
            ingresoEditando.ID || ingresoEditando._index,
            {
              Fecha: form.fecha,
              Categoría: form.categoria,
              Detalle: form.detalle,
              Monto: form.monto,
              "Recibido por": form.recibidoPor || "Titular",
              "Medio de Pago": form.medioCobro || "Transferencia",
            },
          );
        } else {
          await agregarRegistro("Ingresos", [
            form.fecha,
            form.categoria,
            form.detalle,
            form.monto,
            form.recibidoPor || "Titular",
            form.medioCobro || "Transferencia",
          ]);
        }
        setMostrarFormulario(false);
        await cargarIngresos();
        if (onDataChanged) {
          onDataChanged();
        }
      } catch (xe) {
        alert("Error: " + xe.message);
      } finally {
        setGuardando(false);
      }
    }
  };
  const movimientos = ingresos.map((ingreso, indice) => {
    const categoria = ingreso.Categoría || ingreso.categoria || "Ingreso";
    return {
      registro: ingreso,
      indice,
      fecha: ingreso.Fecha || ingreso.fecha,
      titulo: ingreso.Detalle || ingreso.detalle || categoria,
      categoria,
      medio:
        ingreso["Medio de Pago"] ||
        ingreso.MedioCobro ||
        ingreso.medioCobro ||
        "Transferencia",
      quien:
        ingreso["Recibido por"] ||
        ingreso.RecibidoPor ||
        ingreso.recibidoPor ||
        "Titular",
      monto: ingreso.Monto || ingreso.monto,
      icono:
        ICONOS.find(([texto]) => categoria.includes(texto))?.[1] || Banknote,
    };
  });
  return (
    <div>
      <div className="titulo-pantalla">
        <h2>Ingresos</h2>
        <button className="btn btn-principal" onClick={abrirNuevo}>
          <Plus size={18} /> Cargar ingreso
        </button>
      </div>

      {mostrarFormulario && (
        <Hoja
          titulo={ingresoEditando ? "Editar ingreso" : "Cargar ingreso"}
          onClose={() => setMostrarFormulario(false)}
        >
          <form className="formulario" onSubmit={guardar}>
            <Campo etiqueta="Monto ($)">
              <input
                type="number"
                inputMode="decimal"
                step="any"
                name="monto"
                className="campo-monto"
                placeholder="0"
                value={form.monto}
                onChange={handleChange}
                required
              />
            </Campo>
            <Campo etiqueta="Detalle">
              <input
                type="text"
                name="detalle"
                placeholder="Ej: Sueldo de agosto"
                value={form.detalle}
                onChange={handleChange}
                required
              />
            </Campo>
            <Campo etiqueta="Categoría">
              <select
                name="categoria"
                value={form.categoria}
                onChange={handleChange}
              >
                {!CATEGORIAS.some(([valor]) => valor === form.categoria) && (
                  <option value={form.categoria}>{form.categoria}</option>
                )}
                {CATEGORIAS.map(([valor, texto]) => (
                  <option value={valor} key={valor}>
                    {texto}
                  </option>
                ))}
              </select>
            </Campo>
            <div className="dos-columnas">
              <Campo etiqueta="Medio de cobro">
                <select
                  name="medioCobro"
                  value={form.medioCobro}
                  onChange={handleChange}
                >
                  {!MEDIOS.some(([valor]) => valor === form.medioCobro) && (
                    <option value={form.medioCobro}>{form.medioCobro}</option>
                  )}
                  {MEDIOS.map(([valor, texto]) => (
                    <option value={valor} key={valor}>
                      {texto}
                    </option>
                  ))}
                </select>
              </Campo>
              <Campo etiqueta="Fecha">
                <input
                  type="date"
                  name="fecha"
                  value={form.fecha}
                  onChange={handleChange}
                />
              </Campo>
            </div>
            <Campo etiqueta="Quién lo recibió (opcional)">
              <input
                type="text"
                name="recibidoPor"
                placeholder="Ej: Juan"
                value={form.recibidoPor}
                onChange={handleChange}
              />
            </Campo>
            <button
              type="submit"
              className="btn btn-principal btn-grande"
              disabled={guardando}
            >
              <Fingerprint size={18} />
              {guardando
                ? "Guardando..."
                : ingresoEditando
                  ? "Guardar cambios"
                  : "Guardar ingreso"}
            </button>
          </form>
        </Hoja>
      )}

      {cargando ? (
        <p className="nota">Cargando ingresos...</p>
      ) : ingresos.length === 0 ? (
        <Vacio icono={Wallet} titulo="Todavía no cargaste ingresos">
          <p>Anotá tu sueldo o cualquier cobro para saber cuánto tenés.</p>
        </Vacio>
      ) : (
        <ListaMovimientos
          movimientos={movimientos}
          onEditar={abrirEditar}
          onEliminar={eliminar}
        />
      )}
    </div>
  );
};

export default Ingresos;
