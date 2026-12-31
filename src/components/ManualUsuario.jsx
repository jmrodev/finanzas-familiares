import { Share } from "@capacitor/share";

const ManualUsuario = ({ onClose }) => {
  const textoManual = `📱 MANUAL COMPLETO DE USUARIO - FINANZAS FAMILIARES

1️⃣ SEGURIDAD Y HUELLA DACTILAR
• Desbloqueo por Huella / PIN al abrir la aplicación.
• Bloqueo inteligente con tiempo de gracia (no se interrumpe al cargar datos o abrir selectores nativos).
• Bloqueo manual inmediato tocando el candado 🔒 arriba a la derecha.
• Modo Privacidad en el panel de inicio para difuminar (blur) los montos si hay personas cerca.

2️⃣ PANEL DE CONTROL Y RESUMEN
• Disponible Neto Real = Ingresos - Gastos + (Me deben - Yo debo).
• Alertas visuales de cuotas vencidas, cuotas que vencen hoy y próximos 7 días.

3️⃣ PRÉSTAMOS Y CUOTAS (WIZARD PASO A PASO)
• Paso 1: Elegís Préstamo Otorgado (Presté) o Recibido (Me prestaron), origen Efectivo o Tarjeta de crédito, y el familiar desde tu Agenda de contactos.
• Paso 2: Monto, cantidad de cuotas (1, 3, 6, 12, etc.) y fecha de 1er vencimiento.
• Paso 3: Revisión del cronograma con fechas DD/MM/AAAA y confirmación con huella.
• Cobro y Pago de Cuotas: Cada cuota impacta de inmediato en tus finanzas.
• Aviso por WhatsApp: Envío de comprobante preformateado con 1 toque.

4️⃣ INGRESOS Y GASTOS CON COMPROBANTES
• Registro categorizado con medio de pago.
• Foto de tickets y facturas directo desde la cámara o galería.

5️⃣ RESPALDO EN LA NUBE (FIREBASE Y GOOGLE SHEETS)
• Tus datos se guardan en tu cuenta de Google (Firebase). El celular tiene una copia y funciona sin conexión.
• La planilla de Google Sheets es una copia para consultar: lo que cambies ahí no vuelve a la app.
• Guardar respaldo: en Ajustes, arma un archivo con todo para guardarlo donde quieras.

6️⃣ BOTÓN REFRESCAR Y MODO OFFLINE
• Funciona 100% sin internet.
• Botón 🔄 Refrescar arriba para forzar sincronización bidireccional inmediata.

7️⃣ PASAR PRÉSTAMO A OTRO CELULAR
• Botón 🤝 Pasar a App para generar un código que tu familiar importa en su app.

Finanzas Familiares 2026`;
  const compartirManual = async () => {
    try {
      await Share.share({
        title: "Manual de Usuario - Finanzas Familiares",
        text: textoManual,
        dialogTitle: "Compartir Manual de Finanzas Familiares...",
      });
    } catch {
      if (navigator.clipboard) {
        navigator.clipboard.writeText(textoManual);
        alert("¡Manual copiado al portapapeles!");
      }
    }
  };
  return (
    <div
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        background: "#090d16",
        zIndex: 200,
        display: "flex",
        flexDirection: "column",
        paddingTop: "calc(var(--sat) + 8px)",
        paddingBottom: "calc(var(--sab) + 12px)",
        maxWidth: "480px",
        margin: "0 auto",
      }}
    >
      <div
        style={{
          padding: "14px 18px",
          background: "#0f172a",
          borderBottom: "1px solid #1e293b",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "8px",
          }}
        >
          <span
            style={{
              fontSize: "24px",
            }}
          >
            📖
          </span>
          <div>
            <h2
              style={{
                fontSize: "18px",
                fontWeight: 800,
                color: "#fff",
                margin: 0,
              }}
            >
              Manual Completo
            </h2>
            <p
              style={{
                fontSize: "11.5px",
                color: "#94a3b8",
                margin: 0,
              }}
            >
              Guía de uso • Finanzas Familiares
            </p>
          </div>
        </div>
        <div
          style={{
            display: "flex",
            gap: "8px",
          }}
        >
          <button
            onClick={compartirManual}
            style={{
              background: "linear-gradient(135deg, #7c3aed 0%, #6d28d9 100%)",
              color: "#fff",
              border: "none",
              borderRadius: "var(--radius-sm)",
              padding: "8px 12px",
              fontSize: "12px",
              fontWeight: 800,
              display: "flex",
              alignItems: "center",
              gap: "6px",
              cursor: "pointer",
              boxShadow: "0 2px 8px rgba(124, 58, 237, 0.4)",
            }}
            title="Compartir o enviar por cualquier app (WhatsApp, Mail, etc.)"
          >
            <span>📤</span> Enviar a...
          </button>
          <button
            onClick={onClose}
            style={{
              background: "#334155",
              color: "#fff",
              border: "none",
              borderRadius: "var(--radius-sm)",
              padding: "8px 12px",
              fontSize: "13px",
              fontWeight: 800,
              cursor: "pointer",
            }}
          >
            ✕ Cerrar
          </button>
        </div>
      </div>
      <div
        style={{
          flex: 1,
          overflowY: "auto",
          padding: "18px 20px",
          fontSize: "14.5px",
          color: "#e2e8f0",
          lineHeight: 1.65,
          display: "flex",
          flexDirection: "column",
          gap: "20px",
        }}
      >
        <section
          style={{
            background: "rgba(255,255,255,0.03)",
            padding: "16px",
            borderRadius: "12px",
            border: "1px solid rgba(255,255,255,0.07)",
          }}
        >
          <h3
            style={{
              color: "#38bdf8",
              fontSize: "17px",
              fontWeight: 800,
              marginBottom: "8px",
              display: "flex",
              alignItems: "center",
              gap: "6px",
            }}
          >
            <span>🔐</span> 1. Seguridad y Huella Dactilar
          </h3>
          <p
            style={{
              margin: "0 0 8px 0",
            }}
          >
            • <b>Desbloqueo Biométrico:</b> Al abrir la app te pide tu huella
            digital o el PIN del teléfono para garantizar que nadie más vea tus
            cuentas.
          </p>
          <p
            style={{
              margin: "0 0 8px 0",
            }}
          >
            • <b>Bloqueo Inteligente:</b> Si abrís la cámara, galería o WhatsApp
            para enviar un aviso, la app <u>no se bloquea en el acto</u>; te da
            1 minuto de gracia para que cargues tus datos tranquilo.
          </p>
          <p
            style={{
              margin: "0",
            }}
          >
            • <b>Candado Inmediato:</b> Tocando el icono <b>🔒</b> arriba a la
            derecha podés bloquear la app en cualquier momento.
          </p>
        </section>
        <section
          style={{
            background: "rgba(255,255,255,0.03)",
            padding: "16px",
            borderRadius: "12px",
            border: "1px solid rgba(255,255,255,0.07)",
          }}
        >
          <h3
            style={{
              color: "#4ade80",
              fontSize: "17px",
              fontWeight: 800,
              marginBottom: "8px",
              display: "flex",
              alignItems: "center",
              gap: "6px",
            }}
          >
            <span>🧙‍♂️</span> 2. Préstamos en Cuotas (Wizard)
          </h3>
          <p
            style={{
              margin: "0 0 8px 0",
            }}
          >
            El botón <b>➕ Nuevo Préstamo</b> te guía en 3 simples pasos:
          </p>
          <p
            style={{
              margin: "0 0 6px 0",
            }}
          >
            <b>Paso 1:</b> Elegí si prestaste o te prestaron, si fue en{" "}
            <b>Efectivo</b> o con <b>Tarjeta de Crédito</b>, y seleccioná al
            familiar directo desde tu <b>Agenda</b> de contactos.
          </p>
          <p
            style={{
              margin: "0 0 6px 0",
            }}
          >
            <b>Paso 2:</b> Ingresá el monto, la cantidad de cuotas y la{" "}
            <b>Fecha del 1er Vencimiento</b>.
          </p>
          <p
            style={{
              margin: "0",
            }}
          >
            <b>Paso 3:</b> Revisás el cronograma completo de cuotas calculadas
            (en formato <b>DD/MM/AAAA</b>) y confirmás con tu huella.
          </p>
        </section>
        <section
          style={{
            background: "rgba(255,255,255,0.03)",
            padding: "16px",
            borderRadius: "12px",
            border: "1px solid rgba(255,255,255,0.07)",
          }}
        >
          <h3
            style={{
              color: "#facc15",
              fontSize: "17px",
              fontWeight: 800,
              marginBottom: "8px",
              display: "flex",
              alignItems: "center",
              gap: "6px",
            }}
          >
            <span>💬</span> 3. Cobro de Cuotas y Avisos
          </h3>
          <p
            style={{
              margin: "0 0 8px 0",
            }}
          >
            • <b>Cronograma Individual:</b> Tocá <b>📅 Ver Cuotas</b> en
            cualquier tarjeta para ver el desglose de cada cuota.
          </p>
          <p
            style={{
              margin: "0 0 8px 0",
            }}
          >
            • <b>Registrar Cobro/Pago:</b> Al tocar <b>Cobrar Cuota</b> se
            descuenta el saldo y se genera automáticamente el ingreso/gasto en
            tu caja.
          </p>
          <p
            style={{
              margin: "0",
            }}
          >
            • <b>Aviso por WhatsApp:</b> Tocando <b>Aviso</b> se abre WhatsApp
            con un mensaje armado indicando cuota, monto, fecha de vencimiento y
            saldo restante.
          </p>
        </section>
        <section
          style={{
            background: "rgba(255,255,255,0.03)",
            padding: "16px",
            borderRadius: "12px",
            border: "1px solid rgba(255,255,255,0.07)",
          }}
        >
          <h3
            style={{
              color: "#f87171",
              fontSize: "17px",
              fontWeight: 800,
              marginBottom: "8px",
              display: "flex",
              alignItems: "center",
              gap: "6px",
            }}
          >
            <span>📷</span> 4. Gastos con Foto de Tickets
          </h3>
          <p
            style={{
              margin: "0 0 8px 0",
            }}
          >
            En la pestaña <b>Gastos</b> podés registrar egresos categorizados y
            adjuntar la <b>foto de la factura o ticket físico</b> sacándola con
            la cámara o desde tu galería.
          </p>
        </section>
        <section
          style={{
            background: "rgba(255,255,255,0.03)",
            padding: "16px",
            borderRadius: "12px",
            border: "1px solid rgba(255,255,255,0.07)",
          }}
        >
          <h3
            style={{
              color: "#60a5fa",
              fontSize: "17px",
              fontWeight: 800,
              marginBottom: "8px",
              display: "flex",
              alignItems: "center",
              gap: "6px",
            }}
          >
            <span>☁️</span> 5. Nube (Google Sheets & Firebase)
          </h3>
          <p
            style={{
              margin: "0 0 8px 0",
            }}
          >
            • <b>Google Sheets:</b> Es una copia para consultar. Lo que cambies
            ahí no vuelve a la app.
          </p>
          <p
            style={{
              margin: "0 0 8px 0",
            }}
          >
            • <b>Firebase:</b> Tus datos se guardan en tu cuenta de Google. El
            celular tiene una copia y funciona sin conexión.
          </p>
          <p
            style={{
              margin: "0",
            }}
          >
            • <b>🔄 Botón Refrescar:</b> Arriba en la barra principal tenés el
            botón azul para forzar la actualización de datos entre el teléfono y
            la nube en 1 toque.
          </p>
        </section>
        <section
          style={{
            background: "rgba(255,255,255,0.03)",
            padding: "16px",
            borderRadius: "12px",
            border: "1px solid rgba(255,255,255,0.07)",
          }}
        >
          <h3
            style={{
              color: "#c084fc",
              fontSize: "17px",
              fontWeight: 800,
              marginBottom: "8px",
              display: "flex",
              alignItems: "center",
              gap: "6px",
            }}
          >
            <span>🤝</span> 6. Pasar Registro a Otro Celular
          </h3>
          <p
            style={{
              margin: "0",
            }}
          >
            Tocá <b>🤝 Pasar a App</b> en un préstamo para enviarle un código
            por WhatsApp al familiar. Al tocar <b>📥 Importar</b> en su
            teléfono, se carga automáticamente con el mismo cronograma de
            cuotas.
          </p>
        </section>
        <div
          style={{
            textAlign: "center",
            padding: "10px 0 20px 0",
            color: "#64748b",
            fontSize: "12px",
          }}
        >
          Finanzas Familiares • Versión 2026
        </div>
      </div>
    </div>
  );
};

export default ManualUsuario;
