import { useEffect, useState } from "react";
import { Camera, CameraResultType, CameraSource } from "@capacitor/camera";
import {
  leerRegistros,
  agregarRegistro,
  actualizarGasto,
  eliminarGasto,
} from "../services/datos";
import { confirmarConHuella } from "../services/biometria";
import { formatearFecha } from "../utils/fecha";
import { labelStyle, inputStyle } from "./estilosFormulario";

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
    let fotos = [];
    if (Array.isArray(gasto.ticketFotos)) {
      fotos = gasto.ticketFotos;
    } else if (gasto.ticketBase64) {
      fotos = Array.isArray(gasto.ticketBase64)
        ? gasto.ticketBase64
        : [gasto.ticketBase64];
    } else if (
      typeof gasto.Ticket == "string" &&
      gasto.Ticket.startsWith("data:image")
    ) {
      fotos = [gasto.Ticket];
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
      fotosTicket: fotos,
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
  return (
    <div>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: "16px",
        }}
      >
        <h3
          style={{
            fontSize: "18px",
            fontWeight: 800,
            color: "#f87171",
          }}
        >
          💸 Gastos & Comprobantes
        </h3>
        <button
          onClick={abrirNuevo}
          style={{
            background: "var(--danger)",
            color: "#fff",
            border: "none",
            padding: "8px 14px",
            borderRadius: "var(--radius-sm)",
            fontWeight: 700,
            fontSize: "13px",
            cursor: "pointer",
          }}
        >
          ➕ Cargar Gasto
        </button>
      </div>
      {mostrarFormulario && (
        <div className="modal-overlay">
          <div className="bottom-sheet">
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                marginBottom: "16px",
              }}
            >
              <h4
                style={{
                  fontSize: "16px",
                  fontWeight: 800,
                }}
              >
                {gastoEditando
                  ? "✏️ Editar Gasto (con Huella)"
                  : "🔐 Cargar Gasto (con Huella)"}
              </h4>
              <button
                onClick={() => setMostrarFormulario(false)}
                style={{
                  background: "none",
                  border: "none",
                  color: "var(--text-muted)",
                  fontSize: "20px",
                  cursor: "pointer",
                }}
              >
                ✕
              </button>
            </div>
            <form
              onSubmit={guardar}
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "12px",
              }}
            >
              <div>
                <label style={labelStyle}>Categoría</label>
                <select
                  name="categoria"
                  value={form.categoria}
                  onChange={handleChange}
                  style={inputStyle}
                >
                  <option value="Supermercado / Comida">
                    🛒 Supermercado / Comida
                  </option>
                  <option value="Servicios / Facturas A4">
                    💡 Servicios / Luz / Gas / Factura A4
                  </option>
                  <option value="Salud / Farmacia">💊 Salud / Farmacia</option>
                  <option value="Educación / Cuotas">
                    🎓 Educación / Cuotas
                  </option>
                  <option value="Transporte / Nafta">
                    🚗 Transporte / Nafta / Taller
                  </option>
                  <option value="Varios / Hogar">🏠 Varios / Hogar</option>
                </select>
              </div>
              <div>
                <label style={labelStyle}>Detalle / Descripción</label>
                <input
                  type="text"
                  name="detalle"
                  placeholder="Ej: Compra Coto, Gas..."
                  value={form.detalle}
                  onChange={handleChange}
                  style={inputStyle}
                />
              </div>
              <div>
                <label style={labelStyle}>Monto Total ($) *</label>
                <input
                  type="number"
                  step="any"
                  name="monto"
                  placeholder="0.00"
                  value={form.monto}
                  onChange={handleChange}
                  style={inputStyle}
                  required={true}
                />
              </div>
              <div
                style={{
                  background: "rgba(255,255,255,0.04)",
                  padding: "12px",
                  borderRadius: "var(--radius-sm)",
                  border: "1px dashed var(--border)",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    marginBottom: "8px",
                  }}
                >
                  <label
                    style={{
                      ...labelStyle,
                      margin: 0,
                      color: "#93c5fd",
                    }}
                  >
                    🧾 Ticket / Factura ({form.fotosTicket.length} partes)
                  </label>
                  <span
                    style={{
                      fontSize: "11px",
                      color: "var(--text-muted)",
                    }}
                  >
                    {form.fotosTicket.length === 0
                      ? "Sin fotos"
                      : `${form.fotosTicket.length} agregada(s)`}
                  </span>
                </div>
                <div
                  style={{
                    display: "flex",
                    gap: "8px",
                    marginBottom: "10px",
                  }}
                >
                  <button
                    type="button"
                    onClick={sacarFoto}
                    style={{
                      flex: 1,
                      padding: "8px",
                      background: "#2563eb",
                      color: "#fff",
                      border: "none",
                      borderRadius: "var(--radius-sm)",
                      fontSize: "12px",
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    📸 + Sacar Parte/Foto
                  </button>
                  <button
                    type="button"
                    onClick={elegirDeGaleria}
                    style={{
                      flex: 1,
                      padding: "8px",
                      background: "#334155",
                      color: "#fff",
                      border: "none",
                      borderRadius: "var(--radius-sm)",
                      fontSize: "12px",
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    🖼️ + De la Galería
                  </button>
                </div>
                {form.fotosTicket.length > 0 ? (
                  <div
                    style={{
                      display: "flex",
                      gap: "8px",
                      overflowX: "auto",
                      paddingBottom: "4px",
                    }}
                  >
                    {form.fotosTicket.map((foto, indice) => (
                      <div
                        style={{
                          position: "relative",
                          flexShrink: 0,
                          width: "90px",
                          height: "110px",
                          borderRadius: "var(--radius-sm)",
                          overflow: "hidden",
                          border: "1px solid var(--border)",
                        }}
                        key={indice}
                      >
                        <img
                          src={foto}
                          alt={`Parte ${indice + 1}`}
                          style={{
                            width: "100%",
                            height: "100%",
                            objectFit: "cover",
                          }}
                        />
                        <span
                          style={{
                            position: "absolute",
                            bottom: "2px",
                            left: "2px",
                            background: "rgba(0,0,0,0.8)",
                            color: "#fff",
                            fontSize: "10px",
                            padding: "1px 5px",
                            borderRadius: "4px",
                            fontWeight: 700,
                          }}
                        >
                          Parte {indice + 1}
                        </span>
                        <button
                          type="button"
                          onClick={() => quitarFoto(indice)}
                          style={{
                            position: "absolute",
                            top: "2px",
                            right: "2px",
                            background: "rgba(0,0,0,0.8)",
                            color: "#f87171",
                            border: "none",
                            borderRadius: "50%",
                            width: "20px",
                            height: "20px",
                            fontSize: "11px",
                            cursor: "pointer",
                          }}
                        >
                          ✕
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p
                    style={{
                      fontSize: "11px",
                      color: "var(--text-muted)",
                      textAlign: "center",
                    }}
                  >
                    💡 Si el ticket es largo, podés sacar foto de la{" "}
                    <strong>Parte Superior</strong>, luego de la{" "}
                    <strong>Parte Inferior</strong>, etc.
                  </p>
                )}
              </div>
              <div>
                <label style={labelStyle}>Pagado por</label>
                <input
                  type="text"
                  name="pagadoPor"
                  value={form.pagadoPor}
                  onChange={handleChange}
                  style={inputStyle}
                />
              </div>
              <div>
                <label style={labelStyle}>Medio de Pago</label>
                <select
                  name="medioPago"
                  value={form.medioPago}
                  onChange={handleChange}
                  style={inputStyle}
                >
                  <option value="Transferencia">
                    Transferencia / Mercado Pago
                  </option>
                  <option value="Tarjeta Débito">Tarjeta Débito</option>
                  <option value="Tarjeta Crédito">Tarjeta Crédito</option>
                  <option value="Efectivo">Efectivo</option>
                </select>
              </div>
              <div>
                <label style={labelStyle}>Fecha</label>
                <input
                  type="date"
                  name="fecha"
                  value={form.fecha}
                  onChange={handleChange}
                  style={inputStyle}
                />
              </div>
              <button
                type="submit"
                disabled={guardando}
                style={{
                  background: "var(--danger)",
                  color: "#fff",
                  padding: "12px",
                  borderRadius: "var(--radius-sm)",
                  border: "none",
                  fontWeight: 800,
                  marginTop: "8px",
                  cursor: "pointer",
                  display: "flex",
                  justifyContent: "center",
                  alignItems: "center",
                  gap: "6px",
                }}
              >
                <span>👆</span>
                {guardando
                  ? "Guardando Gasto..."
                  : gastoEditando
                    ? "Confirmar Edición con Huella"
                    : "Guardar Gasto con Huella"}
              </button>
            </form>
          </div>
        </div>
      )}
      {visorFotos && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: "rgba(0,0,0,0.96)",
            zIndex: 150,
            display: "flex",
            flexDirection: "column",
            paddingTop: "calc(var(--sat) + 12px)",
            paddingBottom: "calc(var(--sab) + 16px)",
            paddingLeft: "16px",
            paddingRight: "16px",
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: "8px",
            }}
          >
            <div>
              <h4
                style={{
                  fontSize: "16px",
                  fontWeight: 800,
                  color: "#fff",
                }}
              >
                🧾 Comprobante
              </h4>
              <span
                style={{
                  fontSize: "12px",
                  color: "#93c5fd",
                }}
              >
                Parte {visorFotos.activeIndex + 1} de {visorFotos.fotos.length}
              </span>
            </div>
            <button
              onClick={() => setVisorFotos(null)}
              style={{
                background: "#334155",
                color: "#fff",
                border: "none",
                padding: "6px 14px",
                borderRadius: "var(--radius-sm)",
                fontWeight: 700,
                fontSize: "14px",
                cursor: "pointer",
              }}
            >
              Cerrar ✕
            </button>
          </div>
          {visorFotos.fotos.length > 1 && (
            <div
              style={{
                display: "flex",
                gap: "8px",
                marginBottom: "10px",
                overflowX: "auto",
              }}
            >
              {visorFotos.fotos.map((foto, indice) => (
                <button
                  onClick={() =>
                    setVisorFotos((previo) => ({
                      ...previo,
                      activeIndex: indice,
                    }))
                  }
                  style={{
                    background:
                      visorFotos.activeIndex === indice ? "#2563eb" : "#1e293b",
                    color: "#fff",
                    border: "1px solid var(--border)",
                    padding: "5px 12px",
                    borderRadius: "var(--radius-sm)",
                    fontSize: "12px",
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                  key={indice}
                >
                  Parte {indice + 1}
                </button>
              ))}
            </div>
          )}
          <div
            style={{
              flex: 1,
              overflowY: "auto",
              overflowX: "auto",
              display: "flex",
              justifyContent: "center",
              alignItems: "flex-start",
              background: "#0b0f19",
              borderRadius: "var(--radius-md)",
              padding: "10px",
            }}
          >
            <img
              src={visorFotos.fotos[visorFotos.activeIndex]}
              alt={`Ticket Parte ${visorFotos.activeIndex + 1}`}
              style={{
                maxWidth: "100%",
                height: "auto",
                borderRadius: "var(--radius-sm)",
                boxShadow: "0 4px 20px rgba(0,0,0,0.8)",
              }}
            />
          </div>
        </div>
      )}
      {cargando ? (
        <p
          style={{
            color: "var(--text-muted)",
            textAlign: "center",
          }}
        >
          Cargando gastos...
        </p>
      ) : gastos.length === 0 ? (
        <div
          style={{
            padding: "32px",
            textAlign: "center",
            background: "var(--bg-card)",
            borderRadius: "var(--radius-md)",
            color: "var(--text-muted)",
          }}
        >
          No hay gastos cargados este mes.
        </div>
      ) : (
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "10px",
          }}
        >
          {gastos.map((gasto, indice) => {
            let fotos = [];
            if (Array.isArray(gasto.ticketFotos)) {
              fotos = gasto.ticketFotos;
            } else if (gasto.ticketBase64) {
              fotos = Array.isArray(gasto.ticketBase64)
                ? gasto.ticketBase64
                : [gasto.ticketBase64];
            } else if (
              typeof gasto.Ticket == "string" &&
              gasto.Ticket.startsWith("data:image")
            ) {
              fotos = [gasto.Ticket];
            }
            const tieneFotos = fotos.length > 0;
            return (
              <div
                style={{
                  background: "var(--bg-card)",
                  padding: "14px",
                  borderRadius: "var(--radius-md)",
                  borderLeft: "4px solid #f87171",
                }}
                key={indice}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "flex-start",
                  }}
                >
                  <div>
                    <div
                      style={{
                        fontSize: "15px",
                        fontWeight: 800,
                      }}
                    >
                      {gasto.Categoría || gasto.Categoria || "Gasto"}
                    </div>
                    <div
                      style={{
                        fontSize: "12px",
                        color: "var(--text-muted)",
                        marginTop: "2px",
                      }}
                    >
                      📅 {formatearFecha(gasto.Fecha)} • {gasto.Detalle || "-"}
                    </div>
                    <div
                      style={{
                        fontSize: "12px",
                        color: "var(--text-muted)",
                        marginTop: "2px",
                      }}
                    >
                      👤 Pagó{" "}
                      {gasto["Pagado por"] || gasto.PagadoPor || "Titular"} • 💳{" "}
                      {gasto["Medio de Pago"] ||
                        gasto.MedioPago ||
                        "Transferencia"}
                    </div>
                  </div>
                  <div
                    style={{
                      textAlign: "right",
                    }}
                  >
                    <div
                      style={{
                        fontSize: "17px",
                        fontWeight: 800,
                        color: "#f87171",
                      }}
                    >
                      -${parseFloat(gasto.Monto || 0).toLocaleString()}
                    </div>
                  </div>
                </div>
                <div
                  style={{
                    marginTop: "10px",
                    paddingTop: "8px",
                    borderTop: "1px solid rgba(255,255,255,0.06)",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      gap: "6px",
                    }}
                  >
                    <button
                      onClick={() => abrirEditar(gasto, indice)}
                      style={{
                        background: "#334155",
                        color: "#fff",
                        border: "none",
                        borderRadius: "var(--radius-sm)",
                        padding: "5px 8px",
                        fontSize: "11px",
                        fontWeight: 700,
                        cursor: "pointer",
                      }}
                      title="Editar con huella"
                    >
                      ✏️ Editar
                    </button>
                    <button
                      onClick={() => eliminar(gasto, indice)}
                      style={{
                        background: "#450a0a",
                        color: "#fca5a5",
                        border: "none",
                        borderRadius: "var(--radius-sm)",
                        padding: "5px 8px",
                        fontSize: "11px",
                        fontWeight: 700,
                        cursor: "pointer",
                      }}
                      title="Eliminar con huella"
                    >
                      🗑️
                    </button>
                  </div>
                  {tieneFotos && (
                    <button
                      onClick={() =>
                        setVisorFotos({
                          fotos,
                          activeIndex: 0,
                        })
                      }
                      style={{
                        background: "#1e3a8a",
                        color: "#93c5fd",
                        border: "1px solid #2563eb",
                        borderRadius: "var(--radius-sm)",
                        padding: "5px 10px",
                        fontSize: "11.5px",
                        fontWeight: 700,
                        display: "flex",
                        alignItems: "center",
                        gap: "5px",
                        cursor: "pointer",
                      }}
                    >
                      <span>🧾</span> Ticket{" "}
                      {fotos.length > 1 ? `(${fotos.length})` : ""}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default Gastos;
