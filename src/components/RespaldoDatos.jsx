import { useEffect, useState } from "react";
import { FileSpreadsheet } from "lucide-react";
import { restaurarRespaldo } from "../services/datos";
import { alCambiarNube, getEstadoNube } from "../services/nube";
import { compartirRespaldo, exportarExcel } from "../services/respaldo";

const TEXTO_NUBE = {
  celular:
    "Tus datos están solo en este celular. Conectá tu cuenta de Google para no perderlos.",
  conectando: "Conectando con Firebase…",
  reconectar: "La sesión venció. Volvé a conectar tu cuenta de Google.",
};

const RespaldoDatos = () => {
  const [nube, setNube] = useState(getEstadoNube());
  useEffect(() => alCambiarNube(() => setNube(getEstadoNube())), []);
  const compartir = (armar) =>
    armar().catch((error) => {
      // Cerrar el menú de compartir también llega como error.
      if (!/cancel/i.test(error.message)) {
        alert("No se pudo armar el archivo: " + error.message);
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
            : nube.familia
              ? "Todo está guardado en la cuenta familiar."
              : "Todo está guardado en tu cuenta.")}
      </p>
      <div className="dos-columnas">
        <button
          type="button"
          className="btn"
          onClick={() => compartir(compartirRespaldo)}
        >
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
      <button
        type="button"
        className="btn"
        onClick={() => compartir(exportarExcel)}
      >
        <FileSpreadsheet size={16} /> Exportar a Excel
      </button>
    </>
  );
};

export default RespaldoDatos;
