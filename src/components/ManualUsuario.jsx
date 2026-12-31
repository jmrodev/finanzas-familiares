import { Share } from "@capacitor/share";
import { Share2, X } from "lucide-react";

const SECCIONES = [
  [
    "Seguridad",
    [
      "La huella o el PIN se piden para abrir la app, mostrar los montos y eliminar.",
      "Si salís a la cámara, la galería o WhatsApp, tenés 1 minuto antes de que se bloquee.",
      "Con el candado de arriba la bloqueás en el momento.",
    ],
  ],
  [
    "Inicio",
    [
      "Dinero disponible es todo lo que entró menos lo que salió. Lo pagado con tarjeta de crédito se muestra aparte porque se paga con el resumen.",
      "Los montos de Inicio arrancan ocultos. Tocá Mostrar para verlos.",
      "En Próximos vencimientos están las cuotas atrasadas y las de los próximos 30 días. Tocá una para ir al préstamo.",
      "Más abajo ves en qué se fue el dinero cada mes, comparado con el anterior.",
      "Si aceptás los avisos, el celular te recuerda cada cuota y gasto fijo el día anterior y el mismo día.",
    ],
  ],
  [
    "Préstamos y cuotas",
    [
      "Con Nuevo cargás un préstamo en 3 pasos: la persona, el monto con las cuotas y la revisión final.",
      "Podés elegir a la persona de tus contactos.",
      "Con Cobrar o Pagar registrás una cuota: baja el saldo y se anota solo el ingreso o el gasto.",
      "Al marcar un préstamo como saldado podés anotar el dinero que faltaba o cerrarlo sin anotar nada.",
      "Con Ver cuotas ves todas las fechas. En Más podés editar, marcar como saldado, pasar a otro celular o eliminar.",
      "Al cargarlo elegís si se devuelve en pesos, en pesos con inflación o en dólares. En pesos se devuelve lo mismo que se prestó.",
      "Con inflación, cada cuota sube igual que la UVA. No es un interés, y al cobrar podés cambiar el monto o cobrar sin ajuste.",
      "Los dólares se muestran aparte. Lo que se paga en dólares no cambia el dinero disponible, que está en pesos.",
      "Si te prestan la tarjeta para una compra, queda como deuda y no suma al dinero disponible. Baja cuando pagás cada cuota.",
      "Con Avisar se abre WhatsApp con el mensaje de la cuota ya escrito.",
    ],
  ],
  [
    "Ingresos y gastos",
    [
      "Con el botón Gasto, abajo a la derecha, cargás uno desde cualquier pantalla: monto, categoría y listo.",
      "Con Fijos, en Gastos, cargás lo que pagás todos los meses. Cuando se acerca la fecha aparece en Inicio para que lo anotes, y ahí corregís el monto si cambió.",
      "Con Poner topes, en Inicio, elegís cuánto querés gastar por categoría. Te aviso al llegar al 80% y al pasarte.",
      "Se agrupan por mes y se pueden buscar o filtrar por categoría. Tocá uno para ver el detalle, editarlo o eliminarlo.",
      "Si te equivocás al cobrar, pagar o eliminar, tocá Deshacer en el mensaje que aparece abajo.",
      "Con Completar con foto, en un gasto nuevo, la IA de Google lee el ticket y completa monto, comercio, fecha y categoría. Revisalos antes de guardar.",
      "La IA necesita internet y tu cuenta de Google. Se activa, se prueba y se desactiva en Ajustes.",
      "A los gastos les podés sumar fotos del ticket desde la cámara o la galería.",
    ],
  ],
  [
    "Descuentos del sueldo",
    [
      "Si comprás en un comercio que te lo descuenta del sueldo, cargá el gasto con el medio de pago Descuento de sueldo, el comercio y las cuotas.",
      "No resta del dinero disponible. Al cobrar, cargá lo que te depositaron, que ya viene con los descuentos.",
      "En Gastos, con Descuentos, controlás el resumen: tildá cada crédito que figure, corregí el monto si vino otro y agregá los que falten.",
      "Lo que no vino pasa al mes siguiente. Con el total del resumen, la app te dice si coincide.",
    ],
  ],
  [
    "Pasar un préstamo a otro celular",
    [
      "En el préstamo, tocá Más y después Pasar a otro celular. Se manda un código por WhatsApp.",
      "La otra persona toca Importar en Préstamos y pega el código. Le queda con las mismas cuotas.",
    ],
  ],
  [
    "Cuenta familiar",
    [
      "Cada persona usa su celular con su cuenta de Google y todas ven los mismos préstamos, gastos e ingresos.",
      "En Ajustes, una persona la crea y toca Invitar. Las demás tocan Tengo un código.",
      "Cada código sirve una sola vez y vence a las 48 horas.",
      "Al salir podés llevarte una copia de lo de la familia.",
    ],
  ],
  [
    "Nube y archivos",
    [
      "La app funciona sin internet.",
      "Con tu cuenta de Google conectada, tus datos se guardan en Firebase. El celular tiene una copia.",
      "Con Exportar a Excel armás una planilla para mirar o imprimir. También se abre con Google Sheets.",
      "Con Guardar respaldo, en Ajustes, armás un archivo con todo para guardarlo donde quieras.",
      "Con el botón de refrescar, arriba, se envía lo que esté pendiente.",
    ],
  ],
];

const textoManual = [
  "Manual de Finanzas Familiares",
  ...SECCIONES.map(
    ([titulo, puntos]) =>
      `*${titulo}*\n${puntos.map((p) => `- ${p}`).join("\n")}`,
  ),
].join("\n\n");

const ManualUsuario = ({ onClose }) => {
  const compartirManual = async () => {
    try {
      await Share.share({
        title: "Manual de Finanzas Familiares",
        text: textoManual,
        dialogTitle: "Compartir manual",
      });
    } catch {
      if (navigator.clipboard) {
        navigator.clipboard.writeText(textoManual);
        alert("¡Manual copiado al portapapeles!");
      }
    }
  };
  return (
    <div className="manual">
      <div className="hoja-encabezado">
        <h2>Manual</h2>
        <button className="btn" onClick={compartirManual}>
          <Share2 size={16} /> Compartir
        </button>
        <button className="btn-icono" onClick={onClose} aria-label="Cerrar">
          <X size={20} />
        </button>
      </div>
      <div className="manual-texto">
        {SECCIONES.map(([titulo, puntos]) => (
          <section key={titulo}>
            <h3>{titulo}</h3>
            <ul>
              {puntos.map((punto) => (
                <li key={punto}>{punto}</li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
};

export default ManualUsuario;
