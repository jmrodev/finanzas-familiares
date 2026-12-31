import { useEffect, useState } from "react";
import { LogOut, Share2, UserMinus, Users } from "lucide-react";
import { Share } from "@capacitor/share";
import { getUsuarioSesion } from "../services/firebase";
import {
  crearFamilia,
  HORAS_INVITACION,
  invitar,
  sacarDeFamilia,
  salirDeFamilia,
  sumarse,
  volverAMisDatos,
} from "../services/familia";
import { alCambiarNube, getEstadoNube } from "../services/nube";
import { Campo, Opciones } from "./comunes";

const CuentaFamiliar = () => {
  const [nube, setNube] = useState(getEstadoNube());
  const [accion, setAccion] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const [nombre, setNombre] = useState(
    getUsuarioSesion()?.displayName?.split(" ")[0] || "",
  );
  const [codigo, setCodigo] = useState("");
  const [llevar, setLlevar] = useState("no");
  const [invitacion, setInvitacion] = useState(null);
  useEffect(() => alCambiarNube(() => setNube(getEstadoNube())), []);
  const { familia, uid, modo } = nube;

  const hacer = async (tarea) => {
    setOcupado(true);
    try {
      await tarea();
      setAccion(null);
    } catch (error) {
      alert(error.message);
    } finally {
      setOcupado(false);
    }
  };
  const abrir = (nueva) => {
    setLlevar("no");
    setAccion(accion === nueva ? null : nueva);
  };
  const mandarInvitacion = () =>
    hacer(async () => {
      const nuevo = await invitar();
      setInvitacion(nuevo);
      const texto = `Sumate a nuestra cuenta en Finanzas Familiares. Conectá tu cuenta de Google en Ajustes, tocá "Tengo un código" y escribí:\n\n${nuevo}\n\nSirve una sola vez y vence en ${HORAS_INVITACION} horas.`;
      // Si no se comparte, el código queda a la vista para copiarlo.
      await Share.share({ text: texto }).catch(() => {});
    });
  const sacar = (miembro) => {
    if (
      window.confirm(
        `¿Sacar a ${miembro.nombre}? Deja de ver y cargar datos de la familia.`,
      )
    ) {
      hacer(() => sacarDeFamilia(miembro.uid));
    }
  };

  if (modo === "fuera-de-familia") {
    return (
      <section className="ajuste">
        <h3>Cuenta familiar</h3>
        <p className="nota">
          Ya no sos parte de la cuenta familiar. Podés volver a lo que tenías en
          tu cuenta.
        </p>
        <button
          className="btn"
          disabled={ocupado}
          onClick={() => hacer(volverAMisDatos)}
        >
          Volver a mis datos
        </button>
      </section>
    );
  }
  if (modo !== "conectado") {
    return (
      <section className="ajuste">
        <h3>Cuenta familiar</h3>
        <p className="nota">
          Cada persona usa su celular y todas ven lo mismo. Primero conectá tu
          cuenta de Google.
        </p>
      </section>
    );
  }
  const campoNombre = (
    <Campo
      etiqueta="Tu nombre"
      ayuda="Aparece en los gastos e ingresos que cargues."
    >
      <input
        value={nombre}
        maxLength={40}
        onChange={(e) => setNombre(e.target.value)}
      />
    </Campo>
  );
  if (!familia) {
    return (
      <section className="ajuste">
        <h3>Cuenta familiar</h3>
        <p className="nota">
          Cada persona usa su celular y todas ven lo mismo: préstamos, gastos e
          ingresos.
        </p>
        <div className="dos-columnas">
          <button
            className="btn"
            aria-expanded={accion === "crear"}
            onClick={() => abrir("crear")}
          >
            <Users size={16} /> Crear
          </button>
          <button
            className="btn"
            aria-expanded={accion === "sumarse"}
            onClick={() => abrir("sumarse")}
          >
            Tengo un código
          </button>
        </div>
        {accion === "crear" && (
          <div className="formulario">
            {campoNombre}
            <p className="nota">
              Todo lo que ya cargaste lo van a ver las personas que invites.
            </p>
            <button
              className="btn btn-principal"
              disabled={ocupado}
              onClick={() => hacer(() => crearFamilia(nombre))}
            >
              {ocupado ? "Creando..." : "Crear cuenta familiar"}
            </button>
          </div>
        )}
        {accion === "sumarse" && (
          <div className="formulario">
            <Campo etiqueta="Código">
              <input
                value={codigo}
                autoCapitalize="characters"
                autoComplete="off"
                placeholder="XXXX-XXXX-XXXX"
                onChange={(e) => setCodigo(e.target.value)}
              />
            </Campo>
            {campoNombre}
            <Opciones
              etiqueta="Lo que ya cargaste"
              opciones={[
                ["no", "Dejarlo aparte"],
                ["si", "Compartirlo"],
              ]}
              valor={llevar}
              onChange={setLlevar}
            />
            <p className="nota">
              {llevar === "si"
                ? "Lo va a ver toda la familia."
                : "Queda guardado en tu cuenta y lo volvés a ver si salís de la familia."}
            </p>
            <button
              className="btn btn-principal"
              disabled={ocupado}
              onClick={() =>
                hacer(() => sumarse(codigo, nombre, llevar === "si"))
              }
            >
              {ocupado ? "Sumándote..." : "Sumarme"}
            </button>
          </div>
        )}
      </section>
    );
  }
  const sola = familia.miembros.length === 1;
  return (
    <section className="ajuste">
      <h3>Cuenta familiar</h3>
      <ul className="miembros">
        {familia.miembros.map((miembro) => (
          <li key={miembro.uid}>
            <span>
              {miembro.nombre}
              {miembro.uid === uid && " (vos)"}
              {miembro.uid === familia.duenio && ", administra"}
            </span>
            {familia.duenio === uid && miembro.uid !== uid && (
              <button
                className="btn-icono"
                disabled={ocupado}
                aria-label={`Sacar a ${miembro.nombre}`}
                onClick={() => sacar(miembro)}
              >
                <UserMinus size={18} />
              </button>
            )}
          </li>
        ))}
      </ul>
      {invitacion && (
        <p className="nota">
          Código: <b className="codigo">{invitacion}</b>. Sirve una vez y vence
          en {HORAS_INVITACION} horas.
        </p>
      )}
      <div className="dos-columnas">
        <button className="btn" disabled={ocupado} onClick={mandarInvitacion}>
          <Share2 size={16} /> Invitar
        </button>
        <button
          className="btn"
          aria-expanded={accion === "salir"}
          onClick={() => abrir("salir")}
        >
          <LogOut size={16} /> Salir
        </button>
      </div>
      {accion === "salir" && (
        <div className="formulario">
          {sola ? (
            <p className="nota">
              Sos la única persona: todo vuelve a tu cuenta.
            </p>
          ) : (
            <Opciones
              etiqueta="Lo de la familia"
              opciones={[
                ["no", "Dejarlo"],
                ["si", "Llevarme una copia"],
              ]}
              valor={llevar}
              onChange={setLlevar}
            />
          )}
          <button
            className="btn btn-peligro"
            disabled={ocupado}
            onClick={() => hacer(() => salirDeFamilia(llevar === "si"))}
          >
            {ocupado ? "Saliendo..." : "Salir de la familia"}
          </button>
        </div>
      )}
    </section>
  );
};

export default CuentaFamiliar;
