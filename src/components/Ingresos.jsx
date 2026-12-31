import { useEffect, useState } from "react";
import {
  Banknote,
  Briefcase,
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
import { quienSoy } from "../services/nube";
import { confirmarConHuella } from "../services/biometria";
import { hoyTexto } from "../utils/fecha";
import { ingresosReales } from "../utils/prestamo";
import { elegirPersona, esDescuento, filasDelMes } from "../utils/descuentos";
import { Campo, Hoja, Vacio } from "./comunes";
import CampoMonto from "./CampoMonto";
import ListaMovimientos from "./ListaMovimientos";

const SUELDO = "Sueldo / Salario";

const CATEGORIAS = [
  [SUELDO, "Sueldo"],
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

const Ingresos = ({ refreshKey, onDataChanged, onAviso, onVerDescuentos }) => {
  const [gastos, setGastos] = useState([]);
  const [ingresos, setIngresos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [mostrarFormulario, setMostrarFormulario] = useState(false);
  const [ingresoEditando, setIngresoEditando] = useState(null);
  const [form, setForm] = useState({
    fecha: hoyTexto(),
    categoria: "Sueldo / Salario",
    detalle: "",
    monto: "",
    recibidoPor: quienSoy("Titular"),
    medioCobro: "Transferencia / Cuenta",
  });
  const cargarIngresos = async () => {
    try {
      const [datos, prestamos, gastosLeidos] = await Promise.all([
        leerRegistros("Ingresos"),
        leerRegistros("Prestamos"),
        leerRegistros("Gastos"),
      ]);
      setIngresos(ingresosReales(datos, prestamos));
      setGastos(gastosLeidos);
    } catch (ae) {
      console.error(ae);
    } finally {
      setCargando(false);
    }
  };
  useEffect(() => {
    cargarIngresos();
  }, [refreshKey]);
  const abrirNuevo = () => {
    setIngresoEditando(null);
    setForm({
      fecha: hoyTexto(),
      categoria: "Sueldo / Salario",
      detalle: "",
      monto: "",
      recibidoPor: quienSoy("Titular"),
      medioCobro: "Transferencia / Cuenta",
    });
    setMostrarFormulario(true);
  };
  const abrirEditar = (ingreso) => {
    onAviso(null);
    setIngresoEditando({
      ...ingreso,
    });
    setForm({
      fecha: ingreso.Fecha || ingreso.fecha || hoyTexto(),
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
  };
  const eliminar = async (ingreso) => {
    if (
      await confirmarConHuella(
        `eliminar el ingreso de ${ingreso.Categoría || ingreso.categoria || "Ingreso"}`,
      )
    ) {
      await eliminarIngreso(ingreso.ID);
      onAviso("Ingreso eliminado", () =>
        actualizarIngreso(ingreso.ID, { _borrado: false }),
      );
      onDataChanged();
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
    setGuardando(true);
    try {
      if (ingresoEditando) {
        await actualizarIngreso(ingresoEditando.ID, {
          Fecha: form.fecha,
          Categoría: form.categoria,
          Detalle: form.detalle,
          Monto: form.monto,
          "Recibido por": form.recibidoPor || "Titular",
          "Medio de Pago": form.medioCobro || "Transferencia",
        });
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
      onAviso(ingresoEditando ? "Cambios guardados" : "Ingreso guardado");
      onDataChanged();
      if (!ingresoEditando && form.categoria === SUELDO) {
        const mes = form.fecha.slice(0, 7);
        const persona = elegirPersona(
          gastos,
          form.recibidoPor,
          quienSoy("Juan"),
        );
        if (
          filasDelMes(gastos, persona, mes).some(
            (fila) => fila.estado === "pendiente",
          )
        ) {
          onVerDescuentos({ mes, persona });
        }
      }
    } catch (xe) {
      alert("Error: " + xe.message);
    } finally {
      setGuardando(false);
    }
  };
  const movimientos = ingresos.map((ingreso) => {
    const categoria = ingreso.Categoría || ingreso.categoria || "Ingreso";
    return {
      registro: ingreso,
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
            <Campo
              etiqueta="Monto ($)"
              ayuda={
                form.categoria === SUELDO &&
                gastos.some(esDescuento) &&
                "Poné lo que te depositaron, con los descuentos ya restados."
              }
            >
              <CampoMonto
                name="monto"
                className="campo-monto"
                placeholder="0"
                valor={form.monto}
                onChange={(monto) =>
                  setForm((previo) => ({ ...previo, monto }))
                }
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
