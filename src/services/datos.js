import { guardarEnFirestore, eliminarDeFirestore } from "./firebase";

const CLAVE_PRESTAMOS = "ff_local_db_prestamos";

const CLAVE_GASTOS = "ff_local_db_gastos";

const CLAVE_INGRESOS = "ff_local_db_ingresos";

const CLAVE_COLA = "ff_local_pending_queue";

const CLAVE_URL_SCRIPT = "ff_config_script_url";

const URL_SCRIPT_POR_DEFECTO = import.meta.env.VITE_SCRIPT_URL || "";

export const getUrlScript = () =>
  localStorage.getItem(CLAVE_URL_SCRIPT) || URL_SCRIPT_POR_DEFECTO;

export const setUrlScript = (url) => {
  localStorage.setItem(
    CLAVE_URL_SCRIPT,
    (url || URL_SCRIPT_POR_DEFECTO).trim(),
  );
};

export const claveDeHoja = (hoja) =>
  hoja === "Prestamos"
    ? CLAVE_PRESTAMOS
    : hoja === "Ingresos"
      ? CLAVE_INGRESOS
      : CLAVE_GASTOS;

export const leerRegistros = async (hoja) => {
  const clave = claveDeHoja(hoja);
  const guardado = localStorage.getItem(clave);
  let registros = guardado ? JSON.parse(guardado) : [];
  const esValido = (registro) =>
    !registro || typeof registro != "object"
      ? false
      : hoja === "Prestamos"
        ? !!registro["Familiar/Persona"] ||
          !!registro.Familiar ||
          !!registro.Persona ||
          (!!registro.Monto && !!(parseFloat(registro.Monto) > 0)) ||
          (!!registro["Monto Total"] &&
            !!(parseFloat(registro["Monto Total"]) > 0))
        : hoja === "Gastos" || hoja === "Ingresos"
          ? (!!registro.Monto && !!(parseFloat(registro.Monto) > 0)) ||
            !!registro.Detalle ||
            !!registro.Categoría ||
            !!registro.Categoria
          : true;
  registros = registros.filter(esValido);
  return registros;
};

