import { useEffect, useState } from "react";
import {
  CreditCard,
  Eye,
  EyeOff,
  HandCoins,
  Plus,
  ReceiptText,
} from "lucide-react";
import { leerRegistros } from "../services/datos";
import { quienSoy } from "../services/nube";
import { confirmarConHuella } from "../services/biometria";
import { formatearMonto, partesDeFecha } from "../utils/formato";
import { fijosPorAnotar, nombreDeFijo } from "../utils/fijos";
import { calcularTotales } from "../utils/totales";
import {
  elegirPersona,
  filasDelMes,
  proximoMes,
  resultadoDelControl,
} from "../utils/descuentos";
import { formatearDe, formatearEn } from "../utils/moneda";
import {
  cuotasPorVencer,
  textoVencimiento,
  urgencia,
} from "../utils/vencimientos";
import { Vacio } from "./comunes";
import useUva from "./useUva";
import PreguntaAvisos from "./PreguntaAvisos";
import ResumenMes from "./ResumenMes";

const DIAS_A_LA_VISTA = 30;
const FILAS_A_LA_VISTA = 4;

const PanelResumen = ({
  refreshKey,
  oculto,
  onAlternarPrivacidad,
  onVerPrestamo,
  onVerPrestamos,
  onAvisosCambiados,
  onNuevoPrestamo,
  onAnotarFijo,
  onDataChanged,
  onVerDescuentos,
}) => {
  const [datos, setDatos] = useState(null);
  const [verTodos, setVerTodos] = useState(false);
  useEffect(() => {
    let vigente = true;
    Promise.all(
      ["Prestamos", "Gastos", "Ingresos", "Config"].map((hoja) =>
        leerRegistros(hoja).catch(() => []),
      ),
    ).then(([prestamos, gastos, ingresos, config]) => {
      if (vigente) {
        setDatos({
          prestamos,
          ingresos,
          porVencer: cuotasPorVencer(prestamos),
          hayPrestamos: prestamos.length > 0,
          gastos,
          config,
          fijos: fijosPorAnotar(config, gastos),
        });
      }
    });
    return () => {
      vigente = false;
    };
  }, [refreshKey]);
  const uvaHoy = useUva(datos?.prestamos);
  const alternarPrivacidad = async () => {
    if (!oculto || (await confirmarConHuella("mostrar montos y balances"))) {
      onAlternarPrivacidad();
    }
  };
  if (!datos) {
    return null;
  }
  const {
    prestamos,
    porVencer,
    hayPrestamos,
    gastos,
    ingresos,
    config,
    fijos,
  } = datos;
  const totales = calcularTotales(prestamos, gastos, ingresos, uvaHoy);
  const disponible = totales.entradas - totales.salidas;
  const mostrar = (monto) => (oculto ? "••••••" : formatearMonto(monto));
  const saldo = (pesos, dolares) =>
    oculto || !(dolares > 0)
      ? mostrar(pesos)
      : [pesos > 0 && formatearMonto(pesos), formatearEn("USD", dolares)]
          .filter(Boolean)
          .join(" + ");
  const cercanas = porVencer.filter((c) => c.dias <= DIAS_A_LA_VISTA);
  const visibles = verTodos ? cercanas : cercanas.slice(0, FILAS_A_LA_VISTA);
  const siguiente = porVencer[0];
  const persona = elegirPersona(gastos, quienSoy("Juan"));
  const mesDescuentos = proximoMes(gastos, persona);
  const descuentos = mesDescuentos
    ? filasDelMes(gastos, persona, mesDescuentos).filter(
        (fila) => fila.estado !== "no-vino",
      )
    : [];
  const comercios = [...new Set(descuentos.map((f) => f.gasto.Detalle))];
  return (
    <div className="inicio">
      <section className="disponible">
        <div className="disponible-titulo">
          <h2>Dinero disponible</h2>
          <button className="btn btn-suave" onClick={alternarPrivacidad}>
            {oculto ? <Eye size={16} /> : <EyeOff size={16} />}
            {oculto ? "Mostrar" : "Ocultar"}
          </button>
        </div>
        <p className={`disponible-monto ${disponible < 0 ? "negativo" : ""}`}>
          {mostrar(disponible)}
        </p>
        <dl className="disponible-detalle">
          <div>
            <dt>Entró</dt>
            <dd>{mostrar(totales.entradas)}</dd>
          </div>
          <div>
            <dt>Salió</dt>
            <dd>{mostrar(totales.salidas)}</dd>
          </div>
        </dl>
      </section>

      <section>
        <h2 className="titulo-seccion">Próximos vencimientos</h2>
        {!hayPrestamos ? (
          <Vacio icono={HandCoins} titulo="Todavía no cargaste préstamos">
            <p>Acá vas a ver qué cuota vence y a quién le toca pagar.</p>
            <button className="btn btn-principal" onClick={onNuevoPrestamo}>
              <Plus size={18} /> Nuevo préstamo
            </button>
          </Vacio>
        ) : cercanas.length === 0 ? (
          <p className="aviso-calmo">
            {siguiente
              ? `Nada en los próximos ${DIAS_A_LA_VISTA} días. La próxima cuota es de ${siguiente.persona} y ${textoVencimiento(siguiente.fechaVencimiento).toLowerCase()}.`
              : "No quedan cuotas por vencer."}
          </p>
        ) : (
          <>
            <ul className="lista">
              {visibles.map((c) => {
                const fecha = partesDeFecha(c.fechaVencimiento);
                return (
                  <li key={`${c.prestamoId}-${c.numero}`}>
                    <button
                      className="fila"
                      onClick={() => onVerPrestamo(c.prestamoId)}
                    >
                      <span
                        className={`dia ${urgencia(c.fechaVencimiento)}`}
                        aria-hidden="true"
                      >
                        <b>{fecha?.dia}</b>
                        {fecha?.mes}
                      </span>
                      <span className="fila-texto">
                        <strong>
                          {c.esDado ? "Cobrar a" : "Pagar a"} {c.persona}
                        </strong>
                        <small>
                          {textoVencimiento(c.fechaVencimiento)}, cuota{" "}
                          {c.numero}/{c.totalCuotas}
                        </small>
                      </span>
                      <span className={`monto ${c.esDado ? "entra" : "sale"}`}>
                        {oculto
                          ? "••••••"
                          : formatearDe(c.prestamo, c.monto, uvaHoy)}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
            {cercanas.length > FILAS_A_LA_VISTA && (
              <button
                className="btn btn-texto"
                onClick={() => setVerTodos(!verTodos)}
              >
                {verTodos ? "Ver menos" : `Ver los ${cercanas.length}`}
              </button>
            )}
          </>
        )}
        {porVencer.length + fijos.length > 0 && (
          <PreguntaAvisos onCambio={onAvisosCambiados} />
        )}
      </section>

      {fijos.length > 0 && (
        <section>
          <h2 className="titulo-seccion">Gastos fijos por anotar</h2>
          <ul className="lista">
            {fijos.map((pendiente) => {
              const { fijo, mes, fecha } = pendiente;
              const partes = partesDeFecha(fecha);
              return (
                <li key={`${fijo.ID}-${mes}`}>
                  <button
                    className="fila"
                    onClick={() => onAnotarFijo(pendiente)}
                  >
                    <span
                      className={`dia ${urgencia(fecha)}`}
                      aria-hidden="true"
                    >
                      <b>{partes?.dia}</b>
                      {partes?.mes}
                    </span>
                    <span className="fila-texto">
                      <strong>{nombreDeFijo(fijo)}</strong>
                      <small>{textoVencimiento(fecha)}</small>
                    </span>
                    <span className="monto">{mostrar(fijo.Monto)}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section className="saldos">
        <button onClick={() => onVerPrestamos("dado")}>
          <span>Me deben</span>
          <strong className="entra">
            {saldo(totales.meDeben, totales.meDebenUSD)}
          </strong>
        </button>
        <button onClick={() => onVerPrestamos("recibido")}>
          <span>Yo debo</span>
          <strong className="sale">
            {saldo(totales.yoDebo, totales.yoDeboUSD)}
          </strong>
        </button>
      </section>

      <section className="tarjeta">
        <CreditCard size={22} />
        <div>
          <strong>Tarjeta de crédito</strong>
          <small>Se paga con el resumen, no resta del disponible</small>
        </div>
        <span className="monto">{mostrar(totales.tarjeta)}</span>
      </section>

      {descuentos.length > 0 && (
        <button
          className="tarjeta"
          onClick={() => onVerDescuentos({ mes: mesDescuentos, persona })}
        >
          <ReceiptText size={22} />
          <div>
            <strong>Se descuenta del próximo sueldo</strong>
            <small>
              {partesDeFecha(`${mesDescuentos}-01`).titulo}:{" "}
              {comercios.slice(0, 2).join(", ")}
              {comercios.length > 2 && ` y ${comercios.length - 2} más`}. Tocá
              para controlar
            </small>
          </div>
          <span className="monto">
            {mostrar(resultadoDelControl(descuentos).esperado)}
          </span>
        </button>
      )}

      <ResumenMes
        gastos={gastos}
        config={config}
        oculto={oculto}
        onDataChanged={onDataChanged}
      />
    </div>
  );
};

export default PanelResumen;
