import { useState } from "react";
import { CircleCheck, Copy, Sparkles } from "lucide-react";
import { activarIa, iaActiva, probarIa } from "../services/ia";
import { textoDeError } from "../utils/ticket";

export const AVISO_IA =
  "La foto se manda a Google para que Gemini, su IA, la lea. En el plan gratis, Google puede usarla para mejorar sus productos y puede verla una persona. No se manda ningún otro dato de la app.";

const ConexionIa = () => {
  const [activa, setActiva] = useState(iaActiva());
  // null, "probando" o { bien, texto }.
  const [prueba, setPrueba] = useState(null);
  const [copiado, setCopiado] = useState(false);
  const copiarDetalle = async () => {
    try {
      await navigator.clipboard.writeText(prueba.detalle);
      setCopiado(true);
    } catch {
      alert("No se pudo copiar. Podés mantener apretado el texto.");
    }
  };
  const alternar = () => {
    activarIa(!activa);
    setActiva(!activa);
    setPrueba(null);
  };
  const probar = async () => {
    setPrueba("probando");
    setCopiado(false);
    try {
      await probarIa();
      setPrueba({ bien: true, texto: "Funciona. Ya podés leer tickets." });
    } catch (error) {
      console.warn("Prueba de la IA:", error);
      setPrueba({ texto: textoDeError(error), detalle: error?.message });
    }
  };
  return (
    <section className="ajuste">
      <h3>Leer tickets con IA</h3>
      {activa && (
        <p className="ajuste-estado">
          <CircleCheck size={18} /> Activada en este celular
        </p>
      )}
      <p className="nota">
        {!activa && "Completa el gasto con una foto del ticket. "}
        {AVISO_IA}
      </p>
      {activa ? (
        <div className="dos-columnas">
          <button
            type="button"
            className="btn"
            onClick={probar}
            disabled={prueba === "probando"}
          >
            {prueba === "probando" ? "Probando..." : "Probar conexión"}
          </button>
          <button type="button" className="btn" onClick={alternar}>
            Desactivar
          </button>
        </div>
      ) : (
        <button type="button" className="btn" onClick={alternar}>
          <Sparkles size={16} /> Activar
        </button>
      )}
      {prueba?.texto && (
        <div role="status">
          <p className={prueba.bien ? "ajuste-estado" : "prueba-fallo"}>
            {prueba.texto}
          </p>
          {prueba.detalle && (
            <div className="prueba-detalle">
              <p>{prueba.detalle}</p>
              <button type="button" className="btn" onClick={copiarDetalle}>
                <Copy size={16} /> {copiado ? "Copiado" : "Copiar detalle"}
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
};

export default ConexionIa;
