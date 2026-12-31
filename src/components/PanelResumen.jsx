import { useEffect, useState } from "react";
import { CreditCard, Eye, EyeOff, HandCoins, Plus } from "lucide-react";
import { leerRegistros } from "../services/datos";
import { confirmarConHuella } from "../services/biometria";
import { formatearMonto, partesDeFecha } from "../utils/formato";
import { esPrestamoDado, saldoDe } from "../utils/prestamo";
import {
  cuotasPorVencer,
  textoVencimiento,
  urgencia,
} from "../utils/vencimientos";
import { Vacio } from "./comunes";

const DIAS_A_LA_VISTA = 30;
const FILAS_A_LA_VISTA = 4;

const calcularTotales = (prestamos, gastos, ingresos) => {
  const totales = {
    meDeben: 0,
    yoDebo: 0,
    salidas: 0,
    tarjeta: 0,
    entradas: 0,
  };
  prestamos.forEach((prestamo) => {
    const saldo = saldoDe(prestamo);
    if (saldo > 0) {
      totales[esPrestamoDado(prestamo) ? "meDeben" : "yoDebo"] += saldo;
    }
  });
  gastos.forEach((gasto) => {
    const medio = String(
      gasto["Medio de Pago"] || gasto.MedioPago || gasto.medioPago || "",
    ).toLowerCase();
    totales[medio.includes("tarjeta") ? "tarjeta" : "salidas"] +=
      parseFloat(gasto.Monto || gasto.monto || 0) || 0;
  });
  ingresos.forEach((ingreso) => {
    totales.entradas += parseFloat(ingreso.Monto || ingreso.monto || 0) || 0;
  });
  return totales;
};

const PanelResumen = ({
  refreshKey,
  oculto,
  onAlternarPrivacidad,
  onVerPrestamo,
  onNuevoPrestamo,
}) => {
  const [datos, setDatos] = useState(null);
  const [verTodos, setVerTodos] = useState(false);
  useEffect(() => {
    let vigente = true;
    Promise.all(
      ["Prestamos", "Gastos", "Ingresos"].map((hoja) =>
        leerRegistros(hoja).catch(() => []),
      ),
    ).then(([prestamos, gastos, ingresos]) => {
      if (vigente) {
        setDatos({
          totales: calcularTotales(prestamos, gastos, ingresos),
          porVencer: cuotasPorVencer(prestamos),
          hayPrestamos: prestamos.length > 0,
        });
      }
    });
    return () => {
      vigente = false;
    };
  }, [refreshKey]);
  const alternarPrivacidad = async () => {
    if (!oculto || (await confirmarConHuella("mostrar montos y balances"))) {
      onAlternarPrivacidad();
    }
  };
  if (!datos) {
    return null;
  }
  const { totales, porVencer, hayPrestamos } = datos;
  const disponible = totales.entradas - totales.salidas;
  const mostrar = (monto) => (oculto ? "••••••" : formatearMonto(monto));
  const cercanas = porVencer.filter((c) => c.dias <= DIAS_A_LA_VISTA);
  const visibles = verTodos ? cercanas : cercanas.slice(0, FILAS_A_LA_VISTA);
  const siguiente = porVencer[0];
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
                          {c.numero} de {c.totalCuotas}
                        </small>
                      </span>
                      <span className={`monto ${c.esDado ? "entra" : "sale"}`}>
                        {mostrar(c.monto)}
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
      </section>

      <section className="saldos">
        <button onClick={() => onVerPrestamo(null)}>
          <span>Me deben</span>
          <strong className="entra">{mostrar(totales.meDeben)}</strong>
        </button>
        <button onClick={() => onVerPrestamo(null)}>
          <span>Yo debo</span>
          <strong className="sale">{mostrar(totales.yoDebo)}</strong>
        </button>
      </section>

      <section className="tarjeta">
        <CreditCard size={22} />
        <div>
          <strong>Consumos con tarjeta</strong>
          <small>Se pagan con el resumen, no restan del disponible</small>
        </div>
        <span className="monto">{mostrar(totales.tarjeta)}</span>
      </section>
    </div>
  );
};

export default PanelResumen;
