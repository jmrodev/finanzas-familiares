import { useEffect, useState } from "react";
import {
  leerRegistros,
  agregarRegistro,
  actualizarIngreso,
  eliminarIngreso,
} from "../services/datos";
import { confirmarConHuella } from "../services/biometria";
import { formatearFecha } from "../utils/fecha";
import { labelStyle, inputStyle } from "./estilosFormulario";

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
            color: "#4ade80",
          }}
        >
          💰 Ingresos & Sueldos
        </h3>
        <button
          onClick={abrirNuevo}
          style={{
            background: "#16a34a",
            color: "#fff",
            border: "none",
            padding: "8px 14px",
            borderRadius: "var(--radius-sm)",
            fontWeight: 700,
            fontSize: "13px",
            cursor: "pointer",
          }}
        >
          ➕ Nuevo Ingreso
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
                {ingresoEditando
                  ? "✏️ Editar Ingreso (con Huella)"
                  : "🔐 Registrar Ingreso (con Huella)"}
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
                <label style={labelStyle}>Categoría de Ingreso</label>
                <select
                  name="categoria"
                  value={form.categoria}
                  onChange={handleChange}
                  style={inputStyle}
                >
                  <option value="Sueldo / Salario">
                    💼 Sueldo / Salario Mensual
                  </option>
                  <option value="Trabajo Temporal / Changas">
                    🛠️ Trabajo Temporal / Changa / Extra
                  </option>
                  <option value="Venta / Comercio">
                    🏷️ Venta de Artículo / Negocio
                  </option>
                  <option value="Jubilación / Pensión">
                    👵 Jubilación / Pensión
                  </option>
                  <option value="Devolución de Préstamo">
                    🤝 Cobro / Devolución de Préstamo
                  </option>
                  <option value="Otro Ingreso">✨ Otro Ingreso</option>
                </select>
              </div>
              <div>
                <label style={labelStyle}>Concepto / Detalle *</label>
                <input
                  type="text"
                  name="detalle"
                  placeholder="Ej: Sueldo Agosto, Arreglo de PC, Venta de mueble..."
                  value={form.detalle}
                  onChange={handleChange}
                  style={inputStyle}
                  required={true}
                />
              </div>
              <div>
                <label style={labelStyle}>Monto Ingresado ($) *</label>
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
              <div>
                <label style={labelStyle}>Medio de Cobro</label>
                <select
                  name="medioCobro"
                  value={form.medioCobro}
                  onChange={handleChange}
                  style={inputStyle}
                >
                  <option value="Transferencia / Cuenta">
                    💳 Transferencia Bancaria / Mercado Pago
                  </option>
                  <option value="Efectivo">💵 Efectivo en mano</option>
                  <option value="Cheque">📑 Cheque</option>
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
              <div>
                <label style={labelStyle}>Recibido por (Opcional)</label>
                <input
                  type="text"
                  name="recibidoPor"
                  placeholder="Ej: Juan, Titular..."
                  value={form.recibidoPor}
                  onChange={handleChange}
                  style={inputStyle}
                />
              </div>
              <button
                type="submit"
                disabled={guardando}
                style={{
                  background: "#16a34a",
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
                  ? "Guardando..."
                  : ingresoEditando
                    ? "Confirmar Edición con Huella"
                    : "Guardar Ingreso con Huella"}
              </button>
            </form>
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
          Cargando ingresos...
        </p>
      ) : ingresos.length === 0 ? (
        <div
          style={{
            padding: "32px",
            textAlign: "center",
            background: "var(--bg-card)",
            borderRadius: "var(--radius-md)",
            color: "var(--text-muted)",
          }}
        >
          No hay ingresos registrados este mes.
        </div>
      ) : (
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "10px",
          }}
        >
          {ingresos.map((ingreso, indice) => {
            const monto = parseFloat(
              ingreso.Monto || ingreso.monto || 0,
            ).toLocaleString();
            return (
              <div
                style={{
                  background: "var(--bg-card)",
                  padding: "14px",
                  borderRadius: "var(--radius-md)",
                  borderLeft: "4px solid #16a34a",
                }}
                key={indice}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                  }}
                >
                  <div>
                    <span
                      style={{
                        fontSize: "11px",
                        background: "#052e16",
                        color: "#4ade80",
                        padding: "2px 6px",
                        borderRadius: "4px",
                        fontWeight: 700,
                      }}
                    >
                      {ingreso.Categoría || ingreso.categoria || "Ingreso"}
                    </span>
                    <div
                      style={{
                        fontSize: "16px",
                        fontWeight: 800,
                        marginTop: "4px",
                      }}
                    >
                      {ingreso.Detalle || ingreso.detalle || "Sin detalle"}
                    </div>
                    <div
                      style={{
                        fontSize: "12px",
                        color: "var(--text-muted)",
                        marginTop: "2px",
                      }}
                    >
                      📅 {formatearFecha(ingreso.Fecha || ingreso.fecha)} • 💳{" "}
                      {ingreso["Medio de Pago"] ||
                        ingreso.MedioCobro ||
                        ingreso.medioCobro ||
                        "Transferencia"}
                    </div>
                  </div>
                  <div
                    style={{
                      fontSize: "18px",
                      fontWeight: 800,
                      color: "#4ade80",
                    }}
                  >
                    +${monto}
                  </div>
                </div>
                <div
                  style={{
                    marginTop: "10px",
                    paddingTop: "8px",
                    borderTop: "1px solid rgba(255,255,255,0.06)",
                    display: "flex",
                    justifyContent: "flex-start",
                    gap: "6px",
                  }}
                >
                  <button
                    onClick={() => abrirEditar(ingreso, indice)}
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
                    onClick={() => eliminar(ingreso, indice)}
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
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default Ingresos;
