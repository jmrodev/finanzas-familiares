import { useState } from "react";
import { BookOpen, CircleCheck, LogOut } from "lucide-react";
import { getUsuarioSesion, setUsuarioSesion } from "../services/firebase";
import {
  estaSincronizado,
  limpiarSincronizacion,
  iniciarSesionGoogle,
  cerrarSesionGoogle,
} from "../services/googleAuth";
import { Hoja } from "./comunes";
import { AjusteAvisos } from "./PreguntaAvisos";
import ConexionIa from "./ConexionIa";
import CuentaFamiliar from "./CuentaFamiliar";
import RespaldoDatos from "./RespaldoDatos";
import ManualUsuario from "./ManualUsuario";

const AjustesNube = ({ onClose, onSaved }) => {
  const [usuario, setUsuario] = useState(getUsuarioSesion());
  const [sincronizado, setSincronizado] = useState(estaSincronizado());
  const [conectando, setConectando] = useState(false);
  const [mostrarManual, setMostrarManual] = useState(false);
  const conectarGoogle = async () => {
    setConectando(true);
    try {
      const nuevoUsuario = await iniciarSesionGoogle();
      setUsuario(nuevoUsuario);
      setUsuarioSesion(nuevoUsuario);
      setSincronizado(true);
      if (onSaved) {
        onSaved();
      }
      alert(
        `¡Bienvenido ${nuevoUsuario.displayName}! Tus datos se están uniendo con los de la nube.`,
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
  return (
    <>
      <Hoja titulo="Ajustes" onClose={onClose}>
        <section className="ajuste">
          <h3>Tus datos</h3>
          {sincronizado ? (
            <>
              <p className="ajuste-estado">
                <CircleCheck size={18} />
                {usuario?.displayName ||
                  usuario?.email ||
                  "Cuenta de Google conectada"}
              </p>
              <button className="btn" onClick={desconectarGoogle}>
                <LogOut size={16} /> Cerrar sesión
              </button>
            </>
          ) : (
            <>
              <button
                className="btn btn-google btn-grande"
                onClick={conectarGoogle}
                disabled={conectando}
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
                {conectando ? "Conectando..." : "Conectar con Google"}
              </button>
            </>
          )}
          <RespaldoDatos />
        </section>

        <CuentaFamiliar />

        <ConexionIa />

        <AjusteAvisos onCambio={() => onSaved?.()} />

        <section className="ajuste">
          <h3>Ayuda</h3>
          <button
            type="button"
            className="btn"
            onClick={() => setMostrarManual(true)}
          >
            <BookOpen size={16} /> Ver el manual
          </button>
        </section>
      </Hoja>
      {mostrarManual && (
        <ManualUsuario onClose={() => setMostrarManual(false)} />
      )}
    </>
  );
};

export default AjustesNube;
