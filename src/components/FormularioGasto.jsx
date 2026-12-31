import { useEffect, useRef, useState } from "react";
import { Camera, CameraResultType, CameraSource } from "@capacitor/camera";
import { Camera as CameraIcon, Images, X } from "lucide-react";
import {
  leerRegistros,
  agregarRegistro,
  actualizarGasto,
  leerConfig,
} from "../services/datos";
import {
  alRecuperarFoto,
  borrarBorrador,
  guardarBorrador,
} from "../services/borrador";
import { quienSoy } from "../services/nube";
import { guardarFijo, omitirFijo } from "../services/planes";
import { formatearFecha, hoyTexto } from "../utils/fecha";
import { deFijo, nombreDeFijo } from "../utils/fijos";
import { avisoDeTope } from "../utils/topes";
import {
  DESCUENTO,
  armarCuotas,
  cuotasDe,
  estaDescontada,
  mesSiguiente,
  primerPendiente,
  sumarCuotas,
} from "../utils/descuentos";
import { Campo, Hoja } from "./comunes";
import CampoMonto from "./CampoMonto";
import LectorTicket from "./LectorTicket";
import CamposDescuento from "./CamposDescuento";
import {
  CATEGORIAS,
  MEDIOS,
  iconoDeCategoria,
  nombreDeCategoria,
} from "./categoriasGasto";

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
// cambiar. Al editar se muestra todo. `pendiente` es un gasto fijo por anotar:
// { fijo, mes }.
// `borrador` es un gasto a medio cargar, si Android cerró la app con la cámara
// abierta.
// `onGuardado` recibe un texto si se llegó al tope de la categoría.
const FormularioGasto = ({
  gasto,
  pendiente,
  borrador,
  onClose,
  onGuardado,
  onOmitido,
}) => {
  const fijo = pendiente?.fijo;
  const previo = gasto || fijo;
  const [repetir, setRepetir] = useState(borrador?.repetir ?? false);
  const [guardando, setGuardando] = useState(false);
  const [mostrarTodo, setMostrarTodo] = useState(
    borrador?.mostrarTodo ?? !!gasto,
  );
  // La foto que se recuperó del cierre: null o { imagen, leer }.
  const [recuperada, setRecuperada] = useState(null);
  const cuotasActuales = gasto ? cuotasDe(gasto) : [];
  const [form, setForm] = useState(
    borrador?.form || {
      fecha: gasto?.Fecha || hoyTexto(),
      categoria: previo ? previo.Categoría || previo.Categoria || "Gasto" : "",
      detalle: previo?.Detalle && previo.Detalle !== "-" ? previo.Detalle : "",
      monto: previo?.Monto || "",
      pagadoPor: previo ? quienDe(previo) : quienSoy("Juan"),
      medioPago: previo ? medioDe(previo) : "Transferencia",
      fotosTicket: gasto ? fotosDe(gasto) : [],
      cuotas: String(cuotasActuales.length || 1),
      // Vacío: el mes siguiente al de la compra.
      primerMes: pendiente?.mes || primerPendiente(cuotasActuales)?.mes || "",
    },
  );
  const esDescuento = form.medioPago === DESCUENTO;
  const primerMes = form.primerMes || mesSiguiente(form.fecha);
  const descontadas = cuotasActuales.filter(estaDescontada);
  const enCuotas = esDescuento && parseInt(form.cuotas, 10) > 1;
  const cambiar = (cambios) => setForm((previo) => ({ ...previo, ...cambios }));
  // Lo que la persona escribió o eligió: la foto del ticket no lo pisa.
  const aMano = useRef(new Set(borrador?.aMano));
  const cambiarAMano = (cambios) => {
    Object.keys(cambios).forEach((campo) => aMano.current.add(campo));
    cambiar(cambios);
  };
  const handleChange = (e) => cambiarAMano({ [e.target.name]: e.target.value });
  const completar = (lectura) => {
    cambiar(
      Object.fromEntries(
        Object.entries(lectura).filter(
          ([campo, valor]) => valor && !aMano.current.has(campo),
        ),
      ),
    );
    setMostrarTodo(true);
  };
  // Propone el medio de pago y la persona del último gasto cargado a mano.
  useEffect(() => {
    if (previo || borrador) {
      return;
    }
    leerRegistros("Gastos")
      .then((gastos) => {
        const ultimo = gastos.find(
          (g) =>
            CATEGORIAS.some(([valor]) => valor === g.Categoría) &&
            // Lleva cuotas y mes: se elige a mano cada vez.
            medioDe(g) !== DESCUENTO,
        );
        if (ultimo) {
          cambiar({ medioPago: medioDe(ultimo), pagadoPor: quienDe(ultimo) });
        }
      })
      .catch(() => {});
  }, [previo, borrador]);
  const adjuntar = (base64) => {
    const imagen = `data:image/jpeg;base64,${base64}`;
    setForm((previo) => ({
      ...previo,
      fotosTicket: [...previo.fotosTicket, imagen],
    }));
    setMostrarTodo(true);
    return imagen;
  };
  useEffect(
    () =>
      borrador &&
      alRecuperarFoto((base64) =>
        setRecuperada({ imagen: adjuntar(base64), leer: borrador.leer }),
      ),
    [borrador],
  );
  // `leer`: la foto es para que la lea la IA.
  const agregarFoto = async (source, leer = false) => {
    try {
      await guardarBorrador({
        gasto,
        pendiente,
        form,
        repetir,
        mostrarTodo,
        aMano: [...aMano.current],
        leer,
      }).catch((error) => console.warn("Gasto a medio cargar:", error));
      const foto = await Camera.getPhoto({
        // Alcanza para leer un ticket y pesa poco.
        quality: 70,
        width: 1600,
        allowEditing: false,
        resultType: CameraResultType.Base64,
        source,
      });
      if (foto?.base64String) {
        return adjuntar(foto.base64String);
      }
    } catch (error) {
      console.warn("Foto cancelada o error:", error);
    } finally {
      borrarBorrador().catch(() => {});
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
    if (esDescuento) {
      const cantidad = Number(form.cuotas);
      if (!form.detalle.trim()) {
        setMostrarTodo(true);
        return alert("Poné el comercio, para encontrarlo en el resumen");
      }
      if (!(Number.isInteger(cantidad) && cantidad >= 1 && cantidad <= 60)) {
        return alert("Las cuotas van de 1 a 60");
      }
      if (parseFloat(form.monto) < sumarCuotas(descontadas)) {
        return alert("El monto es menor a lo que ya te descontaron");
      }
    }
    const seRepite = repetir && !enCuotas;
    if (seRepite && !form.detalle.trim()) {
      return alert("Poné un detalle, para reconocerlo cada mes");
    }
    setGuardando(true);
    try {
      const cantidadFotos = form.fotosTicket.length;
      const textoTicket =
        cantidadFotos > 0
          ? `📸 ${cantidadFotos} ${cantidadFotos === 1 ? "foto adjunta" : "partes adjuntas"}`
          : "-";
      // Si dejó de ser un descuento, se quitan las cuotas.
      const descuentos = esDescuento
        ? {
            Descuentos: armarCuotas(cuotasActuales, {
              monto: form.monto,
              cantidad: Number(form.cuotas),
              primerMes,
            }),
          }
        : cuotasActuales.length > 0
          ? { Descuentos: null }
          : {};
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
          ...descuentos,
        });
      } else {
        let origen = {};
        if (fijo) {
          origen = deFijo(fijo.ID, pendiente.mes);
          // El mes que viene propone lo que se pagó ahora.
          if (String(form.monto) !== String(fijo.Monto)) {
            await guardarFijo({ ...fijo, Monto: String(form.monto) });
          }
        } else if (seRepite) {
          const mes = esDescuento ? primerMes : form.fecha.slice(0, 7);
          const id = await guardarFijo({
            Detalle: form.detalle.trim(),
            Categoría: form.categoria,
            Monto: String(form.monto),
            Día: String(Number(form.fecha.slice(8, 10))),
            "Pagado por": form.pagadoPor,
            "Medio de Pago": form.medioPago,
            Desde: mes,
          });
          origen = deFijo(id, mes);
        }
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
          { ...origen, ...descuentos },
        );
      }
      const { categoria, fecha } = form;
      onGuardado(
        avisoDeTope(
          { categoria, fecha, nombre: nombreDeCategoria(categoria) },
          await leerRegistros("Gastos"),
          await leerConfig(),
        ),
      );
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
    <Hoja
      titulo={
        gasto ? "Editar gasto" : fijo ? nombreDeFijo(fijo) : "Nuevo gasto"
      }
      subtitulo={fijo && "Gasto fijo. Si cambió el monto, corregilo."}
      onClose={onClose}
    >
      <form className="formulario" onSubmit={guardar} noValidate>
        {borrador && !recuperada && (
          <p className="lector-mensaje" role="status">
            El celular cerró la app mientras usabas la cámara. Recuperé lo que
            habías cargado; si falta la foto, sacala de nuevo.
          </p>
        )}
        {!previo && (
          <LectorTicket
            sacarFoto={(source) => agregarFoto(source, true)}
            fotoRecuperada={recuperada?.leer ? recuperada.imagen : null}
            onLectura={completar}
          />
        )}
        <Campo etiqueta="Monto ($)">
          <CampoMonto
            name="monto"
            className="campo-monto"
            placeholder="0"
            valor={form.monto}
            onChange={(monto) => cambiarAMano({ monto })}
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
                  onClick={() => cambiarAMano({ categoria: valor })}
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
            <Campo etiqueta={esDescuento ? "Comercio" : "Detalle (opcional)"}>
              <input
                type="text"
                name="detalle"
                placeholder={
                  esDescuento ? "Ej: Casa Pérez" : "Ej: Compra de la semana"
                }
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
            {esDescuento && (
              <CamposDescuento
                monto={form.monto}
                cuotas={form.cuotas}
                primerMes={primerMes}
                descontadas={descontadas.length}
                onCambio={cambiar}
              />
            )}
            <div className="dos-columnas">
              <Campo etiqueta="Fecha">
                <input
                  type="date"
                  name="fecha"
                  value={form.fecha}
                  onChange={handleChange}
                />
              </Campo>
              <Campo etiqueta={esDescuento ? "Sueldo de" : "Quién pagó"}>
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
        {mostrarTodo && !previo && !enCuotas && (
          <label className="casilla">
            <input
              type="checkbox"
              checked={repetir}
              onChange={(e) => setRepetir(e.target.checked)}
            />
            Se repite todos los meses
          </label>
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
        {fijo && (
          <button
            type="button"
            className="btn"
            onClick={async () =>
              onOmitido(await omitirFijo(fijo, pendiente.mes))
            }
          >
            Este mes no lo pago
          </button>
        )}
      </form>
    </Hoja>
  );
};

export default FormularioGasto;
