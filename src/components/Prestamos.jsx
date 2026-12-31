import { useEffect, useState } from "react";
import { Contacts } from "@capacitor-community/contacts";
import {
  leerRegistros,
  agregarRegistro,
  pagarCuota,
  actualizarPrestamo,
  eliminarPrestamo,
} from "../services/datos";
import { confirmarConHuella } from "../services/biometria";
import {
  generarCodigoPrestamo,
  leerCodigoPrestamo,
  importarPrestamo,
} from "../services/prestamoCompartido";
import { formatearFecha } from "../utils/fecha";
import { labelStyle, inputStyle } from "./estilosFormulario";

const Prestamos = ({ onDataChanged }) => {
  var Ge;
  const [prestamos, setPrestamos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [mostrarFormulario, setMostrarFormulario] = useState(false);
  const [paso, setPaso] = useState(1);
  const [mostrarImportar, setMostrarImportar] = useState(false);
  const [codigoImportar, setCodigoImportar] = useState("");
  const [nombreImportar, setNombreImportar] = useState("");
  const [prestamoImportado, setPrestamoImportado] = useState(null);
  const [prestamoEditando, setPrestamoEditando] = useState(null);
  const [expandidoId, setExpandidoId] = useState(null);
  const [form, setForm] = useState({
    tipo: "Dado (Presté)",
    origenDinero: "Efectivo",
    familiar: "",
    telefono: "",
    monto: "",
    saldo: "",
    cantidadCuotas: "1",
    frecuencia: "Mensual",
    fechaPrimerVencimiento: (() => {
      const j = new Date();
      j.setMonth(j.getMonth() + 1);
      return j.toISOString().split("T")[0];
    })(),
    fechaRegistro: new Date().toISOString().split("T")[0],
    estado: "Pendiente",
    observaciones: "",
  });
  const cargarPrestamos = async () => {
    try {
      setCargando(true);
      const j = await leerRegistros("Prestamos");
      setPrestamos(j);
    } catch (j) {
      console.error(j);
    } finally {
      setCargando(false);
    }
  };
  useEffect(() => {
    cargarPrestamos();
  }, []);
  const abrirNuevo = () => {
    setPrestamoEditando(null);
    setPaso(1);
    const j = new Date();
    j.setMonth(j.getMonth() + 1);
    setForm({
      tipo: "Dado (Presté)",
      origenDinero: "Efectivo",
      familiar: "",
      telefono: "",
      monto: "",
      saldo: "",
      cantidadCuotas: "1",
      frecuencia: "Mensual",
      fechaPrimerVencimiento: j.toISOString().split("T")[0],
      fechaRegistro: new Date().toISOString().split("T")[0],
      estado: "Pendiente",
      observaciones: "",
    });
    setMostrarFormulario(true);
  };
  const abrirEditar = async (j) => {
    if (
      !(await confirmarConHuella(
        `editar el préstamo de ${j["Familiar/Persona"] || "Familiar"}`,
      ))
    ) {
      return;
    }
    const He = Array.isArray(j.Cuotas) ? j.Cuotas : [];
    setPrestamoEditando(j);
    setPaso(1);
    setForm({
      tipo: j.Tipo || j["Tipo (Dado/Recibido)"] || "Dado (Presté)",
      origenDinero: j.Origen || "Efectivo",
      familiar: j["Familiar/Persona"] || j.Familiar || "",
      telefono: j.Teléfono || j.Telefono || "",
      monto: j["Monto Total"] || j.Monto || "",
      saldo:
        j["Saldo Pendiente"] || j.Saldo || j["Monto Total"] || j.Monto || "",
      cantidadCuotas: String(He.length > 0 ? He.length : 1),
      frecuencia: "Mensual",
      fechaPrimerVencimiento:
        He[0]?.fechaVencimiento ||
        j.Fecha ||
        new Date().toISOString().split("T")[0],
      fechaRegistro: j.Fecha || new Date().toISOString().split("T")[0],
      estado: j.Estado || "Pendiente",
      observaciones: j.Observaciones || "",
    });
    setMostrarFormulario(true);
  };
  const eliminar = async (j) => {
    if (
      await confirmarConHuella(
        `ELIMINAR definitivamente el préstamo de ${j["Familiar/Persona"] || "Familiar"}`,
      )
    ) {
      await eliminarPrestamo(j.ID);
      await cargarPrestamos();
      if (onDataChanged) {
        onDataChanged();
      }
    }
  };
  const saldar = async (j) => {
    if (
      !(await confirmarConHuella(
        `marcar como TOTALMENTE SALDADO el préstamo de ${j["Familiar/Persona"] || "Familiar"}`,
      ))
    ) {
      return;
    }
    let He = Array.isArray(j.Cuotas)
      ? j.Cuotas.map((tt) => ({
          ...tt,
          estado: "Pagada",
          fechaPago: new Date().toISOString().split("T")[0],
        }))
      : [];
    await actualizarPrestamo(j.ID, {
      "Saldo Pendiente": "0",
      Estado: "Cancelado",
      Cuotas: He,
    });
    await cargarPrestamos();
    if (onDataChanged) {
      onDataChanged();
    }
  };
  const pagar = async (j, De) => {
    const He = j["Familiar/Persona"] || j.Familiar || "Familiar";
    const mt =
      String(j.Tipo || "")
        .toLowerCase()
        .includes("dado") ||
      String(j.Tipo || "")
        .toLowerCase()
        .includes("presté")
        ? `registrar COBRO de Cuota ${De.numero} ($${De.monto}) de ${He}`
        : `registrar PAGO de Cuota ${De.numero} ($${De.monto}) a ${He}`;
    if (await confirmarConHuella(mt)) {
      try {
        await pagarCuota(j.ID, De.numero);
        await cargarPrestamos();
        if (onDataChanged) {
          onDataChanged();
        }
      } catch (Nt) {
        alert("Error al registrar pago de cuota: " + Nt.message);
      }
    }
  };
  const elegirContacto = async () => {
    try {
      let tt = await Contacts.checkPermissions();
      if (tt.contacts !== "granted") {
        tt = await Contacts.requestPermissions();
      }
      if (tt.contacts !== "granted") {
        alert("Activa el permiso de Contactos en Ajustes de la App.");
        return;
      }
      const mt = await Contacts.pickContact({
        projection: {
          name: true,
          phones: true,
        },
      });
      if (mt && mt.contact) {
        const Ct = mt.contact;
        const Nt =
          Ct.name?.display ||
          `${Ct.name?.given || ""} ${Ct.name?.family || ""}`.trim() ||
          "";
        const bt = Ct.phones && Ct.phones.length > 0 ? Ct.phones[0].number : "";
        setForm((nt) => ({
          ...nt,
          familiar: Nt || nt.familiar,
          telefono: bt || nt.telefono,
        }));
      }
    } catch (tt) {
      console.warn("Error seleccionando contacto:", tt);
    }
  };
  const handleChange = (j) =>
    setForm({
      ...form,
      [j.target.name]: j.target.value,
    });
  const generarCuotas = (j, De, He, tt) => {
    const mt = Math.max(1, parseInt(De, 10) || 1);
    const Ct = Math.round((parseFloat(j) / mt) * 100) / 100;
    const [Nt, bt, nt] = (He || new Date().toISOString().split("T")[0])
      .split("-")
      .map(Number);
    const zt = [];
    for (let hn = 1; hn <= mt; hn++) {
      const ft = new Date(Nt, bt - 1, nt);
      if (tt === "Quincenal") {
        ft.setDate(nt + (hn - 1) * 15);
      } else if (tt === "Semanal") {
        ft.setDate(nt + (hn - 1) * 7);
      } else {
        ft.setMonth(bt - 1 + (hn - 1));
      }
      const Xe = ft.toISOString().split("T")[0];
      zt.push({
        numero: hn,
        totalCuotas: mt,
        monto: Ct,
        fechaVencimiento: Xe,
        fechaPago: null,
        estado: "Pendiente",
      });
    }
    return zt;
  };
  const guardar = async () => {
    if (!form.familiar || !form.monto) {
      return alert("Completar persona y monto");
    }
    if (
      await confirmarConHuella(
        prestamoEditando ? "guardar los cambios" : "crear este nuevo préstamo",
      )
    ) {
      setGuardando(true);
      try {
        const He = generarCuotas(
          form.monto,
          form.cantidadCuotas,
          form.fechaPrimerVencimiento,
          form.frecuencia,
        );
        const mt =
          `[${form.origenDinero === "Tarjeta de Crédito" ? "💳 Tarjeta" : "💵 Efectivo"}] ${form.observaciones || ""}`.trim();
        if (prestamoEditando) {
          await actualizarPrestamo(prestamoEditando.ID, {
            Fecha: form.fechaRegistro,
            Tipo: form.tipo,
            Origen: form.origenDinero,
            "Familiar/Persona": form.familiar,
            Teléfono: form.telefono || "-",
            "Monto Total": form.monto,
            "Saldo Pendiente": form.saldo !== "" ? form.saldo : form.monto,
            Estado: form.estado,
            Observaciones: mt,
            Cuotas: He,
          });
        } else {
          const Ct = `P-${Date.now().toString().slice(-4)}`;
          await agregarRegistro(
            "Prestamos",
            [
              Ct,
              form.fechaRegistro,
              form.tipo,
              form.familiar,
              form.telefono || "-",
              form.monto,
              form.saldo !== "" ? form.saldo : form.monto,
              form.estado,
              mt,
              JSON.stringify(He),
            ],
            He,
          );
          const Nt = form.tipo.includes("Dado") || form.tipo.includes("Presté");
          const bt = parseInt(form.cantidadCuotas, 10) || 1;
          if (Nt) {
            if (form.origenDinero === "Tarjeta de Crédito") {
              await agregarRegistro("Gastos", [
                form.fechaRegistro,
                "Préstamos / Tarjeta",
                `Compra en tarjeta (${bt} cuotas) para ${form.familiar} (${Ct})`,
                form.monto,
                "Juan",
                "Tarjeta de Crédito",
                "-",
              ]);
            } else {
              await agregarRegistro("Gastos", [
                form.fechaRegistro,
                "Préstamos",
                `Préstamo otorgado a ${form.familiar} (${Ct})`,
                form.monto,
                "Juan",
                "Efectivo",
                "-",
              ]);
            }
          } else {
            await agregarRegistro("Ingresos", [
              form.fechaRegistro,
              "Préstamo Recibido",
              `Préstamo recibido de ${form.familiar} (${Ct})`,
              form.monto,
              "Juan",
              form.origenDinero === "Tarjeta de Crédito"
                ? "Tarjeta de Crédito"
                : "Efectivo",
            ]);
          }
        }
        setMostrarFormulario(false);
        await cargarPrestamos();
        if (onDataChanged) {
          onDataChanged();
        }
      } catch (He) {
        alert("Error: " + He.message);
      } finally {
        setGuardando(false);
      }
    }
  };
  const enviarWhatsApp = (j, De) => {
    const He = String(j.Teléfono || j.Telefono || j.telefono || "").replace(
      /[^0-9]/g,
      "",
    );
    const tt =
      String(j.Tipo || j["Tipo (Dado/Recibido)"] || "").includes("Dado") ||
      String(j.Tipo || "").includes("Presté");
    const mt = j["Familiar/Persona"] || j.Familiar || j.Persona || "Familiar";
    const Ct = parseFloat(
      j["Saldo Pendiente"] || j.Saldo || j["Monto Total"] || j.Monto || 0,
    ).toLocaleString();
    const bt = (
      Array.isArray(j.Cuotas) && j.Cuotas.length > 0
        ? j.Cuotas
        : [
            {
              numero: 1,
              totalCuotas: 1,
              monto: j["Monto Total"] || 0,
              fechaVencimiento: j.Fecha,
              estado: j.Estado,
            },
          ]
    ).length;
    let nt = "";
    if (De) {
      const ft = parseFloat(De.monto || 0).toLocaleString();
      const Xe = De.estado === "Pagada" ? "✅ Pagada" : "⏳ Pendiente de pago";
      if (tt) {
        nt = `Hola ${mt}! Te comparto el detalle de tu cuota familiar:

📌 *Préstamo Otorgado*
🔢 Cuota: *${De.numero} de ${bt}*
💵 Valor de cuota: *$${ft}*
📅 Vencimiento: *${formatearFecha(De.fechaVencimiento)}*
⏳ Saldo total restante: *$${Ct}*
🏷️ Estado: *${Xe}*

Cualquier duda avisame! 🙌`;
      } else {
        nt = `Hola ${mt}! Te comparto el comprobante/aviso de mi cuota:

📌 *Préstamo Recibido*
🔢 Cuota: *${De.numero} de ${bt}*
💵 Valor de cuota: *$${ft}*
📅 Vencimiento: *${formatearFecha(De.fechaVencimiento)}*
⏳ Saldo total pendiente: *$${Ct}*
🏷️ Estado: *${Xe}*

Muchas gracias! 🙏`;
      }
    } else {
      const ft = parseFloat(j["Monto Total"] || j.Monto || 0).toLocaleString();
      if (tt) {
        nt = `Hola ${mt}! Te paso el resumen del registro familiar:

📌 *Préstamo Otorgado*
📅 Fecha: ${formatearFecha(j.Fecha)}
💵 Monto original: $${ft}
⏳ Saldo pendiente: $${Ct}
🏷️ Estado: *${j.Estado || "Pendiente"}*

Cualquier duda avisame! 🙌`;
      } else {
        nt = `Hola ${mt}! Te paso el comprobante del registro familiar:

📌 *Préstamo Recibido*
📅 Fecha: ${formatearFecha(j.Fecha)}
💵 Monto que me prestaste: $${ft}
⏳ Saldo pendiente: $${Ct}
🏷️ Estado: *${j.Estado || "Pendiente"}*

Muchas gracias! 🙏`;
      }
    }
    const zt = encodeURIComponent(nt);
    const hn = He
      ? `https://wa.me/${He}?text=${zt}`
      : `https://wa.me/?text=${zt}`;
    window.open(hn, "_blank");
  };
  const obtenerCuotas = (j) => {
    if (Array.isArray(j.Cuotas) && j.Cuotas.length > 0) {
      return j.Cuotas;
    }
    if (typeof j.Cuotas == "string") {
      try {
        const tt = JSON.parse(j.Cuotas);
        if (Array.isArray(tt) && tt.length > 0) {
          return tt;
        }
      } catch {}
    }
    const De = parseFloat(j["Monto Total"] || j.Monto || 0);
    const He = parseFloat(
      j["Saldo Pendiente"] || j.Saldo || j["Monto Total"] || j.Monto || 0,
    );
    return [
      {
        numero: 1,
        totalCuotas: 1,
        monto: De,
        fechaVencimiento: j.Fecha || new Date().toISOString().split("T")[0],
        fechaPago: He === 0 ? j.Fecha : null,
        estado: He === 0 ? "Pagada" : j.Estado || "Pendiente",
      },
    ];
  };
  const estadoCuota = (j) => {
    if (j.estado === "Pagada") {
      return {
        label: "Pagada",
        color: "#16a34a",
      };
    }
    const De = new Date();
    const He = `${De.getFullYear()}-${String(De.getMonth() + 1).padStart(2, "0")}-${String(De.getDate()).padStart(2, "0")}`;
    const tt = j.fechaVencimiento;
    if (tt === He) {
      return {
        label: "Vence HOY",
        color: "#ea580c",
      };
    }
    const mt = new Date(De.getFullYear(), De.getMonth(), De.getDate());
    const [Ct, Nt, bt] = tt.split("-").map(Number);
    const nt = new Date(Ct, Nt - 1, bt);
    const zt = Math.round((nt - mt) / 86400000);
    if (zt < 0) {
      return {
        label: `Vencida (${Math.abs(zt)}d)`,
        color: "#dc2626",
      };
    } else if (zt <= 7) {
      return {
        label: `Vence en ${zt}d`,
        color: "#d97706",
      };
    } else {
      return {
        label: `Vence ${tt}`,
        color: "#2563eb",
      };
    }
  };
  const compartirPrestamo = (j) => {
    const De = String(j.Teléfono || j.Telefono || j.telefono || "").replace(
      /[^0-9]/g,
      "",
    );
    const He = j["Familiar/Persona"] || j.Familiar || "Familiar";
    const tt =
      String(j.Tipo || "")
        .toLowerCase()
        .includes("dado") ||
      String(j.Tipo || "")
        .toLowerCase()
        .includes("presté");
    const mt = generarCodigoPrestamo(j, "Yo");
    const Ct = parseFloat(j["Monto Total"] || j.Monto || 0).toLocaleString();
    const Nt =
      Array.isArray(j.Cuotas) && j.Cuotas.length > 0 ? j.Cuotas.length : 1;
    let bt = `🤝 *Registro Familiar Compartido*
`;
    bt += `Hola ${He}! Te comparto el registro del préstamo de *$${Ct}* (${Nt} cuotas) para tu app de Finanzas Familiares:

`;
    bt += `📲 *Para agregarlo a tu app:*
1. Copiá el siguiente código completo.
2. Abrí la app > Préstamos > *📥 Importar* y pegalo.

`;
    bt += `🔑 *CÓDIGO DE IMPORTACIÓN:*
${mt}

`;
    bt += `(Al pegarlo, se configurará automáticamente como ${tt ? "deuda tuya hacia mí" : "préstamo a tu favor"}).`;
    const nt = encodeURIComponent(bt);
    const zt = De
      ? `https://wa.me/${De}?text=${nt}`
      : `https://wa.me/?text=${nt}`;
    window.open(zt, "_blank");
  };
  const leerCodigo = () => {
    try {
      if (!codigoImportar.trim()) {
        return alert("Pegá el código de préstamo primero");
      }
      const datos = leerCodigoPrestamo(codigoImportar);
      setPrestamoImportado(datos);
    } catch (j) {
      alert(j.message);
    }
  };
  const confirmarImportacion = async () => {
    if (
      !!prestamoImportado &&
      !!(await confirmarConHuella("importar este préstamo a tu app"))
    ) {
      try {
        await importarPrestamo(prestamoImportado, nombreImportar.trim());
        setMostrarImportar(false);
        setCodigoImportar("");
        setPrestamoImportado(null);
        setNombreImportar("");
        await cargarPrestamos();
        if (onDataChanged) {
          onDataChanged();
        }
        alert("¡Préstamo y cuotas importados exitosamente!");
      } catch (De) {
        alert("Error importando préstamo: " + De.message);
      }
    }
  };
  const cuotasPrevias = form.monto
    ? generarCuotas(
        form.monto,
        form.cantidadCuotas,
        form.fechaPrimerVencimiento,
        form.frecuencia,
      )
    : [];
  return (
    <div>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: "16px",
        }}
      >
        <h3
          style={{
            fontSize: "18px",
            fontWeight: 800,
          }}
        >
          🤝 Préstamos y Cuotas
        </h3>
        <div
          style={{
            display: "flex",
            gap: "6px",
          }}
        >
          <button
            onClick={() => {
              setMostrarImportar(true);
              setPrestamoImportado(null);
              setCodigoImportar("");
            }}
            style={{
              background: "#1e293b",
              color: "#38bdf8",
              border: "1px solid #38bdf8",
              padding: "8px 10px",
              borderRadius: "var(--radius-sm)",
              fontWeight: 700,
              fontSize: "12px",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              gap: "4px",
            }}
            title="Importar registro recibido por WhatsApp"
          >
            <span>📥</span> Importar
          </button>
          <button
            onClick={abrirNuevo}
            style={{
              background: "var(--primary)",
              color: "#fff",
              border: "none",
              padding: "8px 12px",
              borderRadius: "var(--radius-sm)",
              fontWeight: 700,
              fontSize: "12px",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              gap: "4px",
            }}
          >
            <span>➕</span> Nuevo Préstamo
          </button>
        </div>
      </div>
      {mostrarFormulario && (
        <div className="modal-overlay">
          <div
            className="bottom-sheet"
            style={{
              maxWidth: "440px",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: "12px",
              }}
            >
              <div>
                <h4
                  style={{
                    fontSize: "16px",
                    fontWeight: 800,
                    color: "#fff",
                  }}
                >
                  {prestamoEditando
                    ? "✏️ Editar Préstamo"
                    : "✨ Nuevo Préstamo (Paso a Paso)"}
                </h4>
                <div
                  style={{
                    fontSize: "11px",
                    color: "var(--text-muted)",
                    marginTop: "2px",
                  }}
                >
                  Paso {paso} de 3 •{" "}
                  {paso === 1
                    ? "¿Quién y Qué?"
                    : paso === 2
                      ? "Forma de Pago y Cuotas"
                      : "Resumen y Confirmación"}
                </div>
              </div>
              <button
                onClick={() => setMostrarFormulario(false)}
                style={{
                  background: "none",
                  border: "none",
                  color: "var(--text-muted)",
                  fontSize: "20px",
                  cursor: "pointer",
                }}
              >
                ✕
              </button>
            </div>
            <div
              style={{
                display: "flex",
                gap: "6px",
                marginBottom: "16px",
              }}
            >
              <div
                style={{
                  flex: 1,
                  height: "4px",
                  borderRadius: "2px",
                  background:
                    paso >= 1 ? "var(--primary)" : "rgba(255,255,255,0.1)",
                }}
              />
              <div
                style={{
                  flex: 1,
                  height: "4px",
                  borderRadius: "2px",
                  background:
                    paso >= 2 ? "var(--primary)" : "rgba(255,255,255,0.1)",
                }}
              />
              <div
                style={{
                  flex: 1,
                  height: "4px",
                  borderRadius: "2px",
                  background:
                    paso >= 3 ? "var(--primary)" : "rgba(255,255,255,0.1)",
                }}
              />
            </div>
            {paso === 1 && (
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "12px",
                }}
              >
                <div>
                  <label style={labelStyle}>¿Qué tipo de movimiento es?</label>
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "1fr 1fr",
                      gap: "8px",
                    }}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setForm({
                          ...form,
                          tipo: "Dado (Presté)",
                        })
                      }
                      style={{
                        padding: "10px",
                        borderRadius: "var(--radius-sm)",
                        border: form.tipo.includes("Dado")
                          ? "2px solid #22c55e"
                          : "1px solid var(--border)",
                        background: form.tipo.includes("Dado")
                          ? "rgba(34,197,94,0.15)"
                          : "var(--bg-card)",
                        color: "#fff",
                        fontWeight: 800,
                        fontSize: "12px",
                        cursor: "pointer",
                      }}
                    >
                      🟢 Yo presté dinero
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setForm({
                          ...form,
                          tipo: "Recibido (Me prestaron)",
                        })
                      }
                      style={{
                        padding: "10px",
                        borderRadius: "var(--radius-sm)",
                        border: form.tipo.includes("Recibido")
                          ? "2px solid #ef4444"
                          : "1px solid var(--border)",
                        background: form.tipo.includes("Recibido")
                          ? "rgba(239,68,68,0.15)"
                          : "var(--bg-card)",
                        color: "#fff",
                        fontWeight: 800,
                        fontSize: "12px",
                        cursor: "pointer",
                      }}
                    >
                      🔴 Me prestaron
                    </button>
                  </div>
                </div>
                <div>
                  <label style={labelStyle}>¿Cómo se dio el dinero?</label>
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "1fr 1fr",
                      gap: "8px",
                    }}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setForm({
                          ...form,
                          origenDinero: "Efectivo",
                        })
                      }
                      style={{
                        padding: "9px",
                        borderRadius: "var(--radius-sm)",
                        border:
                          form.origenDinero === "Efectivo"
                            ? "2px solid #38bdf8"
                            : "1px solid var(--border)",
                        background:
                          form.origenDinero === "Efectivo"
                            ? "rgba(56,189,248,0.15)"
                            : "var(--bg-card)",
                        color: "#fff",
                        fontWeight: 700,
                        fontSize: "12px",
                        cursor: "pointer",
                      }}
                    >
                      💵 Efectivo / Transf.
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setForm({
                          ...form,
                          origenDinero: "Tarjeta de Crédito",
                        })
                      }
                      style={{
                        padding: "9px",
                        borderRadius: "var(--radius-sm)",
                        border:
                          form.origenDinero === "Tarjeta de Crédito"
                            ? "2px solid #a855f7"
                            : "1px solid var(--border)",
                        background:
                          form.origenDinero === "Tarjeta de Crédito"
                            ? "rgba(168,85,247,0.15)"
                            : "var(--bg-card)",
                        color: "#fff",
                        fontWeight: 700,
                        fontSize: "12px",
                        cursor: "pointer",
                      }}
                    >
                      💳 Le presté mi Tarjeta
                    </button>
                  </div>
                </div>
                <div>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      marginBottom: "4px",
                    }}
                  >
                    <label style={labelStyle}>Familiar / Persona *</label>
                    <button
                      type="button"
                      onClick={elegirContacto}
                      style={{
                        background: "#3b82f6",
                        color: "#fff",
                        border: "none",
                        padding: "3px 8px",
                        borderRadius: "var(--radius-sm)",
                        fontSize: "11px",
                        fontWeight: 700,
                        cursor: "pointer",
                      }}
                    >
                      📖 Agenda del Teléfono
                    </button>
                  </div>
                  <input
                    type="text"
                    name="familiar"
                    placeholder="Ej: Hermano, Mamá, Juan..."
                    value={form.familiar}
                    onChange={handleChange}
                    style={inputStyle}
                    required={true}
                  />
                </div>
                <div>
                  <label style={labelStyle}>
                    Teléfono / WhatsApp (Opcional)
                  </label>
                  <input
                    type="tel"
                    name="telefono"
                    placeholder="Ej: +54 9 249 452-3129"
                    value={form.telefono}
                    onChange={handleChange}
                    style={inputStyle}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (!form.familiar) {
                      return alert("Por favor ingresá el nombre de la persona");
                    }
                    setPaso(2);
                  }}
                  style={{
                    background: "var(--primary)",
                    color: "#fff",
                    padding: "12px",
                    borderRadius: "var(--radius-sm)",
                    border: "none",
                    fontWeight: 800,
                    marginTop: "8px",
                    cursor: "pointer",
                  }}
                >
                  Siguiente: Monto y Cuotas ➜
                </button>
              </div>
            )}
            {paso === 2 && (
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "12px",
                }}
              >
                <div>
                  <label style={labelStyle}>
                    Monto Total del Préstamo ($) *
                  </label>
                  <input
                    type="number"
                    step="any"
                    name="monto"
                    placeholder="Ej: 30000"
                    value={form.monto}
                    onChange={handleChange}
                    style={{
                      ...inputStyle,
                      fontSize: "18px",
                      fontWeight: 800,
                      color: "#4ade80",
                    }}
                    required={true}
                  />
                </div>
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "1fr 1fr",
                    gap: "8px",
                  }}
                >
                  <div>
                    <label style={labelStyle}>Cantidad de Cuotas</label>
                    <input
                      type="number"
                      min="1"
                      max="60"
                      name="cantidadCuotas"
                      value={form.cantidadCuotas}
                      onChange={handleChange}
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label style={labelStyle}>Frecuencia</label>
                    <select
                      name="frecuencia"
                      value={form.frecuencia}
                      onChange={handleChange}
                      style={inputStyle}
                    >
                      <option value="Mensual">🗓️ Mensual</option>
                      <option value="Quincenal">📅 Quincenal</option>
                      <option value="Semanal">📆 Semanal</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label style={labelStyle}>
                    📅 ¿Cuándo vence la PRIMERA cuota?
                  </label>
                  <input
                    type="date"
                    name="fechaPrimerVencimiento"
                    value={form.fechaPrimerVencimiento}
                    onChange={handleChange}
                    style={inputStyle}
                  />
                  <span
                    style={{
                      fontSize: "10.5px",
                      color: "var(--text-muted)",
                      marginTop: "2px",
                      display: "block",
                    }}
                  >
                    (Las cuotas siguientes se calcularán automáticamente mes a
                    mes a partir de esta fecha).
                  </span>
                </div>
                <div>
                  <label style={labelStyle}>
                    Motivo / Observaciones (Opcional)
                  </label>
                  <input
                    type="text"
                    name="observaciones"
                    placeholder="Ej: Compra de repuesto, cuota heladera..."
                    value={form.observaciones}
                    onChange={handleChange}
                    style={inputStyle}
                  />
                </div>
                <div
                  style={{
                    display: "flex",
                    gap: "8px",
                    marginTop: "6px",
                  }}
                >
                  <button
                    type="button"
                    onClick={() => setPaso(1)}
                    style={{
                      flex: 1,
                      padding: "12px",
                      background: "#334155",
                      color: "#fff",
                      border: "none",
                      borderRadius: "var(--radius-sm)",
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    ⬅ Atrás
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (!form.monto || parseFloat(form.monto) <= 0) {
                        return alert("Ingresá un monto válido");
                      }
                      setPaso(3);
                    }}
                    style={{
                      flex: 2,
                      padding: "12px",
                      background: "var(--primary)",
                      color: "#fff",
                      border: "none",
                      borderRadius: "var(--radius-sm)",
                      fontWeight: 800,
                      cursor: "pointer",
                    }}
                  >
                    Ver Cronograma ➜
                  </button>
                </div>
              </div>
            )}
            {paso === 3 && (
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "12px",
                }}
              >
                <div
                  style={{
                    background: "rgba(255,255,255,0.05)",
                    padding: "12px",
                    borderRadius: "var(--radius-sm)",
                    borderLeft: "4px solid #4ade80",
                  }}
                >
                  <div
                    style={{
                      fontSize: "11px",
                      color: "#86efac",
                      fontWeight: 700,
                      textTransform: "uppercase",
                    }}
                  >
                    {form.tipo.includes("Dado")
                      ? "🟢 Préstamo Otorgado a:"
                      : "🔴 Préstamo Recibido de:"}
                  </div>
                  <div
                    style={{
                      fontSize: "18px",
                      fontWeight: 800,
                      color: "#fff",
                      marginTop: "2px",
                    }}
                  >
                    {form.familiar}
                  </div>
                  <div
                    style={{
                      fontSize: "15px",
                      fontWeight: 800,
                      color: "#4ade80",
                      marginTop: "4px",
                    }}
                  >
                    ${parseFloat(form.monto).toLocaleString()} en{" "}
                    {form.cantidadCuotas} cuotas de $
                    {(Ge = cuotasPrevias[0]) == null
                      ? undefined
                      : Ge.monto.toLocaleString()}
                  </div>
                  <div
                    style={{
                      fontSize: "11.5px",
                      color: "var(--text-muted)",
                      marginTop: "4px",
                    }}
                  >
                    Modo: {form.origenDinero} • 1er Vencimiento:{" "}
                    <b>{form.fechaPrimerVencimiento}</b>
                  </div>
                </div>
                <div>
                  <div
                    style={{
                      fontSize: "12px",
                      fontWeight: 800,
                      color: "#93c5fd",
                      marginBottom: "6px",
                    }}
                  >
                    📋 Cronograma de Cuotas a Guardar:
                  </div>
                  <div
                    style={{
                      maxHeight: "160px",
                      overflowY: "auto",
                      display: "flex",
                      flexDirection: "column",
                      gap: "6px",
                    }}
                  >
                    {cuotasPrevias.map((cuota, indice) => (
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          background: "rgba(0,0,0,0.3)",
                          padding: "8px 10px",
                          borderRadius: "4px",
                          fontSize: "11.5px",
                        }}
                        key={indice}
                      >
                        <span>
                          Cuota {cuota.numero} de {cuotasPrevias.length}
                        </span>
                        <span
                          style={{
                            color: "#93c5fd",
                          }}
                        >
                          📅 Vence: {cuota.fechaVencimiento}
                        </span>
                        <span
                          style={{
                            fontWeight: 800,
                            color: "#4ade80",
                          }}
                        >
                          ${cuota.monto.toLocaleString()}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
                <div
                  style={{
                    display: "flex",
                    gap: "8px",
                    marginTop: "6px",
                  }}
                >
                  <button
                    type="button"
                    onClick={() => setPaso(2)}
                    style={{
                      flex: 1,
                      padding: "12px",
                      background: "#334155",
                      color: "#fff",
                      border: "none",
                      borderRadius: "var(--radius-sm)",
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    ⬅ Ajustar
                  </button>
                  <button
                    type="button"
                    disabled={guardando}
                    onClick={guardar}
                    style={{
                      flex: 2,
                      padding: "12px",
                      background: "#16a34a",
                      color: "#fff",
                      border: "none",
                      borderRadius: "var(--radius-sm)",
                      fontWeight: 800,
                      cursor: "pointer",
                      display: "flex",
                      justifyContent: "center",
                      alignItems: "center",
                      gap: "6px",
                    }}
                  >
                    <span>👆</span>{" "}
                    {guardando ? "Guardando..." : "Confirmar con Huella"}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
      {mostrarImportar && (
        <div className="modal-overlay">
          <div
            className="bottom-sheet"
            style={{
              maxWidth: "420px",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                marginBottom: "14px",
              }}
            >
              <h4
                style={{
                  fontSize: "16px",
                  fontWeight: 800,
                }}
              >
                📥 Importar Préstamo Compartido
              </h4>
              <button
                onClick={() => setMostrarImportar(false)}
                style={{
                  background: "none",
                  border: "none",
                  color: "var(--text-muted)",
                  fontSize: "20px",
                  cursor: "pointer",
                }}
              >
                ✕
              </button>
            </div>
            <p
              style={{
                fontSize: "12px",
                color: "var(--text-muted)",
                marginBottom: "10px",
                lineHeight: 1.4,
              }}
            >
              Pegá el código que te pasaron por WhatsApp. La app lo invertirá
              automáticamente (si la otra persona lo registró como{" "}
              <i>"presté"</i>, a vos se te guardará como <i>"debo"</i> con las
              mismas cuotas).
            </p>
            {prestamoImportado ? (
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "12px",
                }}
              >
                <div
                  style={{
                    background: "rgba(255,255,255,0.05)",
                    padding: "12px",
                    borderRadius: "var(--radius-sm)",
                    borderLeft: "4px solid #38bdf8",
                    textAlign: "left",
                  }}
                >
                  <div
                    style={{
                      fontSize: "11px",
                      color: "#93c5fd",
                      fontWeight: 700,
                      textTransform: "uppercase",
                    }}
                  >
                    Tipo a guardar en tu app:
                  </div>
                  <div
                    style={{
                      fontSize: "15px",
                      fontWeight: 800,
                      color: "#fff",
                      marginTop: "2px",
                    }}
                  >
                    {prestamoImportado.rolParaReceptor}
                  </div>
                  <div
                    style={{
                      fontSize: "13px",
                      color: "#4ade80",
                      fontWeight: 800,
                      marginTop: "4px",
                    }}
                  >
                    Monto: $
                    {parseFloat(prestamoImportado.montoTotal).toLocaleString()}{" "}
                    ({prestamoImportado.cuotas?.length || 1} cuotas)
                  </div>
                  <div
                    style={{
                      fontSize: "11px",
                      color: "var(--text-muted)",
                      marginTop: "2px",
                    }}
                  >
                    📅 Fecha original: {prestamoImportado.fecha}
                  </div>
                </div>
                <div>
                  <label style={labelStyle}>
                    ¿Quién es el familiar / persona?
                  </label>
                  <input
                    type="text"
                    placeholder={
                      prestamoImportado.emisorNombre ||
                      "Ej: Juan, Hermano, Mamá..."
                    }
                    value={nombreImportar}
                    onChange={(e) => setNombreImportar(e.target.value)}
                    style={inputStyle}
                  />
                </div>
                <div
                  style={{
                    display: "flex",
                    gap: "8px",
                  }}
                >
                  <button
                    type="button"
                    onClick={() => setPrestamoImportado(null)}
                    style={{
                      flex: 1,
                      padding: "10px",
                      background: "#334155",
                      color: "#fff",
                      border: "none",
                      borderRadius: "var(--radius-sm)",
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    Volver
                  </button>
                  <button
                    type="button"
                    onClick={confirmarImportacion}
                    style={{
                      flex: 2,
                      padding: "10px",
                      background: "var(--primary)",
                      color: "#fff",
                      border: "none",
                      borderRadius: "var(--radius-sm)",
                      fontWeight: 800,
                      cursor: "pointer",
                    }}
                  >
                    🔐 Guardar con Huella
                  </button>
                </div>
              </div>
            ) : (
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "10px",
                }}
              >
                <textarea
                  rows="4"
                  placeholder="Pegar código FFA-LOAN:... aquí"
                  value={codigoImportar}
                  onChange={(e) => setCodigoImportar(e.target.value)}
                  style={{
                    width: "100%",
                    padding: "10px",
                    borderRadius: "var(--radius-sm)",
                    fontSize: "12px",
                    fontFamily: "monospace",
                    background: "var(--bg-app)",
                    color: "#fff",
                    border: "1px solid var(--border)",
                  }}
                />
                <button
                  type="button"
                  onClick={leerCodigo}
                  style={{
                    background: "#38bdf8",
                    color: "#0f172a",
                    padding: "10px",
                    borderRadius: "var(--radius-sm)",
                    border: "none",
                    fontWeight: 800,
                    cursor: "pointer",
                  }}
                >
                  🔍 Leer Datos del Préstamo
                </button>
              </div>
            )}
          </div>
        </div>
      )}
      {cargando ? (
        <p
          style={{
            color: "var(--text-muted)",
            textAlign: "center",
          }}
        >
          Cargando préstamos y cuotas...
        </p>
      ) : prestamos.length === 0 ? (
        <div
          style={{
            padding: "32px",
            textAlign: "center",
            background: "var(--bg-card)",
            borderRadius: "var(--radius-md)",
            color: "var(--text-muted)",
          }}
        >
          No hay préstamos activos registrados.
        </div>
      ) : (
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "12px",
          }}
        >
          {prestamos.map((prestamo, indice) => {
            const esDado =
              String(
                prestamo.Tipo || prestamo["Tipo (Dado/Recibido)"] || "",
              ).includes("Dado") ||
              String(prestamo.Tipo || "").includes("Presté");
            const persona =
              prestamo["Familiar/Persona"] ||
              prestamo.Familiar ||
              prestamo.Persona ||
              "Familiar";
            const telefono =
              prestamo.Teléfono || prestamo.Telefono || prestamo.telefono || "";
            const montoTotal = parseFloat(
              prestamo["Monto Total"] || prestamo.Monto || 0,
            );
            const saldo = parseFloat(
              prestamo["Saldo Pendiente"] ||
                prestamo.Saldo ||
                prestamo["Monto Total"] ||
                prestamo.Monto ||
                0,
            );
            const saldado = prestamo.Estado === "Cancelado" || saldo === 0;
            const cuotas = obtenerCuotas(prestamo);
            const pagadas = cuotas.filter((c) => c.estado === "Pagada").length;
            const expandido = expandidoId === prestamo.ID;
            const proximaCuota =
              cuotas.find((c) => c.estado !== "Pagada") ||
              cuotas[cuotas.length - 1];
            return (
              <div
                style={{
                  background: "var(--bg-card)",
                  padding: "14px",
                  borderRadius: "var(--radius-md)",
                  borderLeft: `4px solid ${saldado ? "#16a34a" : esDado ? "var(--success)" : "var(--danger)"}`,
                  boxShadow: "0 2px 6px rgba(0,0,0,0.2)",
                }}
                key={indice}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "flex-start",
                  }}
                >
                  <div>
                    <div
                      style={{
                        fontSize: "11px",
                        fontWeight: 700,
                        color: esDado ? "#86efac" : "#fca5a5",
                        textTransform: "uppercase",
                      }}
                    >
                      {esDado ? "🟢 Le presté a:" : "🔴 Me prestó:"}
                    </div>
                    <div
                      style={{
                        fontSize: "17px",
                        fontWeight: 800,
                        marginTop: "2px",
                      }}
                    >
                      {persona}
                    </div>
                    <div
                      style={{
                        fontSize: "12px",
                        color: "var(--text-muted)",
                        marginTop: "4px",
                      }}
                    >
                      📅 {formatearFecha(prestamo.Fecha)}{" "}
                      {telefono ? `• 📞 ${telefono}` : ""}
                    </div>
                    <div
                      style={{
                        fontSize: "12px",
                        color: "var(--text-muted)",
                        marginTop: "2px",
                      }}
                    >
                      📝 {prestamo.Observaciones || "Sin observaciones"}
                    </div>
                  </div>
                  <div
                    style={{
                      textAlign: "right",
                    }}
                  >
                    <div
                      style={{
                        fontSize: "18px",
                        fontWeight: 800,
                        color: esDado ? "#4ade80" : "#f87171",
                      }}
                    >
                      {esDado ? "+" : "-"}${montoTotal.toLocaleString()}
                    </div>
                    <div
                      style={{
                        fontSize: "11.5px",
                        color: "#cbd5e1",
                        marginTop: "2px",
                        fontWeight: 600,
                      }}
                    >
                      Saldo: ${saldo.toLocaleString()}
                    </div>
                    <span
                      style={{
                        fontSize: "11px",
                        background: saldado ? "#166534" : "#854d0e",
                        color: "#fff",
                        padding: "3px 8px",
                        borderRadius: "10px",
                        display: "inline-block",
                        marginTop: "4px",
                      }}
                    >
                      {prestamo.Estado || "Pendiente"}
                    </span>
                  </div>
                </div>
                <div
                  style={{
                    marginTop: "12px",
                    background: "rgba(255,255,255,0.06)",
                    borderRadius: "6px",
                    padding: "8px 10px",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      fontSize: "11px",
                      fontWeight: 700,
                      marginBottom: "6px",
                    }}
                  >
                    <span>
                      📊 Progreso: {pagadas} de {cuotas.length} cuotas pagadas
                    </span>
                    <span>{Math.round((pagadas / cuotas.length) * 100)}%</span>
                  </div>
                  <div
                    style={{
                      width: "100%",
                      height: "6px",
                      background: "rgba(255,255,255,0.1)",
                      borderRadius: "3px",
                      overflow: "hidden",
                    }}
                  >
                    <div
                      style={{
                        width: `${(pagadas / cuotas.length) * 100}%`,
                        height: "100%",
                        background: saldado
                          ? "#16a34a"
                          : esDado
                            ? "#22c55e"
                            : "#ef4444",
                        transition: "width 0.3s",
                      }}
                    />
                  </div>
                </div>
                <div
                  style={{
                    marginTop: "12px",
                    paddingTop: "10px",
                    borderTop: "1px solid rgba(255,255,255,0.08)",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      gap: "6px",
                    }}
                  >
                    <button
                      onClick={() =>
                        setExpandidoId(expandido ? null : prestamo.ID)
                      }
                      style={{
                        background: expandido ? "#475569" : "#1e293b",
                        color: "#38bdf8",
                        border: "1px solid #38bdf8",
                        borderRadius: "var(--radius-sm)",
                        padding: "5px 9px",
                        fontSize: "11.5px",
                        fontWeight: 700,
                        cursor: "pointer",
                      }}
                    >
                      {expandido
                        ? "🔼 Ocultar Cuotas"
                        : `📅 Ver Cuotas (${cuotas.length})`}
                    </button>
                    <button
                      onClick={() => abrirEditar(prestamo)}
                      style={{
                        background: "#334155",
                        color: "#fff",
                        border: "none",
                        borderRadius: "var(--radius-sm)",
                        padding: "5px 8px",
                        fontSize: "11px",
                        fontWeight: 700,
                        cursor: "pointer",
                      }}
                      title="Editar con huella"
                    >
                      ✏️
                    </button>
                    {!saldado && (
                      <button
                        onClick={() => saldar(prestamo)}
                        style={{
                          background: "#065f46",
                          color: "#6ee7b7",
                          border: "none",
                          borderRadius: "var(--radius-sm)",
                          padding: "5px 8px",
                          fontSize: "11px",
                          fontWeight: 700,
                          cursor: "pointer",
                        }}
                        title="Marcar como saldado"
                      >
                        ✅ Saldar
                      </button>
                    )}
                    <button
                      onClick={() => eliminar(prestamo)}
                      style={{
                        background: "#450a0a",
                        color: "#fca5a5",
                        border: "none",
                        borderRadius: "var(--radius-sm)",
                        padding: "5px 8px",
                        fontSize: "11px",
                        fontWeight: 700,
                        cursor: "pointer",
                      }}
                      title="Eliminar con huella"
                    >
                      🗑️
                    </button>
                  </div>
                  <div
                    style={{
                      display: "flex",
                      gap: "6px",
                    }}
                  >
                    <button
                      onClick={() => compartirPrestamo(prestamo)}
                      style={{
                        background: "#0284c7",
                        color: "#fff",
                        border: "none",
                        borderRadius: "var(--radius-sm)",
                        padding: "6px 8px",
                        fontSize: "11px",
                        fontWeight: 800,
                        display: "flex",
                        alignItems: "center",
                        gap: "4px",
                        cursor: "pointer",
                      }}
                      title="Compartir registro para que la otra persona lo importe en su app"
                    >
                      <span>🤝</span> Pasar a App
                    </button>
                    <button
                      onClick={() => enviarWhatsApp(prestamo, proximaCuota)}
                      style={{
                        background: "#25D366",
                        color: "#000",
                        border: "none",
                        borderRadius: "var(--radius-sm)",
                        padding: "6px 9px",
                        fontSize: "11px",
                        fontWeight: 800,
                        display: "flex",
                        alignItems: "center",
                        gap: "4px",
                        cursor: "pointer",
                      }}
                      title="Aviso de vencimiento / comprobante por WhatsApp"
                    >
                      <span>💬</span> Aviso
                    </button>
                  </div>
                </div>
                {expandido && (
                  <div
                    style={{
                      marginTop: "12px",
                      paddingTop: "10px",
                      borderTop: "1px dashed rgba(255,255,255,0.15)",
                      display: "flex",
                      flexDirection: "column",
                      gap: "8px",
                    }}
                  >
                    <div
                      style={{
                        fontSize: "12px",
                        fontWeight: 800,
                        color: "#93c5fd",
                        marginBottom: "2px",
                      }}
                    >
                      📋 Cronograma Individual de Cuotas
                    </div>
                    {cuotas.map((cuota, indiceCuota) => {
                      const estado = estadoCuota(cuota);
                      const pagada = cuota.estado === "Pagada";
                      return (
                        <div
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            background: "rgba(0,0,0,0.25)",
                            padding: "8px 10px",
                            borderRadius: "var(--radius-sm)",
                            borderLeft: `3px solid ${estado.color}`,
                          }}
                          key={indiceCuota}
                        >
                          <div>
                            <div
                              style={{
                                fontSize: "12px",
                                fontWeight: 800,
                                color: "#fff",
                              }}
                            >
                              Cuota {cuota.numero} de {cuotas.length} • $
                              {parseFloat(cuota.monto).toLocaleString()}
                            </div>
                            <div
                              style={{
                                fontSize: "11px",
                                color: "var(--text-muted)",
                                marginTop: "2px",
                              }}
                            >
                              📅 Vence: {formatearFecha(cuota.fechaVencimiento)}{" "}
                              {pagada && cuota.fechaPago
                                ? `• Pagada: ${formatearFecha(cuota.fechaPago)}`
                                : ""}
                            </div>
                          </div>
                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: "6px",
                            }}
                          >
                            <span
                              style={{
                                fontSize: "10.5px",
                                fontWeight: 700,
                                color: "#fff",
                                background: estado.color,
                                padding: "2px 6px",
                                borderRadius: "4px",
                              }}
                            >
                              {estado.label}
                            </span>
                            {!pagada && (
                              <button
                                onClick={() => pagar(prestamo, cuota)}
                                style={{
                                  background: esDado ? "#15803d" : "#b91c1c",
                                  color: "#fff",
                                  border: "none",
                                  borderRadius: "4px",
                                  padding: "4px 8px",
                                  fontSize: "11px",
                                  fontWeight: 800,
                                  cursor: "pointer",
                                }}
                              >
                                {esDado ? "💰 Cobrar" : "💸 Pagar"}
                              </button>
                            )}
                            <button
                              onClick={() => enviarWhatsApp(prestamo, cuota)}
                              style={{
                                background: "none",
                                border: "none",
                                fontSize: "14px",
                                cursor: "pointer",
                                padding: "2px",
                              }}
                              title="Enviar aviso de esta cuota por WhatsApp"
                            >
                              📲
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default Prestamos;
