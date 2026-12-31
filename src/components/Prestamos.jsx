import { useEffect, useRef, useState } from "react";
import {
  BookUser,
  Check,
  CheckCheck,
  Download,
  HandCoins,
  MessageCircle,
  MoreHorizontal,
  Pencil,
  Plus,
  Smartphone,
  Trash2,
} from "lucide-react";
import { Contacts } from "@capacitor-community/contacts";
import {
  leerRegistros,
  agregarRegistro,
  actualizarPrestamo,
  eliminarPrestamo,
} from "../services/datos";
import { registrarCuota, saldarPrestamo } from "../services/movimientos";
import { confirmarConHuella } from "../services/biometria";
import {
  generarCodigoPrestamo,
  leerCodigoPrestamo,
  importarPrestamo,
  camposDeMoneda,
} from "../services/prestamoCompartido";
import {
  cuotasAlEditar,
  generarCuotas,
  vencimientoEnUnMes,
} from "../utils/cuotas";
import { quienSoy } from "../services/nube";
import { nuevoId } from "../utils/fusion";
import {
  formatearDe,
  formatearEn,
  monedaDe,
  textoAjuste,
} from "../utils/moneda";
import { getDolar, getUva } from "../services/cotizaciones";
import { formatearFecha, hoyTexto } from "../utils/fecha";
import { formatearMonto } from "../utils/formato";
import {
  cuotasGuardadas,
  esPrestamoDado,
  montoDe,
  observacionesDe,
  origenDe,
  personaDe,
  saldoDe,
} from "../utils/prestamo";
import { diasHasta, textoVencimiento, urgencia } from "../utils/vencimientos";
import { coincide } from "../utils/busqueda";
import { Buscador, Campo, Hoja, Opciones, Vacio } from "./comunes";
import CobroPrestamo from "./CobroPrestamo";
import useUva from "./useUva";

const AYUDA_MONEDA = {
  ARS: "Se devuelve lo mismo que se prestó.",
  UVA: "Cada cuota sube igual que la inflación (según la UVA del Banco Central). No es un interés, y al cobrar podés cambiar el monto.",
  USD: "Las cuotas quedan en dólares. Se pueden pagar en dólares o en pesos.",
};

const FORM_VACIO = () => ({
  tipo: "Dado (Presté)",
  origenDinero: "Efectivo",
  moneda: "ARS",
  uvaInicial: "",
  entrega: "USD",
  cotizacion: "",
  familiar: "",
  telefono: "",
  monto: "",
  saldo: "",
  cantidadCuotas: "1",
  frecuencia: "Mensual",
  fechaPrimerVencimiento: vencimientoEnUnMes(),
  fechaRegistro: hoyTexto(),
  estado: "Pendiente",
  observaciones: "",
});

