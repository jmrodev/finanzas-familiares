import { cuotasPorVencer } from "./vencimientos.js";

const HORA = 10;
const MAXIMO = 60;

// Un aviso el día anterior y otro el mismo día de cada cuota sin pagar. No dicen
// el monto, porque se pueden leer con el celular bloqueado.
export const avisosDeCuotas = (prestamos, ahora = new Date()) =>
  cuotasPorVencer(prestamos, ahora)
    .flatMap((c) =>
      [1, 0].map((antes) => {
        const [anio, mes, dia] = c.fechaVencimiento
          .split("T")[0]
          .split("-")
          .map(Number);
        const cuando = antes ? "Mañana" : "Hoy";
        return {
          at: new Date(anio, mes - 1, dia - antes, HORA),
          title: c.esDado
            ? `${cuando} te paga ${c.persona}`
            : `${cuando} le pagás a ${c.persona}`,
          body: `Vence la cuota ${c.numero} de ${c.totalCuotas}.`,
        };
      }),
    )
    .filter((aviso) => aviso.at > ahora)
    .sort((a, b) => a.at - b.at)
    .slice(0, MAXIMO);
