import { useEffect, useState } from "react";
import { leerRegistros } from "../services/datos";
import { confirmarConHuella } from "../services/biometria";
import { formatearFecha } from "../utils/fecha";

const PanelResumen = ({ refreshKey, isPrivate, onTogglePrivacy }) => {
  const [privadoLocal, setPrivadoLocal] = useState(true);
  const oculto = isPrivate !== undefined ? isPrivate : privadoLocal;
  const alternarPrivacidad = async () => {
    if (!oculto || !!(await confirmarConHuella("mostrar montos y balances"))) {
      if (onTogglePrivacy) {
        onTogglePrivacy();
      } else {
        setPrivadoLocal((previo) => !previo);
      }
    }
  };
  const [cargando, setCargando] = useState(true);
  const [alertas, setAlertas] = useState([]);
  const [totales, setTotales] = useState({
    prestadoAFamiliares: 0,
    deudaAFamiliares: 0,
    gastosMes: 0,
    ingresosMes: 0,
  });
  const cargarTotales = async () => {
    try {
      setCargando(true);
      const [prestamos, gastos, ingresos] = await Promise.all([
        leerRegistros("Prestamos").catch(() => []),
        leerRegistros("Gastos").catch(() => []),
        leerRegistros("Ingresos").catch(() => []),
      ]);
      let prestado = 0;
      let deuda = 0;
      const nuevasAlertas = [];
      const hoy = new Date();
      hoy.setHours(0, 0, 0, 0);
      prestamos.forEach((prestamo) => {
        const saldo = parseFloat(
          prestamo["Saldo Pendiente"] ||
            prestamo.Saldo ||
            prestamo["Monto Total"] ||
            prestamo.Monto ||
            0,
        );
        const esDado =
          String(
            prestamo.Tipo || prestamo["Tipo (Dado/Recibido)"] || "",
          ).includes("Dado") || String(prestamo.Tipo || "").includes("Presté");
        const persona =
          prestamo["Familiar/Persona"] ||
          prestamo.Familiar ||
          prestamo.Persona ||
          "Familiar";
        if (saldo > 0) {
          if (esDado) {
            prestado += saldo;
          } else {
            deuda += saldo;
          }
        }
        let cuotas = [];
        if (Array.isArray(prestamo.Cuotas)) {
          cuotas = prestamo.Cuotas;
        } else if (typeof prestamo.Cuotas == "string") {
          try {
            cuotas = JSON.parse(prestamo.Cuotas);
          } catch {}
        }
        if (Array.isArray(cuotas) && cuotas.length > 0) {
          cuotas.forEach((cuota) => {
            if (cuota.estado !== "Pagada" && cuota.fechaVencimiento) {
              const [anio, mes, dia] = cuota.fechaVencimiento
                .split("-")
                .map(Number);
              const vencimiento = new Date(anio, mes - 1, dia);
              vencimiento.setHours(0, 0, 0, 0);
              const diffDias = Math.round((vencimiento - hoy) / 86400000);
              if (diffDias < 0) {
                nuevasAlertas.push({
                  tipoAlerta: "vencida",
                  diffDias,
                  persona,
                  isDado: esDado,
                  monto: cuota.monto,
                  cuotaNumero: cuota.numero,
                  totalCuotas: cuota.totalCuotas || cuotas.length,
                  fechaVencimiento: cuota.fechaVencimiento,
                });
              } else if (diffDias === 0) {
                nuevasAlertas.push({
                  tipoAlerta: "hoy",
                  diffDias: 0,
                  persona,
                  isDado: esDado,
                  monto: cuota.monto,
                  cuotaNumero: cuota.numero,
                  totalCuotas: cuota.totalCuotas || cuotas.length,
                  fechaVencimiento: cuota.fechaVencimiento,
                });
              } else if (diffDias <= 7) {
                nuevasAlertas.push({
                  tipoAlerta: "proxima",
                  diffDias,
                  persona,
                  isDado: esDado,
                  monto: cuota.monto,
                  cuotaNumero: cuota.numero,
                  totalCuotas: cuota.totalCuotas || cuotas.length,
                  fechaVencimiento: cuota.fechaVencimiento,
                });
              }
            }
          });
        }
      });
      nuevasAlertas.sort((a, b) => a.diffDias - b.diffDias);
      setAlertas(nuevasAlertas);
      let gastosEfectivo = 0;
      let gastosTarjeta = 0;
      gastos.forEach((gasto) => {
        const monto = parseFloat(gasto.Monto || gasto.monto || 0);
        if (isNaN(monto)) {
          return;
        }
        if (
          String(
            gasto["Medio de Pago"] || gasto.MedioPago || gasto.medioPago || "",
          )
            .toLowerCase()
            .includes("tarjeta")
        ) {
          gastosTarjeta += monto;
        } else {
          gastosEfectivo += monto;
        }
      });
      const totalIngresos = ingresos.reduce((total, ingreso) => {
        const monto = parseFloat(ingreso.Monto || ingreso.monto || 0);
        return total + (isNaN(monto) ? 0 : monto);
      }, 0);
      setTotales({
        prestadoAFamiliares: prestado,
        deudaAFamiliares: deuda,
        gastosMes: gastosEfectivo,
        consumosTarjeta: gastosTarjeta,
        ingresosMes: totalIngresos,
      });
    } catch (Z) {
      console.error(Z);
    } finally {
      setCargando(false);
    }
  };
  useEffect(() => {
    cargarTotales();
  }, [refreshKey]);
  const balanceEfectivo = totales.ingresosMes - totales.gastosMes;
  const mostrarMonto = (monto, prefijo = "$") =>
    oculto ? "••••••" : `${prefijo}${monto.toLocaleString()}`;
  return (
    <div
      style={{
        marginBottom: "20px",
        display: "flex",
        flexDirection: "column",
        gap: "12px",
      }}
    >
      <div
        style={{
          background: "linear-gradient(135deg, #1e3a8a 0%, #0f172a 100%)",
          borderRadius: "var(--radius-lg)",
          padding: "20px",
          border: "1px solid #1e40af",
          boxShadow: "0 8px 16px rgba(0,0,0,0.4)",
          position: "relative",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <div
            style={{
              fontSize: "13px",
              color: "#93c5fd",
              fontWeight: 700,
              textTransform: "uppercase",
              letterSpacing: "0.05em",
            }}
          >
            💵 Dinero en Mano / Bolsillo Real
          </div>
          <button
            onClick={alternarPrivacidad}
            style={{
              background: oculto
                ? "rgba(59, 130, 246, 0.2)"
                : "rgba(255,255,255,0.1)",
              border: "none",
              borderRadius: "var(--radius-sm)",
              padding: "6px 10px",
              fontSize: "14px",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              gap: "4px",
              color: "#fff",
            }}
            title={
              oculto
                ? "Tocar con el dedo para mostrar montos"
                : "Ocultar montos (Modo Privacidad)"
            }
          >
            <span>{oculto ? "👁️" : "🙈"}</span>
            <span
              style={{
                fontSize: "12px",
                fontWeight: 700,
              }}
            >
              {oculto ? "Mostrar" : "Ocultar"}
            </span>
          </button>
        </div>
        <div
          style={{
            fontSize: "34px",
            fontWeight: 800,
            color: balanceEfectivo >= 0 ? "#4ade80" : "#f87171",
            margin: "6px 0 14px 0",
            filter: oculto ? "blur(6px)" : "none",
            transition: "filter 0.3s ease",
          }}
        >
          {mostrarMonto(balanceEfectivo)}
        </div>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: "8px",
            marginBottom: "10px",
          }}
        >
          <div
            style={{
              background: "rgba(255,255,255,0.05)",
              padding: "10px 12px",
              borderRadius: "var(--radius-sm)",
            }}
          >
            <div
              style={{
                fontSize: "12px",
                color: "#86efac",
                fontWeight: 700,
              }}
            >
              💰 Entradas Efectivo
            </div>
            <div
              style={{
                fontSize: "17px",
                fontWeight: 800,
                color: "#4ade80",
                marginTop: "2px",
                filter: oculto ? "blur(4px)" : "none",
              }}
            >
              {oculto ? "••••" : `+${mostrarMonto(totales.ingresosMes)}`}
            </div>
          </div>
          <div
            style={{
              background: "rgba(255,255,255,0.05)",
              padding: "10px 12px",
              borderRadius: "var(--radius-sm)",
            }}
          >
            <div
              style={{
                fontSize: "12px",
                color: "#fca5a5",
                fontWeight: 700,
              }}
            >
              💸 Salidas Efectivo
            </div>
            <div
              style={{
                fontSize: "17px",
                fontWeight: 800,
                color: "#f87171",
                marginTop: "2px",
                filter: oculto ? "blur(4px)" : "none",
              }}
            >
              {oculto ? "••••" : `-${mostrarMonto(totales.gastosMes)}`}
            </div>
          </div>
        </div>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: "8px",
            paddingTop: "10px",
            borderTop: "1px solid rgba(255,255,255,0.1)",
          }}
        >
          <div>
            <div
              style={{
                fontSize: "12px",
                color: "#86efac",
                fontWeight: 600,
              }}
            >
              🟢 Me deben (Presté)
            </div>
            <div
              style={{
                fontSize: "17px",
                fontWeight: 800,
                color: "#86efac",
                marginTop: "2px",
                filter: oculto ? "blur(4px)" : "none",
              }}
            >
              {mostrarMonto(totales.prestadoAFamiliares)}
            </div>
          </div>
          <div>
            <div
              style={{
                fontSize: "12px",
                color: "#fca5a5",
                fontWeight: 600,
              }}
            >
              🔴 Yo debo (Prestaron)
            </div>
            <div
              style={{
                fontSize: "17px",
                fontWeight: 800,
                color: "#fca5a5",
                marginTop: "2px",
                filter: oculto ? "blur(4px)" : "none",
              }}
            >
              {mostrarMonto(totales.deudaAFamiliares)}
            </div>
          </div>
        </div>
      </div>
      <div
        style={{
          background: "linear-gradient(135deg, #311042 0%, #150928 100%)",
          borderRadius: "var(--radius-lg)",
          padding: "16px 20px",
          border: "1px solid #701a75",
          boxShadow: "0 6px 14px rgba(0,0,0,0.3)",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <div
            style={{
              fontSize: "13px",
              color: "#f0abfc",
              fontWeight: 700,
              textTransform: "uppercase",
              letterSpacing: "0.05em",
              display: "flex",
              alignItems: "center",
              gap: "6px",
            }}
          >
            <span>💳</span> Consumos con Tarjeta de Crédito
          </div>
          <span
            style={{
              fontSize: "12px",
              color: "#d8b4fe",
              background: "rgba(216, 180, 254, 0.15)",
              padding: "3px 10px",
              borderRadius: "10px",
              fontWeight: 600,
            }}
          >
            A pagar en resumen
          </span>
        </div>
        <div
          style={{
            fontSize: "28px",
            fontWeight: 800,
            color: "#f472b6",
            margin: "6px 0 2px 0",
            filter: oculto ? "blur(6px)" : "none",
            transition: "filter 0.3s ease",
          }}
        >
          {mostrarMonto(totales.consumosTarjeta || 0)}
        </div>
        <div
          style={{
            fontSize: "12px",
            color: "#c084fc",
            marginTop: "2px",
          }}
        >
          Acumulado en cuotas y compras con tarjeta (no afecta tu efectivo
          actual)
        </div>
      </div>
      {alertas.length > 0 && (
        <div
          style={{
            background: "var(--bg-card)",
            borderRadius: "var(--radius-md)",
            padding: "12px 14px",
            border: "1px solid var(--border)",
            filter: oculto ? "blur(4px)" : "none",
            transition: "filter 0.3s ease",
          }}
        >
          <div
            style={{
              fontSize: "12px",
              fontWeight: 800,
              color: "#fff",
              marginBottom: "8px",
              display: "flex",
              alignItems: "center",
              gap: "6px",
            }}
          >
            <span>⚠️</span> Avisos y Vencimientos de Cuotas ({alertas.length})
          </div>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "6px",
            }}
          >
            {alertas.map((alerta, indice) => {
              const vencida = alerta.tipoAlerta === "vencida";
              const esHoy = alerta.tipoAlerta === "hoy";
              return (
                <div
                  style={{
                    fontSize: "11.5px",
                    padding: "6px 10px",
                    borderRadius: "4px",
                    background: vencida
                      ? "rgba(239, 68, 68, 0.15)"
                      : esHoy
                        ? "rgba(234, 88, 12, 0.15)"
                        : "rgba(234, 179, 8, 0.15)",
                    borderLeft: `3px solid ${vencida ? "#ef4444" : esHoy ? "#ea580c" : "#eab308"}`,
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                  }}
                  key={indice}
                >
                  <div>
                    <span
                      style={{
                        fontWeight: 800,
                        color: "#fff",
                      }}
                    >
                      {alerta.isDado ? "🟢 Cobrar a " : "🔴 Pagar a "}
                      {alerta.persona}
                    </span>
                    <div
                      style={{
                        color: "var(--text-muted)",
                        fontSize: "10.5px",
                        marginTop: "1px",
                      }}
                    >
                      Cuota {alerta.cuotaNumero}/{alerta.totalCuotas} • $
                      {parseFloat(alerta.monto).toLocaleString()} (
                      {formatearFecha(alerta.fechaVencimiento)})
                    </div>
                  </div>
                  <span
                    style={{
                      fontWeight: 800,
                      fontSize: "10px",
                      color: vencida ? "#fca5a5" : "#fde047",
                      textTransform: "uppercase",
                    }}
                  >
                    {vencida
                      ? `Vencida (${Math.abs(alerta.diffDias)}d)`
                      : esHoy
                        ? "Hoy"
                        : `En ${alerta.diffDias}d`}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

export default PanelResumen;
