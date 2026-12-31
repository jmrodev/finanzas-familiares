import { useEffect, useRef, useState } from "react";
import { App as CapApp } from "@capacitor/app";
import {
  Fingerprint,
  HandCoins,
  House,
  Lock,
  Plus,
  Receipt,
  RefreshCw,
  Settings,
  Wallet,
} from "lucide-react";
import {
  getColaPendiente,
  sincronizarCola,
  alCambiarDatos,
  leerRegistros,
  leerConfig,
} from "./services/datos";
import { alCambiarNube, getEstadoNube } from "./services/nube";
import { programarAvisos } from "./services/avisos";
import { confirmarConHuella } from "./services/biometria";
import { escucharFotoRecuperada, tomarBorrador } from "./services/borrador";
import PanelResumen from "./components/PanelResumen";
import Prestamos from "./components/Prestamos";
import Gastos from "./components/Gastos";
import Ingresos from "./components/Ingresos";
import FormularioGasto from "./components/FormularioGasto";
import ControlDescuentos from "./components/ControlDescuentos";
import AjustesNube from "./components/AjustesNube";

const PESTANAS = [
  ["inicio", "Inicio", House],
  ["prestamos", "Préstamos", HandCoins],
  ["ingresos", "Ingresos", Wallet],
  ["gastos", "Gastos", Receipt],
];

const DURACION_AVISO = 7000;

function App() {
  const [bloqueada, setBloqueada] = useState(true);
  // Las pantallas se arman recién con el primer desbloqueo.
  const [abierta, setAbierta] = useState(false);
  const [pestana, setPestana] = useState("inicio");
  const [destino, setDestino] = useState({});
  const [montosOcultos, setMontosOcultos] = useState(true);
  const [pendientes, setPendientes] = useState(0);
  const [sincronizando, setSincronizando] = useState(false);
  const [online, setOnline] = useState(navigator.onLine);
  const [nube, setNube] = useState(getEstadoNube());
  const [mostrarAjustes, setMostrarAjustes] = useState(false);
  const [refreshKey, setRefreshKey] = useState(Date.now());
  // null, {} para un gasto nuevo, un gasto fijo por anotar o { borrador }.
  const [cargandoGasto, setCargandoGasto] = useState(null);
  // null, o { mes, persona } con lo que se quiere ver (puede ir vacío).
  const [descuentos, setDescuentos] = useState(null);
  const [aviso, setAviso] = useState(null);
  const temporizadorAviso = useRef(null);
  // Mensaje breve abajo. Con `deshacer` muestra el botón para volver atrás; sin
  // texto, saca el que esté.
  const avisar = (texto, deshacer) => {
    clearTimeout(temporizadorAviso.current);
    setAviso(texto ? { texto, deshacer } : null);
    if (texto) {
      temporizadorAviso.current = setTimeout(
        () => setAviso(null),
        DURACION_AVISO,
      );
    }
  };
  const deshacer = async () => {
    const { deshacer: volverAtras } = aviso;
    avisar(null);
    try {
      await volverAtras();
      avisar("Listo, quedó como antes");
    } catch (error) {
      alert("No se pudo deshacer: " + error.message);
    }
    refrescar();
  };
  // `destino` le dice a Préstamos qué abrir: un préstamo, uno nuevo o un filtro.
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
    actualizarPendientes();
    refrescar();
    setSincronizando(false);
  };
  const desbloquear = async () => {
    if (await confirmarConHuella("desbloquear Finanzas Familiares")) {
      setBloqueada(false);
      setAbierta(true);
    }
  };
  useEffect(() => {
    desbloquear();
    escucharFotoRecuperada();
    tomarBorrador()
      .then((borrador) => borrador && setCargandoGasto({ borrador }))
      .catch((error) => console.warn("Gasto a medio cargar:", error));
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
  useEffect(() => {
    Promise.all([
      leerRegistros("Prestamos"),
      leerRegistros("Gastos"),
      leerConfig(),
    ]).then(
      (datos) => programarAvisos(...datos),
      () => {},
    );
  }, [refreshKey]);
  const bloqueo = bloqueada && (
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
  if (!abierta) {
    return bloqueo;
  }
  const sinNube =
    !!nube.error ||
    ["reconectar", "otra-cuenta", "fuera-de-familia"].includes(nube.modo);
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
  // Bloqueada, la app queda escondida y no se desarma: al desbloquear sigue lo que
  // se estaba cargando.
  return (
    <>
      {bloqueo}
      <div className="app" hidden={bloqueada}>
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
              onVerPrestamos={(filtro) => irA("prestamos", { filtro })}
              onAvisosCambiados={refrescar}
              onAnotarFijo={setCargandoGasto}
              onDataChanged={refrescar}
              onVerDescuentos={setDescuentos}
              onNuevoPrestamo={() => irA("prestamos", { nuevo: true })}
            />
          )}
          {pestana === "prestamos" && (
            <Prestamos
              destino={destino}
              refreshKey={refreshKey}
              onDataChanged={refrescar}
              onAviso={avisar}
            />
          )}
          {pestana === "ingresos" && (
            <Ingresos
              refreshKey={refreshKey}
              onVerDescuentos={setDescuentos}
              onDataChanged={refrescar}
              onAviso={avisar}
            />
          )}
          {pestana === "gastos" && (
            <Gastos
              refreshKey={refreshKey}
              onVerDescuentos={() => setDescuentos({})}
              onDataChanged={refrescar}
              onAviso={avisar}
            />
          )}
        </main>
        {aviso ? (
          <div className="aviso" role="status">
            <span>{aviso.texto}</span>
            {aviso.deshacer && <button onClick={deshacer}>Deshacer</button>}
          </div>
        ) : (
          <button className="boton-gasto" onClick={() => setCargandoGasto({})}>
            <Plus size={22} /> Gasto
          </button>
        )}
        {cargandoGasto && (
          <FormularioGasto
            borrador={cargandoGasto.borrador}
            gasto={cargandoGasto.borrador?.gasto}
            pendiente={
              cargandoGasto.borrador?.pendiente ||
              (cargandoGasto.fijo && cargandoGasto)
            }
            onClose={() => setCargandoGasto(null)}
            onGuardado={(tope) => {
              setCargandoGasto(null);
              avisar(["Gasto guardado", tope].filter(Boolean).join(". "));
              refrescar();
            }}
            onOmitido={(deshacer) => {
              setCargandoGasto(null);
              avisar("Listo, este mes no se anota", deshacer);
              refrescar();
            }}
          />
        )}
        {descuentos && (
          <ControlDescuentos
            inicial={descuentos}
            refreshKey={refreshKey}
            onDataChanged={refrescar}
            onClose={() => setDescuentos(null)}
          />
        )}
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
    </>
  );
}

export default App;
