import { useEffect, useState } from "react";
import { Camera, CameraResultType, CameraSource } from "@capacitor/camera";
import { Camera as CameraIcon, Images, X } from "lucide-react";
import {
  leerRegistros,
  agregarRegistro,
  actualizarGasto,
} from "../services/datos";
import { quienSoy } from "../services/nube";
import { formatearFecha, hoyTexto } from "../utils/fecha";
import { Campo, Hoja } from "./comunes";
import {
  CATEGORIAS,
  iconoDeCategoria,
  nombreDeCategoria,
} from "./categoriasGasto";

const MEDIOS = [
  ["Transferencia", "Transferencia / Mercado Pago"],
  ["Tarjeta Débito", "Tarjeta de débito"],
  ["Tarjeta Crédito", "Tarjeta de crédito"],
  ["Efectivo", "Efectivo"],
];

// Las versiones viejas guardaban una sola foto, en otros campos.
export const fotosDe = (gasto) => {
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

const medioDe = (gasto) =>
  gasto["Medio de Pago"] || gasto.MedioPago || "Transferencia";

const quienDe = (gasto) => gasto["Pagado por"] || gasto.PagadoPor || "Juan";

// Un gasto nuevo pide monto y categoría; lo demás viene completo y se puede
// cambiar. Al editar se muestra todo.
const FormularioGasto = ({ gasto, onClose, onGuardado }) => {
  const [guardando, setGuardando] = useState(false);
  const [mostrarTodo, setMostrarTodo] = useState(!!gasto);
  const [form, setForm] = useState({
    fecha: gasto?.Fecha || hoyTexto(),
    categoria: gasto ? gasto.Categoría || gasto.Categoria || "Gasto" : "",
    detalle: gasto?.Detalle && gasto.Detalle !== "-" ? gasto.Detalle : "",
    monto: gasto?.Monto || "",
    pagadoPor: gasto ? quienDe(gasto) : quienSoy("Juan"),
    medioPago: gasto ? medioDe(gasto) : "Transferencia",
    fotosTicket: gasto ? fotosDe(gasto) : [],
  });
  const cambiar = (cambios) => setForm((previo) => ({ ...previo, ...cambios }));
  const handleChange = (e) => cambiar({ [e.target.name]: e.target.value });
  // Propone el medio de pago y la persona del último gasto cargado a mano.
  useEffect(() => {
    if (gasto) {
      return;
    }
    leerRegistros("Gastos")
      .then((gastos) => {
        const ultimo = gastos.find((g) =>
          CATEGORIAS.some(([valor]) => valor === g.Categoría),
        );
        if (ultimo) {
          cambiar({ medioPago: medioDe(ultimo), pagadoPor: quienDe(ultimo) });
        }
      })
      .catch(() => {});
  }, [gasto]);
  const agregarFoto = async (source) => {
    try {
      const foto = await Camera.getPhoto({
        // Alcanza para leer un ticket y pesa poco.
        quality: 70,
        width: 1600,
        allowEditing: false,
        resultType: CameraResultType.Base64,
        source,
      });
      if (foto?.base64String) {
        setForm((previo) => ({
          ...previo,
          fotosTicket: [
            ...previo.fotosTicket,
            `data:image/jpeg;base64,${foto.base64String}`,
          ],
        }));
      }
    } catch (error) {
      console.warn("Foto cancelada o error:", error);
    }
  };
  const quitarFoto = (indiceFoto) =>
    cambiar({
      fotosTicket: form.fotosTicket.filter((_foto, i) => i !== indiceFoto),
    });
  const guardar = async (e) => {
    e.preventDefault();
    if (!(parseFloat(form.monto) > 0)) {
      return alert("Ingresá un monto válido");
    }
    if (!form.categoria) {
      return alert("Elegí una categoría");
    }
    setGuardando(true);
    try {
      const cantidadFotos = form.fotosTicket.length;
      const textoTicket =
        cantidadFotos > 0
          ? `📸 ${cantidadFotos} ${cantidadFotos === 1 ? "foto adjunta" : "partes adjuntas"}`
          : "-";
      if (gasto) {
        await actualizarGasto(gasto.ID, {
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
      onGuardado();
    } catch (error) {
      alert("Error: " + error.message);
      setGuardando(false);
    }
  };
  const categorias = CATEGORIAS.map(([valor]) => valor);
  if (form.categoria && !categorias.includes(form.categoria)) {
    categorias.push(form.categoria);
  }
  const textoMedio =
    MEDIOS.find(([valor]) => valor === form.medioPago)?.[1] || form.medioPago;
  return (
    <Hoja titulo={gasto ? "Editar gasto" : "Nuevo gasto"} onClose={onClose}>
      <form className="formulario" onSubmit={guardar} noValidate>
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
            autoFocus={!gasto}
          />
        </Campo>
        <div className="campo" role="group" aria-label="Categoría">
          <span>Categoría</span>
          <div className="categorias">
            {categorias.map((valor) => {
              const Icono = iconoDeCategoria(valor);
              return (
                <button
                  type="button"
                  key={valor}
                  aria-pressed={form.categoria === valor}
                  onClick={() => cambiar({ categoria: valor })}
                >
                  <Icono size={20} />
                  {nombreDeCategoria(valor)}
                </button>
              );
            })}
          </div>
        </div>
        {!mostrarTodo && (
          <button
            type="button"
            className="datos-previos"
            onClick={() => setMostrarTodo(true)}
          >
            <span>
              {form.fecha === hoyTexto() ? "Hoy" : formatearFecha(form.fecha)},{" "}
              {textoMedio}, pagó {form.pagadoPor}
            </span>
            <b>Cambiar o sumar detalle</b>
          </button>
        )}
        {mostrarTodo && (
          <>
            <Campo etiqueta="Detalle (opcional)">
              <input
                type="text"
                name="detalle"
                placeholder="Ej: Compra de la semana"
                value={form.detalle}
                onChange={handleChange}
              />
            </Campo>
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
            <div className="dos-columnas">
              <Campo etiqueta="Fecha">
                <input
                  type="date"
                  name="fecha"
                  value={form.fecha}
                  onChange={handleChange}
                />
              </Campo>
              <Campo etiqueta="Quién pagó">
                <input
                  type="text"
                  name="pagadoPor"
                  value={form.pagadoPor}
                  onChange={handleChange}
                />
              </Campo>
            </div>
            <div className="campo">
              <span>Comprobante (opcional)</span>
              <div className="dos-columnas">
                <button
                  type="button"
                  className="btn"
                  onClick={() => agregarFoto(CameraSource.Camera)}
                >
                  <CameraIcon size={18} /> Sacar foto
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={() => agregarFoto(CameraSource.Photos)}
                >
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
          </>
        )}
        <button
          type="submit"
          className="btn btn-principal btn-grande"
          disabled={guardando}
        >
          {guardando
            ? "Guardando..."
            : gasto
              ? "Guardar cambios"
              : "Guardar gasto"}
        </button>
      </form>
    </Hoja>
  );
};

export default FormularioGasto;
