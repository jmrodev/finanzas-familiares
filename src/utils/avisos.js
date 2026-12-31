import { fijosProximos, nombreDeFijo } from "./fijos.js";
import { cuotasPorVencer } from "./vencimientos.js";

const HORA = 10;
const MAXIMO = 60;

// Uno el día anterior y otro el mismo día. `texto` recibe "Mañana" u "Hoy".
const dosAvisos = (fecha, texto, body) =>
  [1, 0].map((antes) => {
    const [anio, mes, dia] = fecha.split("T")[0].split("-").map(Number);
    return {
      at: new Date(anio, mes - 1, dia - antes, HORA),
      title: texto(antes ? "Mañana" : "Hoy"),
      body,
    };
  });

// Cuotas sin pagar y gastos fijos sin anotar. No dicen el monto, porque se
// pueden leer con el celular bloqueado.
export const proximosAvisos = (
  prestamos,
  gastos = [],
  config = [],
  ahora = new Date(),
) =>
  [
    ...cuotasPorVencer(prestamos, ahora).flatMap((c) =>
      dosAvisos(
        c.fechaVencimiento,
        (cuando) =>
          c.esDado
            ? `${cuando} te paga ${c.persona}`
            : `${cuando} le pagás a ${c.persona}`,
        `Vence la cuota ${c.numero} de ${c.totalCuotas}.`,
      ),
    ),
    ...fijosProximos(config, gastos, ahora).flatMap(({ fijo, fecha }) =>
      dosAvisos(
        fecha,
        (cuando) => `${cuando} vence ${nombreDeFijo(fijo)}`,
        "Anotalo en Inicio cuando lo pagues.",
      ),
    ),
  ]
    .filter((aviso) => aviso.at > ahora)
    .sort((a, b) => a.at - b.at)
    .slice(0, MAXIMO);
