import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { formatearMonto } from "../utils/formato";
import { hoyTexto } from "../utils/fecha";
import { correrMes, resumenDelMes } from "../utils/mes";
import { nombreDeCategoria } from "./categoriasGasto";

const ResumenMes = ({ gastos, oculto }) => {
  const hoy = hoyTexto();
  const [mes, setMes] = useState(hoy.slice(0, 7));
  const resumen = resumenDelMes(gastos, mes, hoy);
  const { total, totalAnterior, nombreAnterior, enCurso, categorias } = resumen;
  const mostrar = (monto) => (oculto ? "••••••" : formatearMonto(monto));
  const diferencia = total - totalAnterior;
  const periodo = `${nombreAnterior}${enCurso ? " a esta altura" : ""}`;
  const comparacion =
    totalAnterior === 0
      ? `Sin gastos en ${periodo} para comparar.`
      : oculto
        ? `En ${periodo}: ••••••`
        : diferencia === 0
          ? `Lo mismo que en ${periodo}.`
          : `${formatearMonto(Math.abs(diferencia))} ${diferencia > 0 ? "más" : "menos"} que en ${periodo}.`;
  return (
    <section>
      <div className="mes-navegar">
        <h2>Gastos de {resumen.titulo?.toLowerCase()}</h2>
        <button
          className="btn-icono"
          onClick={() => setMes(correrMes(mes, -1))}
          aria-label="Mes anterior"
        >
          <ChevronLeft size={20} />
        </button>
        <button
          className="btn-icono"
          disabled={enCurso}
          onClick={() => setMes(correrMes(mes, 1))}
          aria-label="Mes siguiente"
        >
          <ChevronRight size={20} />
        </button>
      </div>
      <div className="mes-resumen">
        {total === 0 ? (
          <p className="nota">No hay gastos cargados en este mes.</p>
        ) : (
          <>
            <strong className="mes-total">{mostrar(total)}</strong>
            <p className="nota">{comparacion}</p>
            <ul>
              {categorias.map(({ nombre, monto }) => (
                <li key={nombre}>
                  <span>{nombreDeCategoria(nombre)}</span>
                  <span className="monto">{mostrar(monto)}</span>
                  {!oculto && (
                    <div className="mes-barra" aria-hidden="true">
                      <div
                        style={{
                          width: `${(monto / categorias[0].monto) * 100}%`,
                        }}
                      />
                    </div>
                  )}
                </li>
              ))}
            </ul>
            <small>Incluye lo pagado con tarjeta. No cuenta préstamos.</small>
          </>
        )}
      </div>
    </section>
  );
};

export default ResumenMes;
