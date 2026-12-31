import { useEffect, useState } from "react";
import { App as CapApp } from "@capacitor/app";
import {
  getColaPendiente,
  sincronizarCola,
  refrescarPlanilla,
  alCambiarDatos,
} from "./services/datos";
import { alCambiarNube, getEstadoNube } from "./services/nube";
import { confirmarConHuella } from "./services/biometria";
import PanelResumen from "./components/PanelResumen";
import Prestamos from "./components/Prestamos";
import Gastos from "./components/Gastos";
import Ingresos from "./components/Ingresos";
import AjustesNube from "./components/AjustesNube";

function App() {
  const [bloqueada, setBloqueada] = useState(true);
  const [pestana, setPestana] = useState("prestamos");
  const [pendientes, setPendientes] = useState(0);
  const [sincronizando, setSincronizando] = useState(false);
  const [online, setOnline] = useState(navigator.onLine);
  const [nube, setNube] = useState(getEstadoNube());
  const [mostrarAjustes, setMostrarAjustes] = useState(false);
  const [refreshKey, setRefreshKey] = useState(Date.now());
  const refrescar = () => {
    setRefreshKey(Date.now());
  };
  const actualizarPendientes = () => {
    const cola = getColaPendiente();
    setPendientes(cola.length);
  };
  const sincronizar = async () => {
    setSincronizando(true);
    await sincronizarCola();
    await refrescarPlanilla();
    actualizarPendientes();
    refrescar();
    setSincronizando(false);
  };
  const desbloquear = async () => {
    if (await confirmarConHuella("desbloquear Finanzas Familiares")) {
      setBloqueada(false);
    }
  };
  useEffect(() => {
    desbloquear();
    let temporizador = null;
    CapApp.addListener("appStateChange", ({ isActive }) => {
      if (isActive) {
        if (temporizador) {
          clearTimeout(temporizador);
          temporizador = null;
        }
      } else {
        temporizador = setTimeout(() => {
          setBloqueada(true);
        }, 60000);
      }
    });
    actualizarPendientes();
    const dejarDeEscuchar = [
      alCambiarDatos(refrescar),
      alCambiarNube(() => {
        setNube(getEstadoNube());
        actualizarPendientes();
      }),
    ];
    const alConectar = () => {
      setOnline(true);
      sincronizar();
    };
    const alDesconectar = () => setOnline(false);
    window.addEventListener("online", alConectar);
    window.addEventListener("offline", alDesconectar);
    const intervalo = setInterval(() => {
      actualizarPendientes();
      if (navigator.onLine) {
        sincronizarCola().then(() => {
          actualizarPendientes();
        });
      }
    }, 15000);
    return () => {
      dejarDeEscuchar.forEach((dejar) => dejar());
      window.removeEventListener("online", alConectar);
      window.removeEventListener("offline", alDesconectar);
      clearInterval(intervalo);
    };
  }, []);
  if (bloqueada) {
    return (
      <div
        style={{
          maxWidth: "480px",
          margin: "0 auto",
          minHeight: "100vh",
          background: "var(--bg-app)",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          padding: "24px",
          textAlign: "center",
        }}
      >
        <div
          style={{
            width: "84px",
            height: "84px",
            borderRadius: "50%",
            background: "rgba(59, 130, 246, 0.15)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: "40px",
            marginBottom: "20px",
            boxShadow: "0 0 24px rgba(59, 130, 246, 0.3)",
          }}
        >
          🔐
        </div>
        <h2
          style={{
            fontSize: "22px",
            fontWeight: 800,
            color: "#fff",
            letterSpacing: "-0.3px",
          }}
        >
          Finanzas Familiares
        </h2>
        <p
          style={{
            fontSize: "13.5px",
            color: "var(--text-muted)",
            marginTop: "8px",
            maxWidth: "280px",
            lineHeight: 1.5,
          }}
        >
          Aplicación bloqueada por privacidad para proteger tus cuentas.
        </p>
        <button
          onClick={desbloquear}
          style={{
            marginTop: "32px",
            width: "100%",
            maxWidth: "300px",
            padding: "14px",
            background: "linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)",
            color: "#fff",
            border: "none",
            borderRadius: "var(--radius-md)",
            fontWeight: 800,
            fontSize: "15px",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "10px",
            cursor: "pointer",
            boxShadow: "0 4px 16px rgba(37, 99, 235, 0.4)",
          }}
        >
          <span
            style={{
              fontSize: "20px",
            }}
          >
            👆
          </span>{" "}
          Desbloquear con Huella
        </button>
      </div>
    );
  } else {
    return (
      <div
        style={{
          maxWidth: "480px",
          margin: "0 auto",
          minHeight: "100vh",
          background: "var(--bg-app)",
          display: "flex",
          flexDirection: "column",
          paddingTop: "calc(var(--sat) + 12px)",
          paddingBottom: "calc(var(--sab) + 75px)",
        }}
      >
        <header
          style={{
            padding: "12px 16px",
            background: "var(--bg-app)",
            position: "sticky",
            top: 0,
            zIndex: 10,
            borderBottom: "1px solid var(--border)",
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
              <h1
                style={{
                  fontSize: "20px",
                  fontWeight: 800,
                  color: "#ffffff",
                  letterSpacing: "-0.3px",
                }}
              >
                📱 Finanzas Familiares
              </h1>
              <p
                style={{
                  fontSize: "12px",
                  color: "var(--text-muted)",
                  marginTop: "2px",
                }}
              >
                {nube.modo === "celular"
                  ? "💾 Solo en este celular"
                  : nube.error || nube.modo === "reconectar"
                    ? "⚠️ Sin guardar en la nube"
                    : pendientes > 0 || nube.modo === "conectando"
                      ? "☁️ Guardando…"
                      : "☁️ Todo guardado"}{" "}
                • {online ? "🟢 Online" : "🔴 Offline"}
              </p>
            </div>
            <div
              style={{
                display: "flex",
                gap: "8px",
                alignItems: "center",
              }}
            >
              {pendientes > 0 && (
                <button
                  onClick={sincronizar}
                  disabled={sincronizando}
                  style={{
                    background: "#d97706",
                    color: "#fff",
                    border: "none",
                    padding: "6px 10px",
                    borderRadius: "var(--radius-sm)",
                    fontSize: "11px",
                    fontWeight: 800,
                    cursor: "pointer",
                  }}
                >
                  🔄 {sincronizando ? "..." : `${pendientes}`}
                </button>
              )}
              <button
                onClick={sincronizar}
                disabled={sincronizando}
                style={{
                  background: "#0284c7",
                  color: "#fff",
                  border: "none",
                  padding: "8px 10px",
                  borderRadius: "var(--radius-sm)",
                  fontSize: "13px",
                  fontWeight: 700,
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  gap: "4px",
                }}
                title="Refrescar y Sincronizar con la Nube / Sheets"
              >
                <span>{sincronizando ? "⏳" : "🔄"}</span>
                <span
                  style={{
                    fontSize: "11px",
                  }}
                >
                  {sincronizando ? "Sincronizando..." : "Refrescar"}
                </span>
              </button>
              <button
                onClick={() => setBloqueada(true)}
                style={{
                  background: "#1e293b",
                  color: "#93c5fd",
                  border: "1px solid #334155",
                  padding: "8px 10px",
                  borderRadius: "var(--radius-sm)",
                  fontSize: "14px",
                  cursor: "pointer",
                }}
                title="Bloquear App ahora"
              >
                🔒
              </button>
              <button
                onClick={() => setMostrarAjustes(true)}
                style={{
                  background: "#334155",
                  color: "#fff",
                  border: "none",
                  padding: "8px 10px",
                  borderRadius: "var(--radius-sm)",
                  fontSize: "14px",
                  cursor: "pointer",
                }}
                title="Ajustes y Nube"
              >
                ⚙️
              </button>
            </div>
          </div>
        </header>
        {mostrarAjustes && (
          <AjustesNube
            onClose={() => setMostrarAjustes(false)}
            onSaved={() => {
              actualizarPendientes();
              refrescar();
            }}
          />
        )}
        <main
          style={{
            padding: "16px",
            flex: 1,
          }}
        >
          <PanelResumen refreshKey={refreshKey} />
          {pestana === "prestamos" && (
            <Prestamos refreshKey={refreshKey} onDataChanged={refrescar} />
          )}
          {pestana === "ingresos" && (
            <Ingresos refreshKey={refreshKey} onDataChanged={refrescar} />
          )}
          {pestana === "gastos" && (
            <Gastos refreshKey={refreshKey} onDataChanged={refrescar} />
          )}
        </main>
        <nav
          style={{
            position: "fixed",
            bottom: 0,
            left: 0,
            right: 0,
            maxWidth: "480px",
            margin: "0 auto",
            minHeight: "65px",
            paddingBottom: "calc(var(--sab) + 4px)",
            background: "var(--bg-card)",
            borderTop: "1px solid var(--border)",
            display: "grid",
            gridTemplateColumns: "1fr 1fr 1fr",
            alignItems: "center",
            zIndex: 50,
          }}
        >
          <button
            onClick={() => {
              setPestana("prestamos");
              refrescar();
            }}
            style={{
              background: "none",
              border: "none",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: "4px",
              color:
                pestana === "prestamos"
                  ? "var(--primary)"
                  : "var(--text-muted)",
              fontWeight: 700,
              fontSize: "11px",
              cursor: "pointer",
            }}
          >
            <span
              style={{
                fontSize: "18px",
              }}
            >
              🤝
            </span>
            Préstamos
          </button>
          <button
            onClick={() => {
              setPestana("ingresos");
              refrescar();
            }}
            style={{
              background: "none",
              border: "none",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: "4px",
              color: pestana === "ingresos" ? "#4ade80" : "var(--text-muted)",
              fontWeight: 700,
              fontSize: "11px",
              cursor: "pointer",
            }}
          >
            <span
              style={{
                fontSize: "18px",
              }}
            >
              💰
            </span>
            Ingresos
          </button>
          <button
            onClick={() => {
              setPestana("gastos");
              refrescar();
            }}
            style={{
              background: "none",
              border: "none",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: "4px",
              color: pestana === "gastos" ? "#f87171" : "var(--text-muted)",
              fontWeight: 700,
              fontSize: "11px",
              cursor: "pointer",
            }}
          >
            <span
              style={{
                fontSize: "18px",
              }}
            >
              💸
            </span>
            Gastos
          </button>
        </nav>
      </div>
    );
  }
}

export default App;