export const agregarRegistro = async (hoja, valores, extra = null) => {
  const clave = claveDeHoja(hoja);
  const guardado = localStorage.getItem(clave);
  let registros = guardado ? JSON.parse(guardado) : [];
  const nuevoId = `${hoja.slice(0, 1).toUpperCase()}-${Date.now()}`;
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
    registros.unshift({
      ID: valores[0] || nuevoId,
      Fecha: valores[1],
      Tipo: valores[2],
      "Familiar/Persona": valores[3],
      Teléfono: valores[4],
      "Monto Total": valores[5],
      "Saldo Pendiente": valores[6],
      Estado: valores[7],
      Observaciones: valores[8],
      Cuotas: cuotas,
      _local: true,
    });
  } else if (hoja === "Gastos") {
    registros.unshift({
      ID: nuevoId,
      Fecha: valores[0],
      Categoría: valores[1],
      Detalle: valores[2],
      Monto: valores[3],
      "Pagado por": valores[4],
      "Medio de Pago": valores[5],
      Ticket: valores[6] || "-",
      ticketFotos: Array.isArray(extra) ? extra : extra ? [extra] : [],
      _local: true,
    });
  } else if (hoja === "Ingresos") {
    registros.unshift({
      ID: nuevoId,
      Fecha: valores[0],
      Categoría: valores[1],
      Detalle: valores[2],
      Monto: valores[3],
      "Recibido por": valores[4],
      "Medio de Pago": valores[5],
      _local: true,
    });
  }
  localStorage.setItem(clave, JSON.stringify(registros));
  if (hoja === "Prestamos") {
    guardarEnFirestore("prestamos", registros[0]);
  } else if (hoja === "Gastos") {
    guardarEnFirestore("gastos", registros[0]);
  } else if (hoja === "Ingresos") {
    guardarEnFirestore("ingresos", registros[0]);
  }
  const cola = getColaPendiente();
  cola.push({
    id: `sync_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    sheetName: hoja,
    action: "add",
    recordId: registros[0].ID,
    values: valores,
  });
  localStorage.setItem(CLAVE_COLA, JSON.stringify(cola));
  sincronizarCola();
  return {
    success: true,
    localSaved: true,
  };
};

export const pagarCuota = async (
  prestamoId,
  numeroCuota,
  fechaPago = new Date().toISOString().split("T")[0],
  medioPago = "Efectivo",
) => {
  const clave = CLAVE_PRESTAMOS;
  const guardado = localStorage.getItem(clave);
  let prestamos = guardado ? JSON.parse(guardado) : [];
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
  prestamos[indice] = {
    ...prestamo,
    "Saldo Pendiente": String(nuevoSaldo),
    Estado: nuevoEstado,
    Cuotas: cuotas,
  };
  localStorage.setItem(clave, JSON.stringify(prestamos));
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
  if (esDado) {
    await agregarRegistro("Ingresos", [
      fechaPago,
      "Cobro Préstamo",
      `Cobro cuota ${cuota.numero}/${cuotas.length} de ${persona} (${prestamo.ID})`,
      montoCuota,
      "Yo",
      medioPago,
    ]);
  } else {
    await agregarRegistro("Gastos", [
      fechaPago,
      "Pago Préstamo",
      `Pago cuota ${cuota.numero}/${cuotas.length} a ${persona} (${prestamo.ID})`,
      montoCuota,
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

export const actualizarPrestamo = async (id, cambios) => {
  const clave = CLAVE_PRESTAMOS;
  const guardado = localStorage.getItem(clave);
  let registros = guardado ? JSON.parse(guardado) : [];
  let actualizado = null;
  registros = registros.map((registro) =>
    registro.ID === id
      ? ((actualizado = {
          ...registro,
          ...cambios,
        }),
        actualizado)
      : registro,
  );
  localStorage.setItem(clave, JSON.stringify(registros));
  if (actualizado) {
    guardarEnFirestore("prestamos", actualizado);
  }
  return {
    success: true,
  };
};

export const actualizarGasto = async (id, cambios) => {
  const clave = CLAVE_GASTOS;
  const guardado = localStorage.getItem(clave);
  let registros = guardado ? JSON.parse(guardado) : [];
  let actualizado = null;
  registros = registros.map((registro, indice) =>
    registro.ID === id || indice === id
      ? ((actualizado = {
          ...registro,
          ...cambios,
        }),
        actualizado)
      : registro,
  );
  localStorage.setItem(clave, JSON.stringify(registros));
  if (actualizado) {
    guardarEnFirestore("gastos", actualizado);
  }
  return {
    success: true,
  };
};

export const actualizarIngreso = async (id, cambios) => {
  const clave = CLAVE_INGRESOS;
  const guardado = localStorage.getItem(clave);
  let registros = guardado ? JSON.parse(guardado) : [];
  let actualizado = null;
  registros = registros.map((registro, indice) =>
    registro.ID === id || indice === id
      ? ((actualizado = {
          ...registro,
          ...cambios,
        }),
        actualizado)
      : registro,
  );
  localStorage.setItem(clave, JSON.stringify(registros));
  if (actualizado) {
    guardarEnFirestore("ingresos", actualizado);
  }
  return {
    success: true,
  };
};

export const eliminarPrestamo = async (id) => {
  const clave = CLAVE_PRESTAMOS;
  const guardado = localStorage.getItem(clave);
  let registros = guardado ? JSON.parse(guardado) : [];
  registros = registros.filter((registro) => registro.ID !== id);
  localStorage.setItem(clave, JSON.stringify(registros));
  eliminarDeFirestore("prestamos", id);
  return {
    success: true,
  };
};

export const eliminarGasto = async (id) => {
  const clave = CLAVE_GASTOS;
  const guardado = localStorage.getItem(clave);
  let registros = guardado ? JSON.parse(guardado) : [];
  registros = registros.filter(
    (registro, indice) => registro.ID !== id && indice !== id,
  );
  localStorage.setItem(clave, JSON.stringify(registros));
  eliminarDeFirestore("gastos", id);
  return {
    success: true,
  };
};

export const eliminarIngreso = async (id) => {
  const clave = CLAVE_INGRESOS;
  const guardado = localStorage.getItem(clave);
  let registros = guardado ? JSON.parse(guardado) : [];
  registros = registros.filter(
    (registro, indice) => registro.ID !== id && indice !== id,
  );
  localStorage.setItem(clave, JSON.stringify(registros));
  eliminarDeFirestore("ingresos", id);
  return {
    success: true,
  };
};

export const getColaPendiente = () => {
  try {
    const guardado = localStorage.getItem(CLAVE_COLA);
    if (guardado) {
      return JSON.parse(guardado);
    } else {
      return [];
    }
  } catch {
    return [];
  }
};

const enviarCola = async () => {
  const url = getUrlScript();
  if (!url || !navigator.onLine) {
    return { synced: 0 };
  }
  const cola = getColaPendiente();
  let enviados = 0;
  for (const item of cola) {
    try {
      const respuesta = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({
          sheet: item.sheetName,
          id: item.recordId,
          values: item.values,
        }),
      });
      if (respuesta.ok) {
        enviados++;
        // Se relee la cola: pudo sumarse otro registro mientras se enviaba este.
        localStorage.setItem(
          CLAVE_COLA,
          JSON.stringify(getColaPendiente().filter((p) => p.id !== item.id)),
        );
      }
    } catch {
      // Queda en la cola para el próximo intento.
    }
  }
  return { synced: enviados, remaining: getColaPendiente().length };
};
// Un solo envío a la vez. Si hay uno en curso se espera ese, porque dos envíos
// en paralelo mandan los mismos registros y los duplican en la planilla.
let envioEnCurso = null;
export const sincronizarCola = () => {
  envioEnCurso ??= enviarCola().finally(() => {
    envioEnCurso = null;
  });
  return envioEnCurso;
};
export const recrearPlanilla = async () => {
  const url = getUrlScript();
  if (!url || !navigator.onLine) {
    throw new Error(
      "No hay URL de Google Sheets configurada o no hay conexión.",
    );
  }
  const prestamos = JSON.parse(localStorage.getItem(CLAVE_PRESTAMOS) || "[]");
  const gastos = JSON.parse(localStorage.getItem(CLAVE_GASTOS) || "[]");
  const ingresos = JSON.parse(localStorage.getItem(CLAVE_INGRESOS) || "[]");
  const payload = {
    action: "recreateAll",
    data: {
      prestamos: prestamos.map((prestamo) => {
        let cuotas = Array.isArray(prestamo.Cuotas) ? prestamo.Cuotas : [];
        if (typeof prestamo.Cuotas == "string") {
          try {
            cuotas = JSON.parse(prestamo.Cuotas);
          } catch {}
        }
        return {
          id: prestamo.ID,
          fecha: prestamo.Fecha,
          tipo: prestamo.Tipo,
          persona:
            prestamo["Familiar/Persona"] ||
            prestamo.Familiar ||
            prestamo.Persona ||
            "-",
          telefono: prestamo.Teléfono || prestamo.Telefono || "-",
          montoTotal: parseFloat(
            prestamo["Monto Total"] || prestamo.Monto || 0,
          ),
          cuotas: cuotas.length || 1,
          estado: prestamo.Estado || "Pendiente",
          medioPago: prestamo.Observaciones || prestamo.MedioPago || "Efectivo",
          cronograma: cuotas,
        };
      }),
      gastos,
      ingresos,
    },
  };
  if (
    !(
      await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "text/plain;charset=utf-8",
        },
        body: JSON.stringify(payload),
      })
    ).ok
  ) {
    throw new Error("Error al recrear la planilla en Google Sheets");
  }
  return {
    success: true,
    totalPrestamos: prestamos.length,
    totalGastos: gastos.length,
    totalIngresos: ingresos.length,
  };
};

export const refrescarPlanilla = async () => {
  getUrlScript();
  if (navigator.onLine) {
    try {
      await recrearPlanilla();
    } catch (i) {
      console.warn("[Refresh] Error actualizando Sheets:", i);
    }
  }
  return {
    success: true,
  };
};
