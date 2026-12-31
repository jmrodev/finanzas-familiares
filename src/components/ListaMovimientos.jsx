import { useState } from "react";
import { ChevronDown, Paperclip, Pencil, Trash2 } from "lucide-react";
import { formatearMonto, partesDeFecha } from "../utils/formato";
import { formatearFecha } from "../utils/fecha";
import { coincide } from "../utils/busqueda";
import { Buscador } from "./comunes";

// Gastos o ingresos agrupados por mes, con búsqueda y filtro por categoría.
const ListaMovimientos = ({
  movimientos,
  esGasto,
  onEditar,
  onEliminar,
  onVerFotos,
}) => {
  const [abierto, setAbierto] = useState(null);
  const signo = esGasto ? "-" : "+";
  const [busqueda, setBusqueda] = useState("");
  const [categoria, setCategoria] = useState("");
  const categorias = [...new Set(movimientos.map((m) => m.categoria))].sort();
  const filtrando = busqueda.trim() !== "" || categoria !== "";
  const visibles = movimientos.filter(
    (m) =>
      (!categoria || m.categoria === categoria) &&
      coincide(busqueda, [
        m.titulo,
        m.categoria,
        m.medio,
        m.quien,
        m.monto,
        formatearFecha(m.fecha),
        partesDeFecha(m.fecha)?.titulo,
      ]),
  );
  const sumar = (lista) =>
    formatearMonto(
      lista.reduce((total, m) => total + (parseFloat(m.monto) || 0), 0),
    );
  const meses = new Map();
  [...visibles]
    .sort((a, b) => String(b.fecha || "").localeCompare(String(a.fecha || "")))
    .forEach((movimiento) => {
      const titulo = partesDeFecha(movimiento.fecha)?.titulo || "Sin fecha";
      meses.set(titulo, [...(meses.get(titulo) || []), movimiento]);
    });
  const lista = [...meses].map(([titulo, delMes]) => (
    <section className="mes" key={titulo}>
      <div className="mes-titulo">
        <h3>{titulo}</h3>
        <span>{sumar(delMes)}</span>
      </div>
      <ul className="lista">
        {delMes.map((m) => {
          const expandido = abierto === m.registro.ID;
          const fecha = partesDeFecha(m.fecha);
          const Icono = m.icono;
          return (
            <li key={m.registro.ID}>
              <button
                className="fila"
                aria-expanded={expandido}
                onClick={() => setAbierto(expandido ? null : m.registro.ID)}
              >
                <span className="fila-icono">
                  <Icono size={18} />
                </span>
                <span className="fila-texto">
                  <strong>{m.titulo}</strong>
                  <small>
                    {fecha ? `${fecha.dia} ${fecha.mes}` : "Sin fecha"},{" "}
                    {m.medio}
                    {m.fotos?.length > 0 && (
                      <Paperclip size={12} aria-label="Con comprobante" />
                    )}
                  </small>
                </span>
                <span className={`monto ${esGasto ? "sale" : "entra"}`}>
                  {signo}
                  {formatearMonto(m.monto)}
                </span>
                <ChevronDown className="flecha" size={16} />
              </button>
              {expandido && (
                <div className="fila-detalle">
                  <dl>
                    <dt>Categoría</dt>
                    <dd>{m.categoria}</dd>
                    <dt>Fecha</dt>
                    <dd>{formatearFecha(m.fecha)}</dd>
                    <dt>{esGasto ? "Pagó" : "Recibió"}</dt>
                    <dd>{m.quien}</dd>
                  </dl>
                  <div className="acciones">
                    {m.fotos?.length > 0 && (
                      <button
                        className="btn"
                        onClick={() => onVerFotos(m.fotos)}
                      >
                        <Paperclip size={16} /> Ver comprobante
                      </button>
                    )}
                    <button
                      className="btn"
                      onClick={() => onEditar(m.registro)}
                    >
                      <Pencil size={16} /> Editar
                    </button>
                    <button
                      className="btn btn-peligro"
                      onClick={() => onEliminar(m.registro)}
                    >
                      <Trash2 size={16} /> Eliminar
                    </button>
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  ));
  return (
    <>
      {movimientos.length > 3 && (
        <div className="filtros">
          <Buscador
            valor={busqueda}
            onChange={setBusqueda}
            ayuda="Buscar por detalle, monto o fecha"
          />
          <select
            aria-label="Categoría"
            value={categoria}
            onChange={(e) => setCategoria(e.target.value)}
          >
            <option value="">Todas las categorías</option>
            {categorias.map((nombre) => (
              <option key={nombre}>{nombre}</option>
            ))}
          </select>
        </div>
      )}
      {filtrando && (
        <p className="nota resultado">
          {visibles.length === 0
            ? "Ningún movimiento coincide."
            : `${visibles.length} ${visibles.length === 1 ? "movimiento" : "movimientos"}, ${sumar(visibles)} en total`}
        </p>
      )}
      {lista}
    </>
  );
};

export default ListaMovimientos;
