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
import {
  cuotasAlEditar,
  generarCuotas,
  vencimientoEnUnMes,
} from "../utils/cuotas";
import { nuevoId } from "../utils/fusion";
import { formatearFecha } from "../utils/fecha";
import { labelStyle, inputStyle } from "./estilosFormulario";

const Prestamos = ({ refreshKey, onDataChanged }) => {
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
    fechaPrimerVencimiento: vencimientoEnUnMes(),
    fechaRegistro: new Date().toISOString().split("T")[0],
    estado: "Pendiente",
    observaciones: "",
  });
  const [formOriginal, setFormOriginal] = useState(null);
  const cargarPrestamos = async () => {
    try {
      const datos = await leerRegistros("Prestamos");
      setPrestamos(datos);
    } catch (error) {
      console.error(error);
    } finally {
      setCargando(false);
    }
  };
  useEffect(() => {
    cargarPrestamos();
  }, [refreshKey]);
  const abrirNuevo = () => {
    setPrestamoEditando(null);
    setPaso(1);
    setForm({
      tipo: "Dado (Presté)",
      origenDinero: "Efectivo",
      familiar: "",
      telefono: "",
      monto: "",
      saldo: "",
      cantidadCuotas: "1",
      frecuencia: "Mensual",
      fechaPrimerVencimiento: vencimientoEnUnMes(),
      fechaRegistro: new Date().toISOString().split("T")[0],
      estado: "Pendiente",
      observaciones: "",
    });
    setMostrarFormulario(true);
  };
  const abrirEditar = async (prestamo) => {
    if (
      !(await confirmarConHuella(
        `editar el préstamo de ${prestamo["Familiar/Persona"] || "Familiar"}`,
      ))
    ) {
      return;
    }
    const cuotas = obtenerCuotas(prestamo);
    setPrestamoEditando(prestamo);
    setPaso(1);
    const datosForm = {
      tipo:
        prestamo.Tipo || prestamo["Tipo (Dado/Recibido)"] || "Dado (Presté)",
      origenDinero: prestamo.Origen || "Efectivo",
      familiar: prestamo["Familiar/Persona"] || prestamo.Familiar || "",
      telefono: prestamo.Teléfono || prestamo.Telefono || "",
      monto: prestamo["Monto Total"] || prestamo.Monto || "",
      saldo:
        prestamo["Saldo Pendiente"] ||
        prestamo.Saldo ||
        prestamo["Monto Total"] ||
        prestamo.Monto ||
        "",
      cantidadCuotas: String(cuotas.length > 0 ? cuotas.length : 1),
      frecuencia: prestamo.Frecuencia || "Mensual",
      fechaPrimerVencimiento:
        cuotas[0]?.fechaVencimiento ||
        prestamo.Fecha ||
        new Date().toISOString().split("T")[0],
      fechaRegistro: prestamo.Fecha || new Date().toISOString().split("T")[0],
      estado: prestamo.Estado || "Pendiente",
      observaciones: prestamo.Observaciones || "",
    };
    setForm(datosForm);
    setFormOriginal(datosForm);
    setMostrarFormulario(true);
  };
  const eliminar = async (prestamo) => {
    if (
      await confirmarConHuella(
        `ELIMINAR definitivamente el préstamo de ${prestamo["Familiar/Persona"] || "Familiar"}`,
      )
    ) {
      await eliminarPrestamo(prestamo.ID);
      await cargarPrestamos();
      if (onDataChanged) {
        onDataChanged();
      }
    }
  };
  const saldar = async (prestamo) => {
    if (
      !(await confirmarConHuella(
        `marcar como TOTALMENTE SALDADO el préstamo de ${prestamo["Familiar/Persona"] || "Familiar"}`,
      ))
    ) {
      return;
    }
    let cuotas = Array.isArray(prestamo.Cuotas)
      ? prestamo.Cuotas.map((c) => ({
          ...c,
          estado: "Pagada",
          fechaPago: new Date().toISOString().split("T")[0],
        }))
      : [];
    await actualizarPrestamo(prestamo.ID, {
      "Saldo Pendiente": "0",
      Estado: "Cancelado",
      Cuotas: cuotas,
    });
    await cargarPrestamos();
    if (onDataChanged) {
      onDataChanged();
    }
  };
  const pagar = async (prestamo, cuota) => {
    const persona =
      prestamo["Familiar/Persona"] || prestamo.Familiar || "Familiar";
    const motivo =
      String(prestamo.Tipo || "")
        .toLowerCase()
        .includes("dado") ||
      String(prestamo.Tipo || "")
        .toLowerCase()
        .includes("presté")
        ? `registrar COBRO de Cuota ${cuota.numero} ($${cuota.monto}) de ${persona}`
        : `registrar PAGO de Cuota ${cuota.numero} ($${cuota.monto}) a ${persona}`;
    if (await confirmarConHuella(motivo)) {
      try {
        await pagarCuota(prestamo.ID, cuota.numero);
        await cargarPrestamos();
        if (onDataChanged) {
          onDataChanged();
        }
      } catch (error) {
        alert("Error al registrar pago de cuota: " + error.message);
      }
    }
  };
  const elegirContacto = async () => {
    try {
      let permisos = await Contacts.checkPermissions();
      if (permisos.contacts !== "granted") {
        permisos = await Contacts.requestPermissions();
      }
      if (permisos.contacts !== "granted") {
        alert("Activa el permiso de Contactos en Ajustes de la App.");
        return;
      }
      const resultado = await Contacts.pickContact({
        projection: {
          name: true,
          phones: true,
        },
      });
      if (resultado && resultado.contact) {
        const contacto = resultado.contact;
        const nombre =
          contacto.name?.display ||
          `${contacto.name?.given || ""} ${contacto.name?.family || ""}`.trim() ||
          "";
        const telefono =
          contacto.phones && contacto.phones.length > 0
            ? contacto.phones[0].number
            : "";
        setForm((previo) => ({
          ...previo,
          familiar: nombre || previo.familiar,
          telefono: telefono || previo.telefono,
        }));
      }
    } catch (error) {
      console.warn("Error seleccionando contacto:", error);
    }
  };
  const handleChange = (e) =>
    setForm({
      ...form,
      [e.target.name]: e.target.value,
    });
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
        const observaciones =
          `[${form.origenDinero === "Tarjeta de Crédito" ? "💳 Tarjeta" : "💵 Efectivo"}] ${form.observaciones || ""}`.trim();
        if (prestamoEditando) {
          const { cuotas, cambio, saldo, estado } = cuotasAlEditar(
            obtenerCuotas(prestamoEditando),
            formOriginal,
            form,
          );
          await actualizarPrestamo(prestamoEditando.ID, {
            Fecha: form.fechaRegistro,
            Tipo: form.tipo,
            Origen: form.origenDinero,
            "Familiar/Persona": form.familiar,
            Teléfono: form.telefono || "-",
            "Monto Total": form.monto,
            "Saldo Pendiente": cambio ? String(saldo) : form.saldo,
            Estado: cambio ? estado : form.estado,
            Frecuencia: form.frecuencia,
            Observaciones: observaciones,
            Cuotas: cuotas,
          });
        } else {
          const cuotas = generarCuotas(
            form.monto,
            form.cantidadCuotas,
            form.fechaPrimerVencimiento,
            form.frecuencia,
          );
          const id = nuevoId("Prestamos");
          await agregarRegistro(
            "Prestamos",
            [
              id,
              form.fechaRegistro,
              form.tipo,
              form.familiar,
              form.telefono || "-",
              form.monto,
              form.saldo !== "" ? form.saldo : form.monto,
              form.estado,
              observaciones,
              JSON.stringify(cuotas),
            ],
            cuotas,
          );
          const esDado =
            form.tipo.includes("Dado") || form.tipo.includes("Presté");
          const totalCuotas = parseInt(form.cantidadCuotas, 10) || 1;
          if (esDado) {
            if (form.origenDinero === "Tarjeta de Crédito") {
              await agregarRegistro("Gastos", [
                form.fechaRegistro,
                "Préstamos / Tarjeta",
                `Compra en tarjeta (${totalCuotas} cuotas) para ${form.familiar} (${id})`,
                form.monto,
                "Juan",
                "Tarjeta de Crédito",
                "-",
              ]);
            } else {
              await agregarRegistro("Gastos", [
                form.fechaRegistro,
                "Préstamos",
                `Préstamo otorgado a ${form.familiar} (${id})`,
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
              `Préstamo recibido de ${form.familiar} (${id})`,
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
      } catch (error) {
        alert("Error: " + error.message);
      } finally {
        setGuardando(false);
      }
    }
  };
  const enviarWhatsApp = (prestamo, cuota) => {
    const telefono = String(
      prestamo.Teléfono || prestamo.Telefono || prestamo.telefono || "",
    ).replace(/[^0-9]/g, "");
    const esDado =
      String(prestamo.Tipo || prestamo["Tipo (Dado/Recibido)"] || "").includes(
        "Dado",
      ) || String(prestamo.Tipo || "").includes("Presté");
    const persona =
      prestamo["Familiar/Persona"] ||
      prestamo.Familiar ||
      prestamo.Persona ||
      "Familiar";
    const saldo = parseFloat(
      prestamo["Saldo Pendiente"] ||
        prestamo.Saldo ||
        prestamo["Monto Total"] ||
        prestamo.Monto ||
        0,
    ).toLocaleString();
    const totalCuotas = (
      Array.isArray(prestamo.Cuotas) && prestamo.Cuotas.length > 0
        ? prestamo.Cuotas
        : [
            {
              numero: 1,
              totalCuotas: 1,
              monto: prestamo["Monto Total"] || 0,
              fechaVencimiento: prestamo.Fecha,
              estado: prestamo.Estado,
            },
          ]
    ).length;
    let mensaje = "";
    if (cuota) {
      const montoTexto = parseFloat(cuota.monto || 0).toLocaleString();
      const estadoTexto =
        cuota.estado === "Pagada" ? "✅ Pagada" : "⏳ Pendiente de pago";
      if (esDado) {
        mensaje = `Hola ${persona}! Te comparto el detalle de tu cuota familiar:

📌 *Préstamo Otorgado*
🔢 Cuota: *${cuota.numero} de ${totalCuotas}*
💵 Valor de cuota: *$${montoTexto}*
📅 Vencimiento: *${formatearFecha(cuota.fechaVencimiento)}*
⏳ Saldo total restante: *$${saldo}*
🏷️ Estado: *${estadoTexto}*

Cualquier duda avisame! 🙌`;
      } else {
        mensaje = `Hola ${persona}! Te comparto el comprobante/aviso de mi cuota:

📌 *Préstamo Recibido*
🔢 Cuota: *${cuota.numero} de ${totalCuotas}*
💵 Valor de cuota: *$${montoTexto}*
📅 Vencimiento: *${formatearFecha(cuota.fechaVencimiento)}*
⏳ Saldo total pendiente: *$${saldo}*
🏷️ Estado: *${estadoTexto}*

Muchas gracias! 🙏`;
      }
    } else {
      const montoTexto = parseFloat(
        prestamo["Monto Total"] || prestamo.Monto || 0,
      ).toLocaleString();
      if (esDado) {
        mensaje = `Hola ${persona}! Te paso el resumen del registro familiar:

📌 *Préstamo Otorgado*
📅 Fecha: ${formatearFecha(prestamo.Fecha)}
💵 Monto original: $${montoTexto}
⏳ Saldo pendiente: $${saldo}
🏷️ Estado: *${prestamo.Estado || "Pendiente"}*

Cualquier duda avisame! 🙌`;
      } else {
        mensaje = `Hola ${persona}! Te paso el comprobante del registro familiar:

📌 *Préstamo Recibido*
📅 Fecha: ${formatearFecha(prestamo.Fecha)}
💵 Monto que me prestaste: $${montoTexto}
⏳ Saldo pendiente: $${saldo}
🏷️ Estado: *${prestamo.Estado || "Pendiente"}*

Muchas gracias! 🙏`;
      }
    }
    const mensajeCodificado = encodeURIComponent(mensaje);
    const enlace = telefono
      ? `https://wa.me/${telefono}?text=${mensajeCodificado}`
      : `https://wa.me/?text=${mensajeCodificado}`;
    window.open(enlace, "_blank");
  };
  const obtenerCuotas = (prestamo) => {
    if (Array.isArray(prestamo.Cuotas) && prestamo.Cuotas.length > 0) {
      return prestamo.Cuotas;
    }
    if (typeof prestamo.Cuotas == "string") {
      try {
        const cuotas = JSON.parse(prestamo.Cuotas);
        if (Array.isArray(cuotas) && cuotas.length > 0) {
          return cuotas;
        }
      } catch {}
    }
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
    return [
      {
        numero: 1,
        totalCuotas: 1,
        monto: montoTotal,
        fechaVencimiento:
          prestamo.Fecha || new Date().toISOString().split("T")[0],
        fechaPago: saldo === 0 ? prestamo.Fecha : null,
        estado: saldo === 0 ? "Pagada" : prestamo.Estado || "Pendiente",
      },
    ];
  };
  const estadoCuota = (cuota) => {
    if (cuota.estado === "Pagada") {
      return {
        label: "Pagada",
        color: "#16a34a",
      };
    }
    const ahora = new Date();
    const hoyTexto = `${ahora.getFullYear()}-${String(ahora.getMonth() + 1).padStart(2, "0")}-${String(ahora.getDate()).padStart(2, "0")}`;
    const vencimientoTexto = cuota.fechaVencimiento;
    if (vencimientoTexto === hoyTexto) {
      return {
        label: "Vence HOY",
        color: "#ea580c",
      };
    }
    const hoy = new Date(
      ahora.getFullYear(),
      ahora.getMonth(),
      ahora.getDate(),
    );
    const [anio, mes, dia] = vencimientoTexto.split("-").map(Number);
    const vencimiento = new Date(anio, mes - 1, dia);
    const diffDias = Math.round((vencimiento - hoy) / 86400000);
    if (diffDias < 0) {
      return {
        label: `Vencida (${Math.abs(diffDias)}d)`,
        color: "#dc2626",
      };
    } else if (diffDias <= 7) {
      return {
        label: `Vence en ${diffDias}d`,
        color: "#d97706",
      };
    } else {
      return {
        label: `Vence ${vencimientoTexto}`,
        color: "#2563eb",
      };
    }
  };
  const compartirPrestamo = (prestamo) => {
    const telefono = String(
      prestamo.Teléfono || prestamo.Telefono || prestamo.telefono || "",
    ).replace(/[^0-9]/g, "");
    const persona =
      prestamo["Familiar/Persona"] || prestamo.Familiar || "Familiar";
    const esDado =
      String(prestamo.Tipo || "")
        .toLowerCase()
        .includes("dado") ||
      String(prestamo.Tipo || "")
        .toLowerCase()
        .includes("presté");
    const codigo = generarCodigoPrestamo(prestamo, "Yo");
    const montoTexto = parseFloat(
      prestamo["Monto Total"] || prestamo.Monto || 0,
    ).toLocaleString();
    const totalCuotas =
      Array.isArray(prestamo.Cuotas) && prestamo.Cuotas.length > 0
        ? prestamo.Cuotas.length
        : 1;
    let mensaje = `🤝 *Registro Familiar Compartido*
`;
    mensaje += `Hola ${persona}! Te comparto el registro del préstamo de *$${montoTexto}* (${totalCuotas} cuotas) para tu app de Finanzas Familiares:

`;
    mensaje += `📲 *Para agregarlo a tu app:*
1. Copiá el siguiente código completo.
2. Abrí la app > Préstamos > *📥 Importar* y pegalo.

`;
    mensaje += `🔑 *CÓDIGO DE IMPORTACIÓN:*
${codigo}

`;
    mensaje += `(Al pegarlo, se configurará automáticamente como ${esDado ? "deuda tuya hacia mí" : "préstamo a tu favor"}).`;
    const mensajeCodificado = encodeURIComponent(mensaje);
    const enlace = telefono
      ? `https://wa.me/${telefono}?text=${mensajeCodificado}`
      : `https://wa.me/?text=${mensajeCodificado}`;
    window.open(enlace, "_blank");
  };
  const leerCodigo = () => {
    try {
      if (!codigoImportar.trim()) {
        return alert("Pegá el código de préstamo primero");
      }
      const datos = leerCodigoPrestamo(codigoImportar);
      setPrestamoImportado(datos);
    } catch (error) {
      alert(error.message);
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
      } catch (error) {
        alert("Error importando préstamo: " + error.message);
      }
    }
  };
  const cuotasPrevias = !form.monto
    ? []
    : prestamoEditando && formOriginal
      ? cuotasAlEditar(obtenerCuotas(prestamoEditando), formOriginal, form)
          .cuotas
      : generarCuotas(
          form.monto,
          form.cantidadCuotas,
          form.fechaPrimerVencimiento,
          form.frecuencia,
        );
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
                    {cuotasPrevias[0]?.monto.toLocaleString()}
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
