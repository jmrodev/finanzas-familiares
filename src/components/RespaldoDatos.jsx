import { useEffect, useState } from "react";
import { restaurarRespaldo } from "../services/datos";
import { alCambiarNube, getEstadoNube } from "../services/nube";
import { getEstadoPlanilla } from "../services/planilla";
import { compartirRespaldo } from "../services/respaldo";

const TEXTO_NUBE = {
  celular:
    "Tus datos están solo en este celular. Conectá tu cuenta de Google para no perderlos.",
  conectando: "Conectando con Firebase…",
  reconectar: "La sesión venció. Volvé a conectar tu cuenta de Google.",
};

const botonStyle = {
  flex: 1,
  padding: "10px",
  background: "#334155",
  color: "#fff",
  border: "none",
  borderRadius: "var(--radius-sm)",
  fontWeight: 700,
  fontSize: "12.5px",
  cursor: "pointer",
  textAlign: "center",
};

const RespaldoDatos = () => {
  const [nube, setNube] = useState(getEstadoNube());
  const planilla = getEstadoPlanilla();
  useEffect(() => alCambiarNube(() => setNube(getEstadoNube())), []);
  const guardarArchivo = () =>
    compartirRespaldo().catch((error) => {
      // Cerrar el menú de compartir también llega como error.
      if (!/cancel/i.test(error.message)) {
        alert("No se pudo guardar el respaldo: " + error.message);
      }
    });
  const restaurar = async (e) => {
    const archivo = e.target.files[0];
    e.target.value = "";
    if (!archivo) return;
    try {
      const { agregados, distintos } = await restaurarRespaldo(
        await archivo.text(),
      );
      alert(
        `Se agregaron ${agregados} registros.` +
          (distintos > 0
            ? ` ${distintos} tenían dos versiones: quedó una y la otra se guarda en el próximo respaldo.`
            : ""),
      );
    } catch (error) {
      alert("No se pudo restaurar: " + error.message);
    }
  };
  return (
    <div
      style={{
        marginTop: "16px",
        padding: "14px",
        borderRadius: "var(--radius-md)",
        border: "1px solid rgba(255,255,255,0.08)",
        textAlign: "left",
        fontSize: "12px",
        color: "var(--text-muted)",
        lineHeight: 1.5,
      }}
    >
      <p>
        {nube.error ||
          TEXTO_NUBE[nube.modo] ||
          (nube.pendientes > 0
            ? `Faltan subir ${nube.pendientes} registros.`
            : "Todo está guardado en tu cuenta.")}
      </p>
      {planilla.conectada && (
        <p style={{ marginTop: "6px" }}>
          Planilla:{" "}
          {planilla.error ||
            (planilla.ultimaVez
              ? `copiada el ${new Date(planilla.ultimaVez).toLocaleString("es-AR")}`
              : "todavía no se copió")}
        </p>
      )}
      <div style={{ display: "flex", gap: "8px", marginTop: "12px" }}>
        <button type="button" onClick={guardarArchivo} style={botonStyle}>
          Guardar respaldo
        </button>
        <label style={botonStyle}>
          Restaurar respaldo
          <input
            type="file"
            accept=".json,application/json,text/plain"
            onChange={restaurar}
            style={{ display: "none" }}
          />
        </label>
      </div>
    </div>
  );
};

export default RespaldoDatos;
