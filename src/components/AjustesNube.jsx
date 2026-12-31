import { useState } from "react";
import {
  BookOpen,
  Check,
  CircleCheck,
  Copy,
  LogOut,
  Share2,
  Unlink,
} from "lucide-react";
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
import { Campo, Hoja } from "./comunes";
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
  const desconectarPlanilla = () => {
    setUrl("");
    setUrlScript("");
    alert("Planilla de Google Sheets desconectada.");
    if (onSaved) {
      onSaved();
    }
  };
  return (
    <>
      <Hoja titulo="Ajustes" onClose={onClose}>
        <section className="ajuste">
          <h3>Respaldo en la nube</h3>
          {sincronizado ? (
            <>
              <p className="ajuste-estado">
                <CircleCheck size={18} />
                {usuario?.displayName ||
                  usuario?.email ||
                  "Cuenta de Google conectada"}
              </p>
              <p className="nota">
                Tus préstamos, ingresos y gastos se guardan solos en la nube.
              </p>
              <button className="btn" onClick={desconectarGoogle}>
                <LogOut size={16} /> Cerrar sesión
              </button>
            </>
          ) : (
            <>
              <p className="nota">
                Conectá tu cuenta de Google para no perder tus datos si cambiás
                o perdés el celular.
              </p>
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
        </section>

        <section className="ajuste">
          <h3>Planilla de Google Sheets</h3>
          <p className="nota">
            {urlScript
              ? "Hay una planilla vinculada."
              : "Opcional: copiá tus registros en una planilla tuya."}
          </p>
          <button
            type="button"
            className="btn"
            aria-expanded={mostrarGuia}
            onClick={() => setMostrarGuia(!mostrarGuia)}
          >
            {mostrarGuia ? "Ocultar pasos" : "Ver pasos y configurar"}
          </button>
          {mostrarGuia && (
            <div className="formulario">
              <ol className="guia">
                <li>
                  Creá una planilla en{" "}
                  <a href="https://sheets.new" target="_blank" rel="noreferrer">
                    sheets.new
                  </a>
                  .
                </li>
                <li>
                  Abrí <b>{"Extensiones > Apps Script"}</b>.
                </li>
                <li>
                  Pegá el código y tocá{" "}
                  <b>{"Implementar > Nueva implementación > Aplicación web"}</b>
                  .
                </li>
                <li>Copiá la URL que te da Google y pegala acá abajo.</li>
              </ol>
              <button type="button" className="btn" onClick={copiarCodigo}>
                {copiado ? <Check size={16} /> : <Copy size={16} />}
                {copiado ? "Código copiado" : "Copiar código"}
              </button>
              <button
                type="button"
                className="btn"
                onClick={compartirInstrucciones}
              >
                <Share2 size={16} /> Mandarme los pasos
              </button>
              <Campo etiqueta="URL de Apps Script (termina en /exec)">
                <input
                  type="url"
                  placeholder="https://script.google.com/..."
                  value={urlScript}
                  onChange={(e) => setUrl(e.target.value)}
                />
              </Campo>
              <button
                type="button"
                className="btn btn-principal"
                onClick={guardarUrl}
                disabled={recreando}
              >
                {recreando ? "Enviando datos..." : "Guardar planilla"}
              </button>
              {urlScript && (
                <button
                  type="button"
                  className="btn btn-peligro"
                  onClick={desconectarPlanilla}
                >
                  <Unlink size={16} /> Desconectar planilla
                </button>
              )}
            </div>
          )}
        </section>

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
