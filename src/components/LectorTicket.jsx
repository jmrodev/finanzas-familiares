import { useEffect, useRef, useState } from "react";
import { CameraSource } from "@capacitor/camera";
import { Camera as CameraIcon, Images, Sparkles } from "lucide-react";
import { activarIa, iaActiva, leerTicket } from "../services/ia";
import { textoDeError, textoLectura } from "../utils/ticket";
import { AVISO_IA } from "./ConexionIa";

// Completa un gasto nuevo con la foto del ticket. `sacarFoto` la adjunta al
// gasto y la devuelve; `onLectura` recibe lo que se pudo leer. `fotoRecuperada`
// ya está adjunta y falta leerla.
const LectorTicket = ({ sacarFoto, fotoRecuperada, onLectura }) => {
  // null, "permiso", "elegir" o "leyendo".
  const [paso, setPaso] = useState(null);
  const [mensaje, setMensaje] = useState(null);
  const cancelar = useRef(null);
  useEffect(() => () => cancelar.current?.abort(), []);
  const elegir = async (origen) => {
    setMensaje(null);
    const foto = await sacarFoto(origen);
    if (foto) await leer(foto);
  };
  const leer = async (foto) => {
    const control = new AbortController();
    cancelar.current = control;
    setPaso("leyendo");
    let texto;
    try {
      const lectura = await leerTicket(foto, control.signal);
      if (control.signal.aborted) return;
      if (lectura) onLectura(lectura);
      texto = lectura
        ? textoLectura(lectura)
        : "No parece un ticket, o no se lee bien. Probá con otra foto o cargalo a mano.";
    } catch (error) {
      if (control.signal.aborted) return;
      console.warn("Lectura del ticket:", error);
      texto = `${textoDeError(error)} La foto quedó adjunta y podés cargar el gasto a mano.`;
    }
    setMensaje(texto);
    setPaso(null);
  };
  useEffect(() => {
    if (fotoRecuperada) leer(fotoRecuperada);
  }, [fotoRecuperada]);
  return (
    <div className="lector">
      {paso === "permiso" ? (
        <>
          <p className="nota">{AVISO_IA}</p>
          <div className="dos-columnas">
            <button type="button" className="btn" onClick={() => setPaso(null)}>
              Ahora no
            </button>
            <button
              type="button"
              className="btn btn-principal"
              onClick={() => {
                activarIa(true);
                setPaso("elegir");
              }}
            >
              Activar
            </button>
          </div>
        </>
      ) : paso === "elegir" ? (
        <>
          <div className="dos-columnas">
            <button
              type="button"
              className="btn"
              onClick={() => elegir(CameraSource.Camera)}
            >
              <CameraIcon size={18} /> Sacar foto
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => elegir(CameraSource.Photos)}
            >
              <Images size={18} /> Galería
            </button>
          </div>
          <small>Que se vean el comercio, la fecha y el total.</small>
        </>
      ) : (
        <button
          type="button"
          className="btn"
          disabled={paso === "leyendo"}
          onClick={() => {
            setMensaje(null);
            setPaso(iaActiva() ? "elegir" : "permiso");
          }}
        >
          <Sparkles size={18} />
          {paso === "leyendo" ? "Leyendo el ticket..." : "Completar con foto"}
        </button>
      )}
      {mensaje && (
        <p className="lector-mensaje" role="status">
          {mensaje}
        </p>
      )}
    </div>
  );
};

export default LectorTicket;
