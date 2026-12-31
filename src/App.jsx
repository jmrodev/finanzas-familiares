import { useEffect, useState } from "react";
import { App as CapApp } from "@capacitor/app";
import {
  Fingerprint,
  HandCoins,
  House,
  Lock,
  Receipt,
  RefreshCw,
  Settings,
  Wallet,
} from "lucide-react";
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

const PESTANAS = [
  ["inicio", "Inicio", House],
  ["prestamos", "Préstamos", HandCoins],
  ["ingresos", "Ingresos", Wallet],
  ["gastos", "Gastos", Receipt],
];

function App() {
  const [bloqueada, setBloqueada] = useState(true);
  const [pestana, setPestana] = useState("inicio");
  const [destino, setDestino] = useState({});
  const [montosOcultos, setMontosOcultos] = useState(true);
  const [pendientes, setPendientes] = useState(0);
  const [sincronizando, setSincronizando] = useState(false);
  const [online, setOnline] = useState(navigator.onLine);
  const [nube, setNube] = useState(getEstadoNube());
  const [mostrarAjustes, setMostrarAjustes] = useState(false);
  const [refreshKey, setRefreshKey] = useState(Date.now());
  // `destino` le dice a Préstamos qué préstamo abrir o si empezar uno nuevo.
  const irA = (nueva, nuevoDestino = {}) => {
    setDestino(nuevoDestino);
    setPestana(nueva);
    refrescar();
    window.scrollTo(0, 0);
  };
  const bloquear = () => {
    setMontosOcultos(true);
    setBloqueada(true);
  };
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
        temporizador = setTimeout(bloquear, 60000);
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
      <div className="bloqueo">
        <div className="bloqueo-icono">
          <Lock size={34} />
        </div>
        <h1>Finanzas Familiares</h1>
        <p>La app está bloqueada para proteger tus cuentas.</p>
        <button className="btn btn-principal" onClick={desbloquear}>
          <Fingerprint size={20} /> Desbloquear
        </button>
      </div>
    );
  }
  const sinNube =
    !!nube.error || ["reconectar", "otra-cuenta"].includes(nube.modo);
  const estado = [
    nube.modo === "celular"
      ? "Solo en este celular"
      : sinNube
        ? "Sin guardar en la nube"
        : pendientes > 0 || nube.modo === "conectando"
          ? "Guardando en la nube"
          : "Todo guardado",
    !online && "sin internet",
  ]
    .filter(Boolean)
    .join(", ");
  return (
    <div className="app">
      <header className="encabezado">
        <div>
          <h1>Finanzas Familiares</h1>
          <p className={!online || sinNube ? "atencion" : ""}>
            {sincronizando ? "Sincronizando..." : estado}
          </p>
        </div>
        <button
          className="btn-icono"
          onClick={sincronizar}
          disabled={sincronizando}
          aria-label="Refrescar y sincronizar"
        >
          <RefreshCw size={20} className={sincronizando ? "girando" : ""} />
        </button>
        <button
          className="btn-icono"
          onClick={bloquear}
          aria-label="Bloquear la app"
        >
          <Lock size={20} />
        </button>
        <button
          className="btn-icono"
          onClick={() => setMostrarAjustes(true)}
          aria-label="Ajustes"
        >
          <Settings size={20} />
        </button>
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
      <main>
        {pestana === "inicio" && (
          <PanelResumen
            refreshKey={refreshKey}
            oculto={montosOcultos}
            onAlternarPrivacidad={() => setMontosOcultos((previo) => !previo)}
            onVerPrestamo={(prestamoId) => irA("prestamos", { prestamoId })}
            onNuevoPrestamo={() => irA("prestamos", { nuevo: true })}
          />
        )}
        {pestana === "prestamos" && (
          <Prestamos
            destino={destino}
            refreshKey={refreshKey}
            onDataChanged={refrescar}
          />
        )}
        {pestana === "ingresos" && (
          <Ingresos refreshKey={refreshKey} onDataChanged={refrescar} />
        )}
        {pestana === "gastos" && (
          <Gastos refreshKey={refreshKey} onDataChanged={refrescar} />
        )}
      </main>
      <nav className="pestanas">
        {PESTANAS.map(([clave, nombre, Icono]) => (
          <button
            key={clave}
            aria-current={pestana === clave ? "page" : undefined}
            onClick={() => irA(clave)}
          >
            <Icono size={22} />
            {nombre}
          </button>
        ))}
      </nav>
    </div>
  );
}

export default App;
