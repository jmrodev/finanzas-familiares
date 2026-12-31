import { useState } from "react";
import { ChevronDown, Paperclip, Pencil, Trash2 } from "lucide-react";
import { formatearMonto, partesDeFecha } from "../utils/formato";
import { formatearFecha } from "../utils/fecha";

// Gastos o ingresos agrupados por mes. Cada movimiento trae `indice`, su lugar
// en los datos guardados: los registros viejos sin ID se editan y borran por él.
const ListaMovimientos = ({
  movimientos,
  esGasto,
  onEditar,
  onEliminar,
  onVerFotos,
}) => {
  const [abierto, setAbierto] = useState(null);
  const signo = esGasto ? "-" : "+";
  const meses = new Map();
  [...movimientos]
    .sort((a, b) => String(b.fecha || "").localeCompare(String(a.fecha || "")))
    .forEach((movimiento) => {
      const titulo = partesDeFecha(movimiento.fecha)?.titulo || "Sin fecha";
      meses.set(titulo, [...(meses.get(titulo) || []), movimiento]);
    });
  return [...meses].map(([titulo, delMes]) => (
    <section className="mes" key={titulo}>
      <div className="mes-titulo">
        <h3>{titulo}</h3>
        <span>
          {formatearMonto(
            delMes.reduce((total, m) => total + (parseFloat(m.monto) || 0), 0),
          )}
        </span>
      </div>
      <ul className="lista">
        {delMes.map((m) => {
          const expandido = abierto === m.indice;
          const fecha = partesDeFecha(m.fecha);
          const Icono = m.icono;
          return (
            <li key={m.registro.ID || m.indice}>
              <button
                className="fila"
                aria-expanded={expandido}
                onClick={() => setAbierto(expandido ? null : m.indice)}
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
                      onClick={() => onEditar(m.registro, m.indice)}
                    >
                      <Pencil size={16} /> Editar
                    </button>
                    <button
                      className="btn btn-peligro"
                      onClick={() => onEliminar(m.registro, m.indice)}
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
};

export default ListaMovimientos;
