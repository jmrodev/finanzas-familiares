import {
  asegurarIds,
  estaPendiente,
  fusionar,
  marcarCambio,
  nuevoId,
  sumarRespaldo,
} from "../utils/fusion.js";
import { hoyTexto } from "../utils/fecha.js";
import { guardar, guardarFotos, leer, leerFoto, sumar } from "./almacen.js";
import { hayCuenta, sincronizarNube } from "./nube.js";
import { enviarCopia } from "./planilla.js";

// Firebase es la fuente principal. Lo que está en el celular es la copia de
// trabajo: se escribe primero acá, funciona sin conexión y después se sube.
// "Config" guarda lo que no es un movimiento, como topes y gastos fijos.
export const HOJAS = ["Prestamos", "Gastos", "Ingresos", "Config"];

// Cola de la app original. Sus registros ya están en las listas de arriba.
const CLAVE_COLA_VIEJA = "ff_local_pending_queue";

const CLAVE_VERSION = "ff_datos_version";

const CLAVE_URL_SCRIPT = "ff_config_script_url";

const URL_SCRIPT_POR_DEFECTO = import.meta.env?.VITE_SCRIPT_URL || "";

export const getUrlScript = () =>
  localStorage.getItem(CLAVE_URL_SCRIPT) ?? URL_SCRIPT_POR_DEFECTO;

// Vacía significa desconectada, aunque haya una por defecto.
export const setUrlScript = (url) => {
  localStorage.setItem(CLAVE_URL_SCRIPT, (url || "").trim());
};

export const claveDeHoja = (hoja) => `ff_local_db_${hoja.toLowerCase()}`;

const oyentes = new Set();
// Avisa cuando cambian los datos por algo que no hizo esta pantalla: llegó un
// cambio de Firebase, una foto o un respaldo. Devuelve la función para dejar de
// escuchar.
export const alCambiarDatos = (oyente) => {
  oyentes.add(oyente);
  return () => oyentes.delete(oyente);
};
export const avisarCambioDeDatos = () => oyentes.forEach((oyente) => oyente());

// Todos los registros, también los borrados. Es para sincronizar.
export const leerTodo = (hoja) =>
  JSON.parse(localStorage.getItem(claveDeHoja(hoja)) || "[]");

export const guardarTodo = (hoja, registros) =>
  localStorage.setItem(claveDeHoja(hoja), JSON.stringify(registros));

// Pasa las fotos de un gasto a IndexedDB y deja en el registro solo sus ids.
export const separarFotos = async (registro) => {
  const { ticketFotos, ticketBase64, ...resto } = registro;
  let fotos = [ticketFotos, ticketBase64].flat().filter(Boolean);
  if (String(resto.Ticket || "").startsWith("data:image")) {
    fotos.push(resto.Ticket);
    resto.Ticket = "📸 1 foto adjunta";
  }
  if (fotos.length === 0) return resto;
  const ids = await guardarFotos(fotos);
  return { ...resto, _fotos: [...new Set([...(resto._fotos || []), ...ids])] };
};

let preparacion;
// La primera vez que corre esta versión: guarda los datos tal como estaban, les
// da ID a los que no tienen y saca las fotos de localStorage.
export const prepararDatos = () => {
  preparacion ??= (async () => {
    if (localStorage.getItem(CLAVE_VERSION) === "2") return;
    const original = {};
    for (const clave of [...HOJAS.map(claveDeHoja), CLAVE_COLA_VIEJA]) {
      const valor = localStorage.getItem(clave);
      if (valor) original[clave] = valor;
    }
    if (Object.keys(original).length > 0 && !(await leer("original"))) {
      await guardar("original", original);
    }
    for (const hoja of HOJAS) {
      const registros = asegurarIds(leerTodo(hoja), hoja);
      guardarTodo(hoja, await Promise.all(registros.map(separarFotos)));
    }
    localStorage.removeItem(CLAVE_COLA_VIEJA);
    localStorage.setItem(CLAVE_VERSION, "2");
  })().catch((error) => {
    preparacion = undefined;
    throw error;
  });
  return preparacion;
};

const esValido = (hoja, registro) =>
  !registro || typeof registro != "object" || registro._borrado
    ? false
    : hoja === "Config"
      ? true
      : hoja === "Prestamos"
        ? !!registro["Familiar/Persona"] ||
          !!registro.Familiar ||
          !!registro.Persona ||
          parseFloat(registro.Monto) > 0 ||
          parseFloat(registro["Monto Total"]) > 0
        : parseFloat(registro.Monto) > 0 ||
          !!registro.Detalle ||
          !!registro.Categoría ||
          !!registro.Categoria;

