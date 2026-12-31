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
    <>
      <p className="nota">
        {nube.error ||
          TEXTO_NUBE[nube.modo] ||
          (nube.pendientes > 0
            ? `Faltan subir ${nube.pendientes} registros.`
            : "Todo está guardado en tu cuenta.")}
      </p>
      {planilla.conectada && (
        <p className="nota">
          Planilla:{" "}
          {planilla.error ||
            (planilla.ultimaVez
              ? `copiada el ${new Date(planilla.ultimaVez).toLocaleString("es-AR")}`
              : "todavía no se copió")}
        </p>
      )}
      <div className="dos-columnas">
        <button type="button" className="btn" onClick={guardarArchivo}>
          Guardar respaldo
        </button>
        <label className="btn btn-archivo">
          Restaurar respaldo
          <input
            type="file"
            accept=".json,application/json,text/plain"
            onChange={restaurar}
          />
        </label>
      </div>
    </>
  );
};

export default RespaldoDatos;
