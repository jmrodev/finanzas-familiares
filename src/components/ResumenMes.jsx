import { useState } from "react";
import { ChevronLeft, ChevronRight, Gauge } from "lucide-react";
import { formatearMonto } from "../utils/formato";
import { hoyTexto } from "../utils/fecha";
import { correrMes, resumenDelMes } from "../utils/mes";
import { topesDe, usoDelTope } from "../utils/topes";
import { nombreDeCategoria } from "./categoriasGasto";
import Topes from "./Topes";

const ResumenMes = ({ gastos, config, oculto, onDataChanged }) => {
  const hoy = hoyTexto();
  const [mes, setMes] = useState(hoy.slice(0, 7));
  const resumen = resumenDelMes(gastos, mes, hoy);
  const [editandoTopes, setEditandoTopes] = useState(false);
  const { total, totalAnterior, nombreAnterior, enCurso } = resumen;
  // Los topes son los de ahora, así que solo se comparan con el mes en curso.
  const topes = enCurso ? topesDe(config) : new Map();
  const categorias = [
    ...resumen.categorias,
    ...[...topes.keys()]
      .filter((nombre) => !resumen.categorias.some((c) => c.nombre === nombre))
      .map((nombre) => ({ nombre, monto: 0 })),
  ];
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
        {total === 0 && topes.size === 0 ? (
          <p className="nota">No hay gastos cargados en este mes.</p>
        ) : (
          <>
            <strong className="mes-total">{mostrar(total)}</strong>
            <p className="nota">{comparacion}</p>
            <ul>
              {categorias.map(({ nombre, monto }) => {
                const tope = topes.get(nombre);
                const uso = tope && usoDelTope(monto, tope);
                // Con topes, la barra muestra cuánto se usó de cada uno. Sin
                // topes, compara las categorías entre sí.
                const ancho = uso
                  ? Math.min(uso.porcentaje, 100)
                  : topes.size === 0 && (monto / categorias[0].monto) * 100;
                return (
                  <li key={nombre}>
                    <span>{nombreDeCategoria(nombre)}</span>
                    <span className="monto">{mostrar(monto)}</span>
                    {!oculto && ancho !== false && (
                      <div
                        className={`mes-barra ${uso?.nivel || ""}`}
                        aria-hidden="true"
                      >
                        <div style={{ width: `${ancho}%` }} />
                      </div>
                    )}
                    {uso && (
                      <small className={`mes-tope ${uso.nivel}`}>
                        {uso.nivel === "pasado"
                          ? oculto
                            ? "Pasaste el tope"
                            : `Te pasaste ${formatearMonto(monto - tope)} del tope de ${formatearMonto(tope)}`
                          : `${uso.porcentaje}% del tope${oculto ? "" : ` de ${formatearMonto(tope)}`}`}
                      </small>
                    )}
                  </li>
                );
              })}
            </ul>
            <small>Incluye lo pagado con tarjeta. No cuenta préstamos.</small>
          </>
        )}
        {enCurso && (
          <button className="btn" onClick={() => setEditandoTopes(true)}>
            <Gauge size={16} />{" "}
            {topes.size > 0 ? "Cambiar topes" : "Poner topes"}
          </button>
        )}
      </div>
      {editandoTopes && (
        <Topes
          config={config}
          onClose={() => setEditandoTopes(false)}
          onGuardado={() => {
            setEditandoTopes(false);
            onDataChanged();
          }}
        />
      )}
    </section>
  );
};

export default ResumenMes;
