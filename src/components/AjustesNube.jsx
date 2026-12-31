import { useState } from "react";
import { Share } from "@capacitor/share";
import {
  getUsuarioSesion,
  setUsuarioSesion,
  subirTodoAFirestore,
  descargarDeFirestore,
} from "../services/firebase";
import { getUrlScript, setUrlScript, recrearPlanilla } from "../services/datos";
import {
  estaSincronizado,
  limpiarSincronizacion,
  iniciarSesionGoogle,
  cerrarSesionGoogle,
} from "../services/googleAuth";
import ManualUsuario from "./ManualUsuario";
import codigoAppsScript from "../../apps-script/Codigo.gs?raw";

const AjustesNube = ({ onClose, onSaved }) => {
  const [usuario, setUsuario] = useState(getUsuarioSesion());
  const [sincronizado, setSincronizado] = useState(estaSincronizado());
  const [conectando, setConectando] = useState(false);
  const [recreando, setRecreando] = useState(false);
  const [urlScript, setUrl] = useState(getUrlScript());
  const [mostrarGuia, setMostrarGuia] = useState(false);
  const [mostrarManual, setMostrarManual] = useState(false);
  const [copiado, setCopiado] = useState(false);
  const conectarGoogle = async () => {
    setConectando(true);
    try {
      const nuevoUsuario = await iniciarSesionGoogle();
      setUsuario(nuevoUsuario);
      setUsuarioSesion(nuevoUsuario);
      setSincronizado(true);
      await descargarDeFirestore();
      await subirTodoAFirestore();
      if (onSaved) {
        onSaved();
      }
      alert(
        `¡Bienvenido ${nuevoUsuario.displayName}! Conectado a Google Cloud y sincronizado.`,
      );
    } catch (v) {
      console.error("Error login Google:", v);
      alert(
        "Error al iniciar sesión con Google: " +
          (v.message || JSON.stringify(v)),
      );
    } finally {
      setConectando(false);
    }
  };
  const desconectarGoogle = () => {
    cerrarSesionGoogle().catch(() => {});
    setUsuario(null);
    setUsuarioSesion(null);
    limpiarSincronizacion();
    setSincronizado(false);
    localStorage.removeItem("ff_google_sync_active");
    localStorage.removeItem("ff_firebase_user_session");
    if (onSaved) {
      onSaved();
    }
  };
  const guardarUrl = async () => {
    if (!urlScript.trim().startsWith("http")) {
      return alert(
        "Ingresá una URL válida que comience con https://script.google.com/...",
      );
    }
    setUrlScript(urlScript.trim());
    if (onSaved) {
      onSaved();
    }
    if (
      window.confirm(`¡Planilla vinculada con éxito!

¿Querés recrear ahora tu planilla de Google Sheets con todos tus préstamos, gastos e ingresos de la App?`)
    ) {
      setRecreando(true);
      try {
        const resultado = await recrearPlanilla();
        alert(
          `¡Listo! Se recreó tu Google Sheet con ${resultado.totalPrestamos} préstamos, ${resultado.totalGastos} gastos y ${resultado.totalIngresos} ingresos.`,
        );
      } catch (v) {
        alert("Error recreando Google Sheet: " + v.message);
      } finally {
        setRecreando(false);
      }
    }
  };

  const copiarCodigo = () => {
    navigator.clipboard.writeText(codigoAppsScript);
    setCopiado(true);
    setTimeout(() => setCopiado(false), 2500);
  };
  const compartirInstrucciones = async () => {
    const titulo =
      "Instrucciones para Vincular Google Sheets a Finanzas Familiares";
    let texto = `Hola!

Acá tenés las instrucciones y enlaces para conectar tu Google Sheets con la app Finanzas Familiares:

`;
    texto += `1️⃣ Crear Planilla nueva en blanco:
👉 https://sheets.new

`;
    texto += `2️⃣ En la planilla, ir al menú superior: Extensiones > Apps Script
`;
    texto += `(Si estás en el celular desde Chrome, activá los 3 puntos > 'Sitio para computadoras')

`;
    texto += `3️⃣ Borrar lo que haya y pegar el siguiente código:

`;
    texto += `----------------------------------------
${codigoAppsScript}
----------------------------------------

`;
    texto += `4️⃣ Arriba a la derecha tocar: Implementar > Nueva implementación > Tipo: 'Aplicación Web'
`;
    texto += `   - Ejecutar como: 'Yo'
`;
    texto += `   - Quién tiene acceso: 'Cualquier persona' (o Anyone)

`;
    texto += `5️⃣ Copiar la URL de la aplicación web (/exec) y pegarla en Ajustes de la App.

Listo!`;
    try {
      await Share.share({
        title: titulo,
        text: texto,
        dialogTitle: "Enviar Instrucciones por Mail / WhatsApp...",
      });
    } catch {
      const I = `mailto:?subject=${encodeURIComponent(titulo)}&body=${encodeURIComponent(texto)}`;
      window.open(I, "_blank");
    }
  };
  return (
    <div className="modal-overlay">
      <div
        className="bottom-sheet"
        style={{
          maxWidth: "440px",
          textAlign: "center",
          maxHeight: "90vh",
          overflowY: "auto",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: "14px",
          }}
        >
          <h3
            style={{
              fontSize: "18px",
              fontWeight: 800,
            }}
          >
            ☁️ Nube y Respaldo
          </h3>
          <button
            onClick={onClose}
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
        <div
          style={{
            background: "rgba(255,255,255,0.05)",
            padding: "14px",
            borderRadius: "var(--radius-md)",
            border: "1px solid rgba(255,255,255,0.1)",
            textAlign: "center",
            marginBottom: "16px",
          }}
        >
          <div
            style={{
              fontSize: "11px",
              color: "#38bdf8",
              fontWeight: 800,
              textTransform: "uppercase",
              letterSpacing: "0.5px",
              marginBottom: "6px",
            }}
          >
            Opción 1 • Nube Automática (Recomendada)
          </div>
          {sincronizado ? (
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "8px",
                alignItems: "center",
              }}
            >
              <div
                style={{
                  width: "48px",
                  height: "48px",
                  borderRadius: "50%",
                  background: "rgba(34, 197, 94, 0.15)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: "24px",
                }}
              >
                ✅
              </div>
              <div>
                <h4
                  style={{
                    fontSize: "15px",
                    fontWeight: 800,
                    color: "#4ade80",
                  }}
                >
                  Respaldo Automático Activo
                </h4>
                <p
                  style={{
                    fontSize: "12px",
                    color: "var(--text-muted)",
                    marginTop: "2px",
                  }}
                >
                  {usuario?.displayName
                    ? `👤 ${usuario.displayName}`
                    : usuario?.email || "Cuenta de Google Conectada"}
                </p>
                <p
                  style={{
                    fontSize: "11px",
                    color: "#93c5fd",
                    marginTop: "2px",
                  }}
                >
                  Tus préstamos, ingresos y gastos se guardan en la nube en
                  tiempo real.
                </p>
              </div>
              <button
                onClick={desconectarGoogle}
                style={{
                  background: "none",
                  border: "none",
                  color: "#f87171",
                  fontSize: "11.5px",
                  fontWeight: 700,
                  cursor: "pointer",
                  marginTop: "4px",
                }}
              >
                Cerrar Sesión
              </button>
            </div>
          ) : (
            <div>
              <p
                style={{
                  fontSize: "12px",
                  color: "var(--text-muted)",
                  marginBottom: "10px",
                  lineHeight: 1.4,
                }}
              >
                Guardá todo automáticamente en la nube de Google con 1 solo
                toque.
              </p>
              <button
                onClick={conectarGoogle}
                disabled={conectando}
                style={{
                  width: "100%",
                  padding: "12px",
                  background: "#ffffff",
                  color: "#1f2937",
                  border: "none",
                  borderRadius: "var(--radius-sm)",
                  fontWeight: 800,
                  fontSize: "13.5px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "8px",
                  cursor: "pointer",
                  boxShadow: "0 2px 8px rgba(0,0,0,0.3)",
                }}
              >
                <svg width="18" height="18" viewBox="0 0 24 24">
                  <path
                    fill="#4285F4"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                  />
                </svg>
                {conectando ? "Conectando..." : "Conectar con Google (1 Toque)"}
              </button>
            </div>
          )}
        </div>
        <div
          style={{
            background: "rgba(255,255,255,0.03)",
            padding: "14px",
            borderRadius: "var(--radius-md)",
            border: "1px solid rgba(255,255,255,0.08)",
            textAlign: "left",
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <div>
              <div
                style={{
                  fontSize: "11px",
                  color: "#a855f7",
                  fontWeight: 800,
                  textTransform: "uppercase",
                }}
              >
                Opción 2 • Planilla Google Sheets (Excel)
              </div>
              <div
                style={{
                  fontSize: "12px",
                  color: "var(--text-muted)",
                  marginTop: "2px",
                }}
              >
                {urlScript ? "🟢 Conectado a Planilla" : "⚪ Sin conectar"}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setMostrarGuia(!mostrarGuia)}
              style={{
                background: "none",
                border: "none",
                color: "#38bdf8",
                fontSize: "12px",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              {mostrarGuia ? "Ocultar Guía ▲" : "Ver Guía y Pasos ▼"}
            </button>
          </div>
          {mostrarGuia && (
            <div
              style={{
                marginTop: "12px",
                paddingTop: "10px",
                borderTop: "1px dashed rgba(255,255,255,0.1)",
                display: "flex",
                flexDirection: "column",
                gap: "10px",
              }}
            >
              <button
                type="button"
                onClick={compartirInstrucciones}
                style={{
                  width: "100%",
                  padding: "11px",
                  background:
                    "linear-gradient(135deg, #7c3aed 0%, #6d28d9 100%)",
                  color: "#ffffff",
                  border: "none",
                  borderRadius: "var(--radius-sm)",
                  fontWeight: 800,
                  fontSize: "12.5px",
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "8px",
                  boxShadow: "0 3px 10px rgba(124, 58, 237, 0.3)",
                }}
              >
                <span>✉️</span> Mandarme Instrucciones por Mail / WhatsApp
              </button>
              <div
                style={{
                  fontSize: "11.5px",
                  color: "#e2e8f0",
                  lineHeight: 1.5,
                  marginTop: "4px",
                }}
              >
                <b>Pasos rápidos:</b>
                <ol
                  style={{
                    paddingLeft: "16px",
                    margin: "6px 0",
                    display: "flex",
                    flexDirection: "column",
                    gap: "4px",
                  }}
                >
                  <li>
                    Creá una planilla en{" "}
                    <a
                      href="https://sheets.new"
                      target="_blank"
                      rel="noreferrer"
                      style={{
                        color: "#38bdf8",
                      }}
                    >
                      sheets.new
                    </a>
                  </li>
                  <li>
                    Abrí <b>{"Extensiones > Apps Script"}</b>.
                  </li>
                  <li>
                    Pegá el código de abajo y tocá{" "}
                    <b>
                      {"Implementar > Nueva implementación > Aplicación Web"}
                    </b>
                    .
                  </li>
                  <li>Copiá la URL que te da Google y pegala acá abajo.</li>
                </ol>
              </div>
              <button
                type="button"
                onClick={copiarCodigo}
                style={{
                  padding: "9px",
                  background: copiado ? "#16a34a" : "#475569",
                  color: "#fff",
                  border: "none",
                  borderRadius: "var(--radius-sm)",
                  fontWeight: 700,
                  fontSize: "11.5px",
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "6px",
                }}
              >
                <span>📋</span>{" "}
                {copiado
                  ? "¡Código Copiado al Portapapeles!"
                  : "Copiar Código de Apps Script"}
              </button>
              <div
                style={{
                  marginTop: "4px",
                }}
              >
                <label
                  style={{
                    display: "block",
                    fontSize: "11px",
                    fontWeight: 700,
                    color: "var(--text-muted)",
                    marginBottom: "4px",
                  }}
                >
                  Pegá la URL de tu Google Apps Script (/exec):
                </label>
                <div
                  style={{
                    display: "flex",
                    gap: "6px",
                  }}
                >
                  <input
                    type="text"
                    placeholder="https://script.google.com/macros/s/.../exec"
                    value={urlScript}
                    onChange={(e) => setUrl(e.target.value)}
                    style={{
                      flex: 1,
                      padding: "8px",
                      borderRadius: "var(--radius-sm)",
                      fontSize: "11.5px",
                      background: "var(--bg-app)",
                      color: "#fff",
                      border: "1px solid var(--border)",
                    }}
                  />
                  <button
                    type="button"
                    onClick={guardarUrl}
                    style={{
                      padding: "8px 12px",
                      background: "#38bdf8",
                      color: "#0f172a",
                      border: "none",
                      borderRadius: "var(--radius-sm)",
                      fontWeight: 800,
                      fontSize: "11.5px",
                      cursor: "pointer",
                    }}
                  >
                    Guardar
                  </button>
                </div>
                {urlScript && (
                  <button
                    type="button"
                    onClick={() => {
                      setUrl("");
                      setUrlScript("");
                      alert("Planilla de Google Sheets desconectada.");
                      if (onSaved) {
                        onSaved();
                      }
                    }}
                    style={{
                      background: "none",
                      border: "none",
                      color: "#f87171",
                      fontSize: "11.5px",
                      fontWeight: 700,
                      cursor: "pointer",
                      marginTop: "6px",
                      textAlign: "left",
                      padding: 0,
                    }}
                  >
                    🗑️ Desconectar Planilla de Sheets
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
        <div
          style={{
            marginTop: "16px",
            display: "flex",
            flexDirection: "column",
            gap: "8px",
          }}
        >
          <button
            type="button"
            onClick={() => setMostrarManual(true)}
            style={{
              width: "100%",
              padding: "11px",
              background: "linear-gradient(135deg, #0284c7 0%, #0369a1 100%)",
              color: "#fff",
              border: "none",
              borderRadius: "var(--radius-sm)",
              fontWeight: 800,
              fontSize: "13px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "6px",
              cursor: "pointer",
              boxShadow: "0 2px 8px rgba(2, 132, 199, 0.3)",
            }}
          >
            <span>📖</span> Ver Manual Completo de Usuario
          </button>
          <button
            type="button"
            onClick={onClose}
            style={{
              width: "100%",
              padding: "10px",
              background: "#334155",
              color: "#fff",
              border: "none",
              borderRadius: "var(--radius-sm)",
              fontWeight: 700,
              fontSize: "13px",
              cursor: "pointer",
            }}
          >
            Listo / Cerrar
          </button>
        </div>
        {mostrarManual && (
          <ManualUsuario onClose={() => setMostrarManual(false)} />
        )}
      </div>
    </div>
  );
};

export default AjustesNube;
