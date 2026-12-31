import { useEffect, useState } from "react";
import {
  Camera as CameraIcon,
  Car,
  Fingerprint,
  GraduationCap,
  HandCoins,
  House,
  Images,
  Lightbulb,
  Pill,
  Plus,
  Receipt,
  ShoppingCart,
  X,
} from "lucide-react";
import { Camera, CameraResultType, CameraSource } from "@capacitor/camera";
import {
  leerRegistros,
  agregarRegistro,
  actualizarGasto,
  eliminarGasto,
} from "../services/datos";
import { confirmarConHuella } from "../services/biometria";
import { Campo, Hoja, Vacio } from "./comunes";
import ListaMovimientos from "./ListaMovimientos";

const CATEGORIAS = [
  ["Supermercado / Comida", "Supermercado y comida"],
  ["Servicios / Facturas A4", "Servicios y facturas"],
  ["Salud / Farmacia", "Salud y farmacia"],
  ["Educación / Cuotas", "Educación"],
  ["Transporte / Nafta", "Transporte y nafta"],
  ["Varios / Hogar", "Hogar y varios"],
];

const MEDIOS = [
  ["Transferencia", "Transferencia / Mercado Pago"],
  ["Tarjeta Débito", "Tarjeta de débito"],
  ["Tarjeta Crédito", "Tarjeta de crédito"],
  ["Efectivo", "Efectivo"],
];

const ICONOS = [
  ["Supermercado", ShoppingCart],
  ["Servicios", Lightbulb],
  ["Salud", Pill],
  ["Educación", GraduationCap],
  ["Transporte", Car],
  ["Hogar", House],
  ["Préstamo", HandCoins],
];

// Las versiones viejas guardaban una sola foto, en otros campos.
const fotosDe = (gasto) => {
  if (Array.isArray(gasto.ticketFotos)) {
    return gasto.ticketFotos;
  }
  if (gasto.ticketBase64) {
    return [gasto.ticketBase64].flat();
  }
  return String(gasto.Ticket || "").startsWith("data:image")
    ? [gasto.Ticket]
    : [];
};