const Prestamos = ({ destino = {}, refreshKey, onDataChanged, onAviso }) => {
  const [prestamos, setPrestamos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [mostrarFormulario, setMostrarFormulario] = useState(!!destino.nuevo);
  const [paso, setPaso] = useState(1);
  const [mostrarImportar, setMostrarImportar] = useState(false);
  const [codigoImportar, setCodigoImportar] = useState("");
  const [nombreImportar, setNombreImportar] = useState("");
  const [prestamoImportado, setPrestamoImportado] = useState(null);
  const [prestamoEditando, setPrestamoEditando] = useState(null);
  const [expandidoId, setExpandidoId] = useState(destino.prestamoId || null);
  const [masId, setMasId] = useState(null);
  const [filtro, setFiltro] = useState(destino.filtro || "todos");
  const [busqueda, setBusqueda] = useState("");
  // { prestamo, cuota }; sin cuota es para saldar todo.
  const [cobrando, setCobrando] = useState(null);
  const uvaHoy = useUva(prestamos);
  const registrando = useRef(false);
  const tarjetaDestino = useRef(null);
  const [form, setForm] = useState(FORM_VACIO);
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
  useEffect(() => {
    if (!cargando) {
      tarjetaDestino.current?.scrollIntoView({ block: "start" });
      tarjetaDestino.current = null;
    }
  }, [cargando]);
  const abrirNuevo = () => {
    setPrestamoEditando(null);
    setPaso(1);
    setForm(FORM_VACIO());
    setMostrarFormulario(true);
  };
  const abrirEditar = (prestamo) => {
    onAviso(null);
    const cuotas = obtenerCuotas(prestamo);
    setPrestamoEditando(prestamo);
    setPaso(1);
    const datosForm = {
      tipo:
        prestamo.Tipo || prestamo["Tipo (Dado/Recibido)"] || "Dado (Presté)",
      origenDinero: origenDe(prestamo),
      moneda: monedaDe(prestamo),
      uvaInicial: prestamo["UVA inicial"] || "",
      entrega: "USD",
      cotizacion: "",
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
        cuotas[0]?.fechaVencimiento || prestamo.Fecha || hoyTexto(),
      fechaRegistro: prestamo.Fecha || hoyTexto(),
      estado: prestamo.Estado || "Pendiente",
      observaciones: observacionesDe(prestamo),
    };
    setForm(datosForm);
    setFormOriginal(datosForm);
    setMostrarFormulario(true);
  };
  const eliminar = async (prestamo) => {
    if (
      await confirmarConHuella(`eliminar el préstamo de ${personaDe(prestamo)}`)
    ) {
      await eliminarPrestamo(prestamo.ID);
      onAviso("Préstamo eliminado", () =>
        actualizarPrestamo(prestamo.ID, { _borrado: false }),
      );
      onDataChanged();
    }
  };
  // Tras cobrar una cuota, el botón pasa a ser el de la siguiente. La pausa evita
  // que un doble toque cobre dos.
  const registrar = async (accion, texto) => {
    if (registrando.current) {
      return;
    }
    registrando.current = true;
    try {
      const deshacer = await accion();
      onAviso(texto, deshacer);
      onDataChanged();
    } catch (error) {
      alert("No se pudo registrar: " + error.message);
    } finally {
      setTimeout(() => {
        registrando.current = false;
      }, 800);
    }
  };
  // En pesos se anota de un toque. Si no, hay que ver cuánto es hoy.
  const pagar = (prestamo, cuota) =>
    monedaDe(prestamo) === "ARS"
      ? registrar(
          () => registrarCuota(prestamo, cuota.numero),
          `Cuota ${cuota.numero} ${esPrestamoDado(prestamo) ? "cobrada" : "pagada"}`,
        )
      : setCobrando({ prestamo, cuota });
  const confirmarCobro = (medioPago, pago) => {
    const { prestamo, cuota } = cobrando;
    const cobro = esPrestamoDado(prestamo);
    setCobrando(null);
    return cuota
      ? registrar(
          () => registrarCuota(prestamo, cuota.numero, medioPago, pago),
          `Cuota ${cuota.numero} ${cobro ? "cobrada" : "pagada"}`,
        )
      : registrar(
          () => saldarPrestamo(prestamo, medioPago, pago),
          medioPago && pago.montoPagado !== 0
            ? `Préstamo saldado, ${cobro ? "cobro" : "pago"} anotado`
            : "Préstamo saldado",
        );
  };
  const elegirMoneda = async (moneda) => {
    setForm((previo) => ({ ...previo, moneda }));
    // Lo que la persona ya haya escrito no se pisa.
    const completar = (campo, valor) =>
      valor &&
      setForm((previo) => ({ ...previo, [campo]: previo[campo] || valor }));
    if (moneda === "UVA") {
      completar("uvaInicial", await getUva(form.fechaRegistro));
    } else if (moneda === "USD") {
      completar("cotizacion", await getDolar());
    }
  };
  // Con tarjeta siempre salen pesos.
  const enPesos =
    form.moneda !== "USD" ||
    form.origenDinero === "Tarjeta de Crédito" ||
    form.entrega === "ARS";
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
          ...(form.moneda !== monedaDe(prestamoEditando) && {
            Ajuste: "",
            "UVA inicial": "",
          }),
          ...camposDeMoneda(form.moneda, form.uvaInicial),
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
          camposDeMoneda(form.moneda, form.uvaInicial),
        );
        const montoPesos =
          form.moneda === "USD"
            ? Math.round(form.monto * form.cotizacion * 100) / 100
            : form.monto;
        const esDado =
          form.tipo.includes("Dado") || form.tipo.includes("Presté");
        const totalCuotas = parseInt(form.cantidadCuotas, 10) || 1;
        if (!enPesos) {
          // Se entregaron dólares: los pesos disponibles no cambian.
        } else if (esDado) {
          if (form.origenDinero === "Tarjeta de Crédito") {
            await agregarRegistro("Gastos", [
              form.fechaRegistro,
              "Préstamos / Tarjeta",
              `Compra en tarjeta (${totalCuotas} cuotas) para ${form.familiar} (${id})`,
              montoPesos,
              quienSoy("Juan"),
              "Tarjeta de Crédito",
              "-",
            ]);
          } else {
            await agregarRegistro("Gastos", [
              form.fechaRegistro,
              "Préstamos",
              `Préstamo otorgado a ${form.familiar} (${id})`,
              montoPesos,
              quienSoy("Juan"),
              "Efectivo",
              "-",
            ]);
          }
        } else {
          await agregarRegistro("Ingresos", [
            form.fechaRegistro,
            "Préstamo Recibido",
            `Préstamo recibido de ${form.familiar} (${id})`,
            montoPesos,
            quienSoy("Juan"),
            form.origenDinero === "Tarjeta de Crédito"
              ? "Tarjeta de Crédito"
              : "Efectivo",
          ]);
        }
      }
      setMostrarFormulario(false);
      onAviso(prestamoEditando ? "Cambios guardados" : "Préstamo guardado");
      onDataChanged();
    } catch (error) {
      alert("Error: " + error.message);
    } finally {
      setGuardando(false);
    }
  };
  // Una cuota pagada muestra lo que se pagó; una pendiente, lo que es hoy.
  const montoDeCuota = (prestamo, cuota) =>
    monedaDe(prestamo) === "UVA" && cuota.estado === "Pagada"
      ? formatearMonto(cuota.montoPagado ?? cuota.monto)
      : formatearDe(prestamo, cuota.monto, uvaHoy);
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
    const saldo = formatearDe(prestamo, saldoDe(prestamo), uvaHoy);
    const ajustado =
      monedaDe(prestamo) === "UVA"
        ? `\n📈 Ajustado por inflación al ${formatearFecha(hoyTexto())}`
        : "";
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
      const montoTexto = montoDeCuota(prestamo, cuota);
      const estadoTexto =
        cuota.estado === "Pagada" ? "✅ Pagada" : "⏳ Pendiente de pago";
      if (esDado) {
        mensaje = `Hola ${persona}! Te comparto el detalle de tu cuota familiar:

📌 *Préstamo Otorgado*
🔢 Cuota: *${cuota.numero} de ${totalCuotas}*
💵 Valor de cuota: *${montoTexto}*
📅 Vencimiento: *${formatearFecha(cuota.fechaVencimiento)}*
⏳ Saldo total restante: *${saldo}*${ajustado}
🏷️ Estado: *${estadoTexto}*

Cualquier duda avisame! 🙌`;
      } else {
        mensaje = `Hola ${persona}! Te comparto el comprobante/aviso de mi cuota:

📌 *Préstamo Recibido*
🔢 Cuota: *${cuota.numero} de ${totalCuotas}*
💵 Valor de cuota: *${montoTexto}*
📅 Vencimiento: *${formatearFecha(cuota.fechaVencimiento)}*
⏳ Saldo total pendiente: *${saldo}*${ajustado}
🏷️ Estado: *${estadoTexto}*

Muchas gracias! 🙏`;
      }
    } else {
      const montoTexto = formatearEn(monedaDe(prestamo), montoDe(prestamo));
      if (esDado) {
        mensaje = `Hola ${persona}! Te paso el resumen del registro familiar:

📌 *Préstamo Otorgado*
📅 Fecha: ${formatearFecha(prestamo.Fecha)}
💵 Monto original: ${montoTexto}
⏳ Saldo pendiente: ${saldo}${ajustado}
🏷️ Estado: *${prestamo.Estado || "Pendiente"}*

Cualquier duda avisame! 🙌`;
      } else {
        mensaje = `Hola ${persona}! Te paso el comprobante del registro familiar:

📌 *Préstamo Recibido*
📅 Fecha: ${formatearFecha(prestamo.Fecha)}
💵 Monto que me prestaste: ${montoTexto}
⏳ Saldo pendiente: ${saldo}${ajustado}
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
  // Un préstamo viejo sin cuotas se muestra como una sola cuota.
  const obtenerCuotas = (prestamo) => {
    const cuotas = cuotasGuardadas(prestamo);
    if (cuotas.length > 0) {
      return cuotas;
    }
    const saldo = saldoDe(prestamo);
    return [
      {
        numero: 1,
        totalCuotas: 1,
        monto: montoDe(prestamo),
        fechaVencimiento: prestamo.Fecha || hoyTexto(),
        fechaPago: saldo === 0 ? prestamo.Fecha : null,
        estado: saldo === 0 ? "Pagada" : prestamo.Estado || "Pendiente",
      },
    ];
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
    const codigo = generarCodigoPrestamo(prestamo, quienSoy("Yo"));
    const montoTexto = formatearEn(monedaDe(prestamo), montoDe(prestamo));
    const totalCuotas =
      Array.isArray(prestamo.Cuotas) && prestamo.Cuotas.length > 0
        ? prestamo.Cuotas.length
        : 1;
    let mensaje = `🤝 *Registro Familiar Compartido*
`;
    mensaje += `Hola ${persona}! Te comparto el registro del préstamo de *${montoTexto}* (${totalCuotas} cuotas) para tu app de Finanzas Familiares:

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
    if (prestamoImportado) {
      try {
        await importarPrestamo(prestamoImportado, nombreImportar.trim());
        setMostrarImportar(false);
        setCodigoImportar("");
        setPrestamoImportado(null);
        setNombreImportar("");
        onAviso("Préstamo importado");
        onDataChanged();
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
  const conProxima = prestamos.map((prestamo) => {
    const cuotas = obtenerCuotas(prestamo);
    return {
      prestamo,
      cuotas,
      saldado: prestamo.Estado === "Cancelado" || saldoDe(prestamo) === 0,
      proxima: cuotas.find((c) => c.estado !== "Pagada"),
    };
  });
  const porFecha = (a, b) =>
    a.proxima && b.proxima
      ? diasHasta(a.proxima.fechaVencimiento) -
        diasHasta(b.proxima.fechaVencimiento)
      : Number(!a.proxima) - Number(!b.proxima);
  const visibles = conProxima.filter(
    ({ prestamo }) =>
      (filtro === "todos" ||
        (filtro === "dado") === esPrestamoDado(prestamo)) &&
      coincide(busqueda, [
        personaDe(prestamo),
        observacionesDe(prestamo),
        montoDe(prestamo),
      ]),
  );
  const activos = visibles.filter((p) => !p.saldado).sort(porFecha);
  const saldados = visibles.filter((p) => p.saldado);

  const tarjeta = ({ prestamo, cuotas, saldado, proxima }) => {
    const esDado = esPrestamoDado(prestamo);
    const pagadas = cuotas.filter((c) => c.estado === "Pagada").length;
    const expandido = expandidoId === prestamo.ID;
    const conMas = masId === prestamo.ID;
    const telefono =
      prestamo.Teléfono || prestamo.Telefono || prestamo.telefono || "";
    const notas = [
      observacionesDe(prestamo),
      origenDe(prestamo) === "Tarjeta de Crédito" && "con tarjeta",
    ].filter(Boolean);
    return (
      <article
        className="prestamo"
        key={prestamo.ID}
        ref={prestamo.ID === destino.prestamoId ? tarjetaDestino : undefined}
      >
        <div className="prestamo-cabeza">
          <div>
            <small>{esDado ? "Le prestaste a" : "Te prestó"}</small>
            <h3>{personaDe(prestamo)}</h3>
            {notas.length > 0 && <p className="nota">{notas.join(", ")}</p>}
          </div>
          <div className="prestamo-saldo">
            <small>{saldado ? "Saldado" : esDado ? "Te debe" : "Debés"}</small>
            <strong className={saldado ? "" : esDado ? "entra" : "sale"}>
              {saldado
                ? formatearEn(monedaDe(prestamo), montoDe(prestamo))
                : formatearDe(prestamo, saldoDe(prestamo), uvaHoy)}
            </strong>
            {!saldado && (
              <small>
                de {formatearDe(prestamo, montoDe(prestamo), uvaHoy)}
              </small>
            )}
          </div>
        </div>
        {!saldado && monedaDe(prestamo) === "UVA" && (
          <p className="nota">{textoAjuste(prestamo, uvaHoy)}</p>
        )}
        <div className="avance">
          <div className="avance-barra">
            <div style={{ width: `${(pagadas / cuotas.length) * 100}%` }} />
          </div>
          <small>
            {pagadas} de {cuotas.length}{" "}
            {cuotas.length === 1 ? "cuota pagada" : "cuotas pagadas"}
          </small>
        </div>
        {!saldado && proxima && !expandido && (
          <div className={`proxima ${urgencia(proxima.fechaVencimiento)}`}>
            <div>
              <strong>
                Cuota {proxima.numero}: {montoDeCuota(prestamo, proxima)}
              </strong>
              <small>{textoVencimiento(proxima.fechaVencimiento)}</small>
            </div>
            <button
              className="btn btn-principal"
              onClick={() => pagar(prestamo, proxima)}
            >
              {esDado ? "Cobrar" : "Pagar"}
            </button>
          </div>
        )}
        {expandido && (
          <ul className="cuotas">
            {cuotas.map((cuota) => {
              const pagada = cuota.estado === "Pagada";
              return (
                <li key={cuota.numero}>
                  <div>
                    <strong>
                      Cuota {cuota.numero}: {montoDeCuota(prestamo, cuota)}
                    </strong>
                    <small
                      className={
                        pagada ? "pagada" : urgencia(cuota.fechaVencimiento)
                      }
                    >
                      {pagada ? (
                        <>
                          <Check size={14} /> Pagada
                          {cuota.fechaPago &&
                            ` el ${formatearFecha(cuota.fechaPago)}`}
                        </>
                      ) : diasHasta(cuota.fechaVencimiento) > 30 ? (
                        textoVencimiento(cuota.fechaVencimiento)
                      ) : (
                        `${formatearFecha(cuota.fechaVencimiento)}, ${textoVencimiento(cuota.fechaVencimiento).toLowerCase()}`
                      )}
                    </small>
                  </div>
                  <button
                    className="btn-icono"
                    onClick={() => enviarWhatsApp(prestamo, cuota)}
                    aria-label={`Avisar por WhatsApp la cuota ${cuota.numero}`}
                  >
                    <MessageCircle size={18} />
                  </button>
                  {!pagada && (
                    <button
                      className="btn btn-principal"
                      onClick={() => pagar(prestamo, cuota)}
                    >
                      {esDado ? "Cobrar" : "Pagar"}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        <div className="acciones">
          <button
            className="btn"
            aria-expanded={expandido}
            onClick={() => setExpandidoId(expandido ? null : prestamo.ID)}
          >
            {expandido ? "Ocultar cuotas" : "Ver cuotas"}
          </button>
          <button
            className="btn"
            onClick={() =>
              enviarWhatsApp(prestamo, proxima || cuotas[cuotas.length - 1])
            }
          >
            <MessageCircle size={16} /> Avisar
          </button>
          <button
            className="btn"
            aria-expanded={conMas}
            onClick={() => setMasId(conMas ? null : prestamo.ID)}
          >
            <MoreHorizontal size={16} /> Más
          </button>
        </div>
        {conMas && (
          <div className="mas">
            <p className="nota">
              Préstamo del {formatearFecha(prestamo.Fecha)}
              {telefono && telefono !== "-" && `, teléfono ${telefono}`}
            </p>
            <button className="btn" onClick={() => abrirEditar(prestamo)}>
              <Pencil size={16} /> Editar
            </button>
            {!saldado && (
              <button className="btn" onClick={() => setCobrando({ prestamo })}>
                <CheckCheck size={16} /> Marcar como saldado
              </button>
            )}
            <button className="btn" onClick={() => compartirPrestamo(prestamo)}>
              <Smartphone size={16} /> Pasar a otro celular
            </button>
            <button
              className="btn btn-peligro"
              onClick={() => eliminar(prestamo)}
            >
              <Trash2 size={16} /> Eliminar
            </button>
          </div>
        )}
      </article>
    );
  };

  const abrirImportar = () => {
    setMostrarImportar(true);
    setPrestamoImportado(null);
    setCodigoImportar("");
  };
  return (
    <div>
      <div className="titulo-pantalla">
        <h2>Préstamos</h2>
        <button className="btn" onClick={abrirImportar}>
          <Download size={16} /> Importar
        </button>
        <button className="btn btn-principal" onClick={abrirNuevo}>
          <Plus size={18} /> Nuevo
        </button>
      </div>

      {mostrarFormulario && (
        <Hoja
          titulo={prestamoEditando ? "Editar préstamo" : "Nuevo préstamo"}
          subtitulo={`Paso ${paso} de 3: ${["persona", "monto y cuotas", "revisar y guardar"][paso - 1]}`}
          onClose={() => setMostrarFormulario(false)}
        >
          <div className="pasos" aria-hidden="true">
            {[1, 2, 3].map((n) => (
              <span key={n} className={paso >= n ? "hecho" : ""} />
            ))}
          </div>
          {paso === 1 && (
            <div className="formulario">
              <Opciones
                etiqueta="¿Quién prestó?"
                valor={
                  form.tipo.includes("Dado")
                    ? "Dado (Presté)"
                    : "Recibido (Me prestaron)"
                }
                onChange={(tipo) => setForm({ ...form, tipo })}
                opciones={[
                  ["Dado (Presté)", "Yo presté"],
                  ["Recibido (Me prestaron)", "Me prestaron"],
                ]}
              />
              <Opciones
                etiqueta="¿Cómo se dio el dinero?"
                valor={form.origenDinero}
                onChange={(origenDinero) => setForm({ ...form, origenDinero })}
                opciones={[
                  ["Efectivo", "Efectivo o transferencia"],
                  ["Tarjeta de Crédito", "Con tarjeta de crédito"],
                ]}
              />
              <Campo etiqueta="Persona">
                <input
                  type="text"
                  name="familiar"
                  placeholder="Ej: Hermano, Mamá, Juan"
                  value={form.familiar}
                  onChange={handleChange}
                />
              </Campo>
              <button type="button" className="btn" onClick={elegirContacto}>
                <BookUser size={18} /> Elegir de mis contactos
              </button>
              <Campo etiqueta="WhatsApp (opcional)">
                <input
                  type="tel"
                  name="telefono"
                  placeholder="Ej: +54 9 11 5555-0100"
                  value={form.telefono}
                  onChange={handleChange}
                />
              </Campo>
              <button
                type="button"
                className="btn btn-principal btn-grande"
                onClick={() => {
                  if (!form.familiar) {
                    return alert("Ingresá el nombre de la persona");
                  }
                  setPaso(2);
                }}
              >
                Siguiente
              </button>
            </div>
          )}
          {paso === 2 && (
            <div className="formulario">
              {prestamoEditando && form.moneda === "USD" ? (
                <p className="nota">Este préstamo es en dólares.</p>
              ) : (
                <>
                  <Opciones
                    etiqueta="¿En qué se devuelve?"
                    valor={form.moneda}
                    onChange={elegirMoneda}
                    opciones={[
                      ["ARS", "Pesos"],
                      ["UVA", "Pesos con inflación"],
                      ...(prestamoEditando ? [] : [["USD", "Dólares"]]),
                    ]}
                  />
                  <p className="nota">{AYUDA_MONEDA[form.moneda]}</p>
                </>
              )}
              <Campo
                etiqueta={
                  form.moneda === "USD"
                    ? "Monto total (US$)"
                    : "Monto total ($)"
                }
              >
                <input
                  type="number"
                  inputMode="decimal"
                  step="any"
                  name="monto"
                  className="campo-monto"
                  placeholder="0"
                  value={form.monto}
                  onChange={handleChange}
                />
              </Campo>
              {form.moneda === "UVA" && (
                <Campo
                  etiqueta={`Valor de la UVA el ${formatearFecha(form.fechaRegistro)}`}
                  ayuda="Se completa solo si hay internet."
                >
                  <input
                    type="number"
                    inputMode="decimal"
                    step="any"
                    name="uvaInicial"
                    value={form.uvaInicial}
                    onChange={handleChange}
                  />
                </Campo>
              )}
              {form.moneda === "USD" && !prestamoEditando && (
                <>
                  {form.origenDinero !== "Tarjeta de Crédito" && (
                    <Opciones
                      etiqueta="¿Qué se entregó?"
                      valor={form.entrega}
                      onChange={(entrega) => setForm({ ...form, entrega })}
                      opciones={[
                        ["USD", "Dólares"],
                        ["ARS", "Pesos"],
                      ]}
                    />
                  )}
                  {enPesos ? (
                    <Campo
                      etiqueta="Cotización del dólar ($)"
                      ayuda="Propone el blue, venta. Podés cambiarla."
                    >
                      <input
                        type="number"
                        inputMode="decimal"
                        step="any"
                        name="cotizacion"
                        value={form.cotizacion}
                        onChange={handleChange}
                      />
                    </Campo>
                  ) : (
                    <p className="nota">
                      No cambia tu dinero disponible, que está en pesos.
                    </p>
                  )}
                </>
              )}
              <div className="dos-columnas">
                <Campo etiqueta="Cuotas">
                  <input
                    type="number"
                    inputMode="numeric"
                    min="1"
                    max="60"
                    name="cantidadCuotas"
                    value={form.cantidadCuotas}
                    onChange={handleChange}
                  />
                </Campo>
                <Campo etiqueta="Frecuencia">
                  <select
                    name="frecuencia"
                    value={form.frecuencia}
                    onChange={handleChange}
                  >
                    <option value="Mensual">Mensual</option>
                    <option value="Quincenal">Quincenal</option>
                    <option value="Semanal">Semanal</option>
                  </select>
                </Campo>
              </div>
              <Campo
                etiqueta="Vencimiento de la primera cuota"
                ayuda="Las demás se calculan a partir de esta fecha."
              >
                <input
                  type="date"
                  name="fechaPrimerVencimiento"
                  value={form.fechaPrimerVencimiento}
                  onChange={handleChange}
                />
              </Campo>
              <Campo etiqueta="Motivo (opcional)">
                <input
                  type="text"
                  name="observaciones"
                  placeholder="Ej: Cuota de la heladera"
                  value={form.observaciones}
                  onChange={handleChange}
                />
              </Campo>
              <div className="pie">
                <button
                  type="button"
                  className="btn"
                  onClick={() => setPaso(1)}
                >
                  Atrás
                </button>
                <button
                  type="button"
                  className="btn btn-principal"
                  onClick={() => {
                    if (!form.monto || parseFloat(form.monto) <= 0) {
                      return alert("Ingresá un monto válido");
                    }
                    if (form.moneda === "UVA" && !(form.uvaInicial > 0)) {
                      return alert("Falta el valor de la UVA");
                    }
                    if (
                      form.moneda === "USD" &&
                      !prestamoEditando &&
                      enPesos &&
                      !(form.cotizacion > 0)
                    ) {
                      return alert("Falta la cotización del dólar");
                    }
                    setPaso(3);
                  }}
                >
                  Ver cuotas
                </button>
              </div>
            </div>
          )}
          {paso === 3 && (
            <div className="formulario">
              <div className="repaso">
                <small>
                  {form.tipo.includes("Dado") ? "Le prestás a" : "Te presta"}
                </small>
                <h3>{form.familiar}</h3>
                <strong>{formatearEn(form.moneda, form.monto)}</strong>
                <p className="nota">
                  {form.origenDinero === "Tarjeta de Crédito"
                    ? "Con tarjeta de crédito"
                    : enPesos
                      ? "En efectivo o transferencia"
                      : "Entregado en dólares"}
                  {form.moneda === "UVA" && ", se ajusta por inflación"}
                  {!prestamoEditando &&
                    form.moneda === "USD" &&
                    enPesos &&
                    `, son ${formatearMonto(form.monto * form.cotizacion)}`}
                </p>
              </div>
              <ul className="cuotas cuotas-previas">
                {cuotasPrevias.map((cuota) => (
                  <li key={cuota.numero}>
                    <div>
                      <strong>Cuota {cuota.numero}</strong>
                      <small>
                        {cuota.estado === "Pagada"
                          ? "Pagada"
                          : `Vence el ${formatearFecha(cuota.fechaVencimiento)}`}
                      </small>
                    </div>
                    <span className="monto">
                      {formatearEn(form.moneda, cuota.monto)}
                    </span>
                  </li>
                ))}
              </ul>
              <div className="pie">
                <button
                  type="button"
                  className="btn"
                  onClick={() => setPaso(2)}
                >
                  Atrás
                </button>
                <button
                  type="button"
                  className="btn btn-principal"
                  disabled={guardando}
                  onClick={guardar}
                >
                  {guardando ? "Guardando..." : "Guardar préstamo"}
                </button>
              </div>
            </div>
          )}
        </Hoja>
      )}

      {cobrando && (
        <CobroPrestamo
          {...cobrando}
          uvaHoy={uvaHoy}
          onConfirmar={confirmarCobro}
          onClose={() => setCobrando(null)}
        />
      )}

      {mostrarImportar && (
        <Hoja
          titulo="Importar préstamo"
          onClose={() => setMostrarImportar(false)}
        >
          {prestamoImportado ? (
            <div className="formulario">
              <div className="repaso">
                <small>Se va a guardar como</small>
                <h3>
                  {prestamoImportado.rolParaReceptor.includes("Dado")
                    ? "Yo presté"
                    : "Me prestaron"}
                </h3>
                <strong>
                  {formatearEn(
                    prestamoImportado.moneda,
                    prestamoImportado.montoTotal,
                  )}
                </strong>
                <p className="nota">
                  {prestamoImportado.cuotas?.length || 1}{" "}
                  {(prestamoImportado.cuotas?.length || 1) === 1
                    ? "cuota"
                    : "cuotas"}
                  , préstamo del {formatearFecha(prestamoImportado.fecha)}
                </p>
              </div>
              <Campo etiqueta="¿Con quién es el préstamo?">
                <input
                  type="text"
                  placeholder={
                    prestamoImportado.emisorNombre || "Ej: Juan, Hermano, Mamá"
                  }
                  value={nombreImportar}
                  onChange={(e) => setNombreImportar(e.target.value)}
                />
              </Campo>
              <div className="pie">
                <button
                  type="button"
                  className="btn"
                  onClick={() => setPrestamoImportado(null)}
                >
                  Atrás
                </button>
                <button
                  type="button"
                  className="btn btn-principal"
                  onClick={confirmarImportacion}
                >
                  {" "}
                  Guardar préstamo
                </button>
              </div>
            </div>
          ) : (
            <div className="formulario">
              <Campo
                etiqueta="Código que te mandaron por WhatsApp"
                ayuda="Si la otra persona anotó que te prestó, en tu app queda como deuda tuya, con las mismas cuotas."
              >
                <textarea
                  rows="4"
                  placeholder="FFA-LOAN:..."
                  value={codigoImportar}
                  onChange={(e) => setCodigoImportar(e.target.value)}
                />
              </Campo>
              <button
                type="button"
                className="btn btn-principal btn-grande"
                onClick={leerCodigo}
              >
                Leer código
              </button>
            </div>
          )}
        </Hoja>
      )}

      {cargando ? (
        <p className="nota">Cargando préstamos...</p>
      ) : prestamos.length === 0 ? (
        <Vacio icono={HandCoins} titulo="Todavía no cargaste préstamos">
          <p>Anotá lo que prestaste o lo que te prestaron, con sus cuotas.</p>
          <button className="btn btn-principal" onClick={abrirNuevo}>
            <Plus size={18} /> Nuevo préstamo
          </button>
        </Vacio>
      ) : (
        <>
          {(prestamos.length > 1 || filtro !== "todos") && (
            <div className="filtros">
              <div className="chips" role="group" aria-label="Mostrar">
                {[
                  ["todos", "Todos"],
                  ["dado", "Me deben"],
                  ["recibido", "Yo debo"],
                ].map(([clave, texto]) => (
                  <button
                    key={clave}
                    aria-pressed={filtro === clave}
                    onClick={() => setFiltro(clave)}
                  >
                    {texto}
                  </button>
                ))}
              </div>
              {prestamos.length > 4 && (
                <Buscador
                  valor={busqueda}
                  onChange={setBusqueda}
                  ayuda="Buscar por persona o motivo"
                />
              )}
            </div>
          )}
          {visibles.length === 0 && (
            <p className="nota">No hay préstamos que coincidan.</p>
          )}
          <div className="prestamos">{activos.map(tarjeta)}</div>
          {saldados.length > 0 && (
            <>
              <h2 className="titulo-seccion">Saldados</h2>
              <div className="prestamos">{saldados.map(tarjeta)}</div>
            </>
          )}
        </>
      )}
    </div>
  );
};

export default Prestamos;