// Las fotos solo se cargan si se piden, porque pesan.
export const leerRegistros = async (hoja, { fotos = false } = {}) => {
  await prepararDatos();
  const registros = leerTodo(hoja).filter((r) => esValido(hoja, r));
  if (!fotos) return registros;
  return Promise.all(
    registros.map(async (registro) =>
      registro._fotos?.length
        ? {
            ...registro,
            ticketFotos: (
              await Promise.all(registro._fotos.map(leerFoto))
            ).filter(Boolean),
          }
        : registro,
    ),
  );
};

// `campos` son datos que no están en `valores`, como la moneda de un préstamo.
// Con un ID que ya existe (un gasto fijo anotado, eliminado y vuelto a anotar)
// reemplaza ese registro.
export const agregarRegistro = async (
  hoja,
  valores,
  extra = null,
  campos = {},
) => {
  await prepararDatos();
  let nuevo;
  if (hoja === "Prestamos") {
    let cuotas = [];
    if (Array.isArray(extra)) {
      cuotas = extra;
    } else if (valores[9]) {
      try {
        cuotas =
          typeof valores[9] == "string" ? JSON.parse(valores[9]) : valores[9];
      } catch {
        cuotas = [];
      }
    }
    nuevo = {
      ID: valores[0] || nuevoId(hoja),
      Fecha: valores[1],
      Tipo: valores[2],
      "Familiar/Persona": valores[3],
      Teléfono: valores[4],
      "Monto Total": valores[5],
      "Saldo Pendiente": valores[6],
      Estado: valores[7],
      Observaciones: valores[8],
      Cuotas: cuotas,
    };
  } else if (hoja === "Gastos") {
    nuevo = {
      ID: nuevoId(hoja),
      Fecha: valores[0],
      Categoría: valores[1],
      Detalle: valores[2],
      Monto: valores[3],
      "Pagado por": valores[4],
      "Medio de Pago": valores[5],
      Ticket: valores[6] || "-",
      ticketFotos: Array.isArray(extra) ? extra : extra ? [extra] : [],
    };
  } else if (hoja === "Ingresos") {
    nuevo = {
      ID: nuevoId(hoja),
      Fecha: valores[0],
      Categoría: valores[1],
      Detalle: valores[2],
      Monto: valores[3],
      "Recibido por": valores[4],
      "Medio de Pago": valores[5],
    };
  }
  nuevo = await separarFotos({ ...nuevo, ...campos });
  const registros = leerTodo(hoja);
  const { _updatedAt, _subido } =
    registros.find((r) => r.ID === nuevo.ID) || {};
  nuevo = marcarCambio({ ...nuevo, _updatedAt, _subido });
  guardarTodo(hoja, [nuevo, ...registros.filter((r) => r.ID !== nuevo.ID)]);
  sincronizarCola();
  return {
    success: true,
    localSaved: true,
    id: nuevo.ID,
  };
};