const Gastos = ({ refreshKey, onDataChanged }) => {
  const [gastos, setGastos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [mostrarFormulario, setMostrarFormulario] = useState(false);
  const [gastoEditando, setGastoEditando] = useState(null);
  const [visorFotos, setVisorFotos] = useState(null);
  const [form, setForm] = useState({
    fecha: new Date().toISOString().split("T")[0],
    categoria: "Supermercado / Comida",
    detalle: "",
    monto: "",
    pagadoPor: "Juan",
    medioPago: "Transferencia",
    fotosTicket: [],
  });
  const cargarGastos = async () => {
    try {
      const datos = await leerRegistros("Gastos", { fotos: true });
      setGastos(datos);
    } catch (v) {
      console.error(v);
    } finally {
      setCargando(false);
    }
  };
  useEffect(() => {
    cargarGastos();
  }, [refreshKey]);
  const abrirNuevo = () => {
    setGastoEditando(null);
    setForm({
      fecha: new Date().toISOString().split("T")[0],
      categoria: "Supermercado / Comida",
      detalle: "",
      monto: "",
      pagadoPor: "Juan",
      medioPago: "Transferencia",
      fotosTicket: [],
    });
    setMostrarFormulario(true);
  };
  const abrirEditar = async (gasto, indice) => {
    if (
      !(await confirmarConHuella(
        `editar el gasto de ${gasto.Categoría || "Gasto"}`,
      ))
    ) {
      return;
    }
    setGastoEditando({
      ...gasto,
      _index: indice,
    });
    setForm({
      fecha: gasto.Fecha || new Date().toISOString().split("T")[0],
      categoria: gasto.Categoría || gasto.Categoria || "Supermercado / Comida",
      detalle: gasto.Detalle || "",
      monto: gasto.Monto || "",
      pagadoPor: gasto["Pagado por"] || gasto.PagadoPor || "Juan",
      medioPago: gasto["Medio de Pago"] || gasto.MedioPago || "Transferencia",
      fotosTicket: fotosDe(gasto),
    });
    setMostrarFormulario(true);
  };
  const eliminar = async (gasto, indice) => {
    if (
      await confirmarConHuella(
        `ELIMINAR el gasto de ${gasto.Categoría || "Gasto"}`,
      )
    ) {
      await eliminarGasto(gasto.ID || indice);
      await cargarGastos();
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
  const sacarFoto = async () => {
    try {
      const foto = await Camera.getPhoto({
        // Alcanza para leer un ticket y pesa poco.
        quality: 70,
        width: 1600,
        allowEditing: false,
        resultType: CameraResultType.Base64,
        source: CameraSource.Camera,
      });
      if (foto && foto.base64String) {
        const dataUrl = `data:image/jpeg;base64,${foto.base64String}`;
        setForm((previo) => ({
          ...previo,
          fotosTicket: [...previo.fotosTicket, dataUrl],
        }));
      }
    } catch (v) {
      console.warn("Foto cancelada o error:", v);
    }
  };
  const elegirDeGaleria = async () => {
    try {
      const foto = await Camera.getPhoto({
        // Alcanza para leer un ticket y pesa poco.
        quality: 70,
        width: 1600,
        allowEditing: false,
        resultType: CameraResultType.Base64,
        source: CameraSource.Photos,
      });
      if (foto && foto.base64String) {
        const dataUrl = `data:image/jpeg;base64,${foto.base64String}`;
        setForm((previo) => ({
          ...previo,
          fotosTicket: [...previo.fotosTicket, dataUrl],
        }));
      }
    } catch (v) {
      console.warn("Galería cancelada o error:", v);
    }
  };
  const quitarFoto = (indiceFoto) => {
    setForm((previo) => ({
      ...previo,
      fotosTicket: previo.fotosTicket.filter((_foto, i) => i !== indiceFoto),
    }));
  };
  const guardar = async (e) => {
    e.preventDefault();
    if (!form.monto) {
      return alert("Completar monto");
    }
    if (
      await confirmarConHuella(
        gastoEditando
          ? "guardar los cambios en el gasto"
          : "crear este nuevo gasto",
      )
    ) {
      setGuardando(true);
      try {
        const cantidadFotos = form.fotosTicket.length;
        const textoTicket =
          cantidadFotos > 0
            ? `📸 ${cantidadFotos} ${cantidadFotos === 1 ? "foto adjunta" : "partes adjuntas"}`
            : "-";
        if (gastoEditando) {
          await actualizarGasto(gastoEditando.ID || gastoEditando._index, {
            Fecha: form.fecha,
            Categoría: form.categoria,
            Detalle: form.detalle || "-",
            Monto: form.monto,
            "Pagado por": form.pagadoPor,
            "Medio de Pago": form.medioPago,
            Ticket: textoTicket,
            ticketFotos: form.fotosTicket,
          });
        } else {
          await agregarRegistro(
            "Gastos",
            [
              form.fecha,
              form.categoria,
              form.detalle || "-",
              form.monto,
              form.pagadoPor,
              form.medioPago,
              textoTicket,
            ],
            form.fotosTicket,
          );
        }
        setMostrarFormulario(false);
        await cargarGastos();
        if (onDataChanged) {
          onDataChanged();
        }
      } catch (I) {
        alert("Error: " + I.message);
      } finally {
        setGuardando(false);
      }
    }
  };
  const movimientos = gastos.map((gasto, indice) => {
    const categoria = gasto.Categoría || gasto.Categoria || "Gasto";
    const detalle = gasto.Detalle && gasto.Detalle !== "-" ? gasto.Detalle : "";
    return {
      registro: gasto,
      indice,
      fecha: gasto.Fecha,
      titulo: detalle || categoria,
      categoria,
      medio: gasto["Medio de Pago"] || gasto.MedioPago || "Transferencia",
      quien: gasto["Pagado por"] || gasto.PagadoPor || "Titular",
      monto: gasto.Monto,
      icono:
        ICONOS.find(([texto]) => categoria.includes(texto))?.[1] || Receipt,
      fotos: fotosDe(gasto),
    };
  });
  return (
    <div>
      <div className="titulo-pantalla">
        <h2>Gastos</h2>
        <button className="btn btn-principal" onClick={abrirNuevo}>
          <Plus size={18} /> Cargar gasto
        </button>
      </div>

      {mostrarFormulario && (
        <Hoja
          titulo={gastoEditando ? "Editar gasto" : "Cargar gasto"}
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
            <Campo etiqueta="Detalle (opcional)">
              <input
                type="text"
                name="detalle"
                placeholder="Ej: Compra de la semana"
                value={form.detalle}
                onChange={handleChange}
              />
            </Campo>
            <div className="dos-columnas">
              <Campo etiqueta="Medio de pago">
                <select
                  name="medioPago"
                  value={form.medioPago}
                  onChange={handleChange}
                >
                  {!MEDIOS.some(([valor]) => valor === form.medioPago) && (
                    <option value={form.medioPago}>{form.medioPago}</option>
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
            <Campo etiqueta="Quién pagó">
              <input
                type="text"
                name="pagadoPor"
                value={form.pagadoPor}
                onChange={handleChange}
              />
            </Campo>
            <div className="campo">
              <span>Comprobante (opcional)</span>
              <div className="dos-columnas">
                <button type="button" className="btn" onClick={sacarFoto}>
                  <CameraIcon size={18} /> Sacar foto
                </button>
                <button type="button" className="btn" onClick={elegirDeGaleria}>
                  <Images size={18} /> Galería
                </button>
              </div>
              {form.fotosTicket.length > 0 ? (
                <div className="fotos">
                  {form.fotosTicket.map((foto, indice) => (
                    <div key={indice}>
                      <img src={foto} alt={`Parte ${indice + 1}`} />
                      <button
                        type="button"
                        onClick={() => quitarFoto(indice)}
                        aria-label={`Quitar la parte ${indice + 1}`}
                      >
                        <X size={16} />
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <small>
                  Si el ticket es largo, sacale varias fotos por partes.
                </small>
              )}
            </div>
            <button
              type="submit"
              className="btn btn-principal btn-grande"
              disabled={guardando}
            >
              <Fingerprint size={18} />
              {guardando
                ? "Guardando..."
                : gastoEditando
                  ? "Guardar cambios"
                  : "Guardar gasto"}
            </button>
          </form>
        </Hoja>
      )}

      {visorFotos && (
        <div className="visor">
          <div className="hoja-encabezado">
            <div>
              <h2>Comprobante</h2>
              {visorFotos.fotos.length > 1 && (
                <p className="nota">
                  Parte {visorFotos.activeIndex + 1} de{" "}
                  {visorFotos.fotos.length}
                </p>
              )}
            </div>
            <button
              className="btn-icono"
              onClick={() => setVisorFotos(null)}
              aria-label="Cerrar"
            >
              <X size={20} />
            </button>
          </div>
          {visorFotos.fotos.length > 1 && (
            <div className="visor-partes">
              {visorFotos.fotos.map((_foto, indice) => (
                <button
                  key={indice}
                  className={`btn ${visorFotos.activeIndex === indice ? "btn-principal" : ""}`}
                  onClick={() =>
                    setVisorFotos((previo) => ({
                      ...previo,
                      activeIndex: indice,
                    }))
                  }
                >
                  Parte {indice + 1}
                </button>
              ))}
            </div>
          )}
          <div className="visor-foto">
            <img
              src={visorFotos.fotos[visorFotos.activeIndex]}
              alt={`Comprobante, parte ${visorFotos.activeIndex + 1}`}
            />
          </div>
        </div>
      )}

      {cargando ? (
        <p className="nota">Cargando gastos...</p>
      ) : gastos.length === 0 ? (
        <Vacio icono={Receipt} titulo="Todavía no cargaste gastos">
          <p>Anotá el primero. Podés sumarle la foto del ticket.</p>
        </Vacio>
      ) : (
        <ListaMovimientos
          esGasto
          movimientos={movimientos}
          onEditar={abrirEditar}
          onEliminar={eliminar}
          onVerFotos={(fotos) => setVisorFotos({ fotos, activeIndex: 0 })}
        />
      )}
    </div>
  );
};

export default Gastos;
