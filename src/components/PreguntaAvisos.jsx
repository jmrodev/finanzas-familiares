import { useState } from "react";
import { Bell } from "lucide-react";
import {
  activarAvisos,
  desactivarAvisos,
  getAvisosActivos,
  hayAvisos,
} from "../services/avisos";

const activar = async () => {
  if (!(await activarAvisos())) {
    alert(
      "El celular no dio permiso para avisar. Podés darlo en los ajustes del celular, en Notificaciones.",
    );
  }
};

// Se muestra en Inicio hasta que la persona elige.
const PreguntaAvisos = ({ onCambio }) => {
  const [elegido, setElegido] = useState(getAvisosActivos());
  if (!hayAvisos() || elegido) {
    return null;
  }
  const elegir = async (accion) => {
    await accion();
    setElegido(getAvisosActivos());
    onCambio();
  };
  return (
    <div className="pregunta-avisos">
      <p>
        <Bell size={18} /> ¿Te aviso el día anterior y el mismo día?
      </p>
      <button className="btn" onClick={() => elegir(desactivarAvisos)}>
        No
      </button>
      <button className="btn btn-principal" onClick={() => elegir(activar)}>
        Sí, avisame
      </button>
    </div>
  );
};

// La misma elección, en Ajustes.
export const AjusteAvisos = ({ onCambio }) => {
  const [activos, setActivos] = useState(getAvisosActivos() === "si");
  if (!hayAvisos()) {
    return null;
  }
  const alternar = async () => {
    await (activos ? desactivarAvisos() : activar());
    setActivos(getAvisosActivos() === "si");
    onCambio();
  };
  return (
    <section className="ajuste">
      <h3>Avisos de vencimientos</h3>
      <p className="nota">
        {activos
          ? "Te aviso a las 10 el día anterior y el mismo día de cada cuota y gasto fijo."
          : "No estás recibiendo avisos."}
      </p>
      <button type="button" className="btn" onClick={alternar}>
        <Bell size={16} /> {activos ? "Dejar de avisarme" : "Avisarme"}
      </button>
    </section>
  );
};

export default PreguntaAvisos;