// `pago` es para los préstamos en dólares o ajustados: `montoPagado`, los pesos
// que se pagaron de verdad (0 si no hubo pesos), y `cotizacion`.
export const pagarCuota = async (
  prestamoId,
  numeroCuota,
  fechaPago = hoyTexto(),
  medioPago = "Efectivo",
  pago = {},
) => {
  await prepararDatos();
  const prestamos = leerTodo("Prestamos");
  const indice = prestamos.findIndex((p) => p.ID === prestamoId);
  if (indice === -1) {
    throw new Error("Préstamo no encontrado");
  }
  const prestamo = prestamos[indice];
  let cuotas = Array.isArray(prestamo.Cuotas) ? [...prestamo.Cuotas] : [];
  if (cuotas.length === 0) {
    cuotas = [
      {
        numero: 1,
        totalCuotas: 1,
        monto: parseFloat(prestamo["Monto Total"] || 0),
        fechaVencimiento: prestamo.Fecha || fechaPago,
        fechaPago: null,
        estado: "Pendiente",
      },
    ];
  }
  const indiceCuota = cuotas.findIndex(
    (c) => Number(c.numero) === Number(numeroCuota),
  );
  if (indiceCuota === -1) {
    throw new Error(`Cuota número ${numeroCuota} no encontrada`);
  }
  const cuota = cuotas[indiceCuota];
  const montoCuota = parseFloat(cuota.monto || 0);
  cuotas[indiceCuota] = {
    ...cuota,
    estado: "Pagada",
    fechaPago,
    medioPago,
    ...pago,
  };
  const pendientes = cuotas.filter((c) => c.estado !== "Pagada");
  const nuevoSaldo = pendientes.reduce(
    (total, c) => total + parseFloat(c.monto || 0),
    0,
  );
  const nuevoEstado =
    nuevoSaldo <= 0
      ? "Cancelado"
      : pendientes.length < cuotas.length
        ? "Parcial"
        : "Pendiente";
  prestamos[indice] = marcarCambio({
    ...prestamo,
    "Saldo Pendiente": String(nuevoSaldo),
    Estado: nuevoEstado,
    Cuotas: cuotas,
  });
  guardarTodo("Prestamos", prestamos);
  const esDado =
    String(prestamo.Tipo || prestamo["Tipo (Dado/Recibido)"] || "")
      .toLowerCase()
      .includes("dado") ||
    String(prestamo.Tipo || "")
      .toLowerCase()
      .includes("presté") ||
    String(prestamo.Tipo || "")
      .toLowerCase()
      .includes("preste");
  const persona =
    prestamo["Familiar/Persona"] || prestamo.Familiar || "Familiar";
  const montoAnotado = pago.montoPagado ?? montoCuota;
  if (pago.montoPagado === 0) {
    // Se pagó en dólares: no entraron ni salieron pesos.
    sincronizarCola();
  } else if (esDado) {
    await agregarRegistro("Ingresos", [
      fechaPago,
      "Cobro Préstamo",
      `Cobro cuota ${cuota.numero}/${cuotas.length} de ${persona} (${prestamo.ID})`,
      montoAnotado,
      "Yo",
      medioPago,
    ]);
  } else {
    await agregarRegistro("Gastos", [
      fechaPago,
      "Pago Préstamo",
      `Pago cuota ${cuota.numero}/${cuotas.length} a ${persona} (${prestamo.ID})`,
      montoAnotado,
      "Yo",
      medioPago,
      "-",
    ]);
  }
  return {
    success: true,
    nuevoSaldo,
    nuevoEstado,
    cuotas,
  };
};

const actualizar = async (hoja, id, cambios) => {
  await prepararDatos();
  let nuevos = cambios;
  if (cambios.ticketFotos) {
    // Una foto que todavía no se bajó no se ve en el formulario: se conserva.
    const { _fotos = [] } = leerTodo(hoja).find((r) => r.ID === id) || {};
    const sinBajar = [];
    for (const foto of _fotos) {
      if (!(await leerFoto(foto))) sinBajar.push(foto);
    }
    const { ticketFotos, ...resto } = cambios;
    nuevos = {
      ...resto,
      _fotos: [...sinBajar, ...(await guardarFotos(ticketFotos))],
    };
  }
  guardarTodo(
    hoja,
    leerTodo(hoja).map((registro) =>
      registro.ID === id ? marcarCambio({ ...registro, ...nuevos }) : registro,
    ),
  );
  sincronizarCola();
  return { success: true };
};

export const actualizarPrestamo = (id, cambios) =>
  actualizar("Prestamos", id, cambios);
export const actualizarGasto = (id, cambios) =>
  actualizar("Gastos", id, cambios);
export const actualizarIngreso = (id, cambios) =>
  actualizar("Ingresos", id, cambios);

// Queda marcado como borrado, para que el borrado llegue a Firebase y a los
// otros celulares en vez de reaparecer.
const eliminar = (hoja, id) => actualizar(hoja, id, { _borrado: true });
export const eliminarPrestamo = (id) => eliminar("Prestamos", id);
export const eliminarGasto = (id) => eliminar("Gastos", id);
export const eliminarIngreso = (id) => eliminar("Ingresos", id);

export const leerConfig = () => leerRegistros("Config");
// Crea el registro o lo reemplaza completo. Un id de Firebase no admite barras.
export const guardarConfig = async (id, datos) => {
  await prepararDatos();
  const ID = String(id).replace(/\//g, "-");
  const registros = leerTodo("Config");
  const { _updatedAt, _subido } = registros.find((r) => r.ID === ID) || {};
  const nuevo = marcarCambio({ ...datos, ID, _updatedAt, _subido });
  guardarTodo("Config", [nuevo, ...registros.filter((r) => r.ID !== ID)]);
  sincronizarCola();
  return { success: true, id: ID };
};
export const eliminarConfig = (id) =>
  eliminar("Config", String(id).replace(/\//g, "-"));

// Une lo que llegó de Firebase con lo del celular. Si había dos versiones
// distintas de un registro, la que no queda se guarda en "descartados".
export const recibirDeFirebase = async (hoja, remotos) => {
  await prepararDatos();
  const listos = await Promise.all(remotos.map(separarFotos));
  for (;;) {
    const antes = localStorage.getItem(claveDeHoja(hoja)) || "[]";
    const { registros, descartados } = fusionar(JSON.parse(antes), listos);
    const despues = JSON.stringify(registros);
    if (despues === antes) return;
    // Primero se guarda lo que se va a reemplazar. Si mientras tanto cambió algo
    // en el celular, se une de nuevo con eso.
    await guardarDescartados(hoja, descartados);
    if ((localStorage.getItem(claveDeHoja(hoja)) || "[]") !== antes) continue;
    localStorage.setItem(claveDeHoja(hoja), despues);
    avisarCambioDeDatos();
    return;
  }
};

export const guardarDescartados = (hoja, descartados) =>
  sumar(
    "descartados",
    descartados.map((registro) => ({
      hoja,
      fecha: new Date().toISOString(),
      registro,
    })),
  );

// Se subió la versión con esa fecha. Si mientras tanto cambió, sigue pendiente.
export const marcarSubido = (hoja, id, fecha) =>
  guardarTodo(
    hoja,
    leerTodo(hoja).map((registro) =>
      registro.ID === id && registro._updatedAt === fecha
        ? { ...registro, _subido: fecha }
        : registro,
    ),
  );

export const getPendientes = () =>
  HOJAS.flatMap((hoja) =>
    leerTodo(hoja)
      .filter(estaPendiente)
      .map((registro) => ({ hoja, registro })),
  );

const CLAVES_RESPALDO = {
  Prestamos: "prestamos",
  Gastos: "gastos",
  Ingresos: "ingresos",
  Config: "config",
};

export const armarRespaldo = async () => {
  await prepararDatos();
  const respaldo = {
    app: "finanzas-familiares",
    version: 2,
    fecha: new Date().toISOString(),
  };
  for (const hoja of HOJAS) {
    respaldo[CLAVES_RESPALDO[hoja]] = await leerRegistros(hoja, {
      fotos: true,
    });
  }
  respaldo.descartados = (await leer("descartados")) || [];
  respaldo.original = (await leer("original")) || null;
  return respaldo;
};

// Acepta un respaldo de esta versión o los datos copiados tal cual de la app
// original (claves ff_local_db_...).
export const restaurarRespaldo = async (texto) => {
  await prepararDatos();
  let datos;
  try {
    datos = JSON.parse(texto);
  } catch {
    datos = null;
  }
  const listas = HOJAS.map((hoja) => {
    let lista = datos?.[CLAVES_RESPALDO[hoja]] ?? datos?.[claveDeHoja(hoja)];
    if (typeof lista === "string") lista = JSON.parse(lista);
    return [hoja, lista];
  });
  if (!listas.some(([, lista]) => Array.isArray(lista))) {
    throw new Error("El archivo no es un respaldo de Finanzas Familiares.");
  }
  let agregados = 0;
  let distintos = 0;
  for (const [hoja, lista] of listas) {
    if (!Array.isArray(lista)) continue;
    const respaldo = await Promise.all(
      asegurarIds(lista, hoja).map(separarFotos),
    );
    const resultado = sumarRespaldo(leerTodo(hoja), respaldo);
    guardarTodo(hoja, resultado.registros);
    await guardarDescartados(hoja, resultado.descartados);
    agregados += resultado.agregados;
    distintos += resultado.descartados.length;
  }
  avisarCambioDeDatos();
  sincronizarCola();
  return { agregados, distintos };
};

// Lo que falta subir a Firebase. Sin cuenta conectada no hay adónde subir.
export const getColaPendiente = () => (hayCuenta() ? getPendientes() : []);

export const sincronizarCola = async () => {
  await sincronizarNube();
  await enviarCopia().catch(() => {});
  return { remaining: getColaPendiente().length };
};

export const recrearPlanilla = async () => {
  await sincronizarNube();
  return enviarCopia({ forzar: true });
};

export const refrescarPlanilla = async () => {
  await enviarCopia({ forzar: true }).catch((error) =>
    console.warn("[Planilla]", error.message),
  );
  return { success: true };
};
