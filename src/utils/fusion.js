// Reglas para unir los datos del celular con los de Firebase sin perder nada.
//
// Campos internos de cada registro:
//   _v          2 = guardado por esta versión. Sin _v viene de la app original,
//               que no guardaba en el celular cuándo cambió cada cosa.
//   _updatedAt  fecha del último cambio
//   _subido     (solo en el celular) el _updatedAt que ya está en Firebase
//   _borrado    eliminado; se conserva para que el borrado llegue a todos lados
//   _fotos      ids de las fotos del ticket, que se guardan aparte
//   _viejo      (solo en el celular) bajado de lo que subió la app original
const VERSION = 2;
const SOLO_CELULAR = ["_subido", "_viejo", "_local", "ticketFotos"];

export const nuevoId = (hoja) =>
  `${hoja.slice(0, 1).toUpperCase()}-${Date.now()}-${Math.random().toString(36).slice(2, 6).padEnd(4, "0")}`;

// Siempre posterior al cambio anterior, aunque el reloj del celular atrase.
export const fechaDeCambio = (anterior) => {
  const previa = Date.parse(anterior || "") || 0;
  return new Date(Math.max(Date.now(), previa + 1)).toISOString();
};

export const marcarCambio = (registro) => {
  const { _viejo, ...resto } = registro;
  return {
    ...resto,
    _v: VERSION,
    _updatedAt: fechaDeCambio(registro._updatedAt),
  };
};

export const estaPendiente = (registro) =>
  !registro._v || registro._subido !== registro._updatedAt;

export const paraFirebase = (registro) =>
  Object.fromEntries(
    Object.entries(registro).filter(
      ([campo, valor]) => !SOLO_CELULAR.includes(campo) && valor !== undefined,
    ),
  );

const ordenar = (valor) => {
  if (Array.isArray(valor)) return valor.map(ordenar);
  if (valor && typeof valor === "object") {
    return Object.fromEntries(
      Object.keys(valor)
        .sort()
        .map((k) => [k, ordenar(valor[k])]),
    );
  }
  return valor;
};

// Lo que ve la persona, sin los campos internos.
export const contenido = (registro) => {
  const visible = Object.entries(paraFirebase(registro)).filter(
    ([campo]) => !campo.startsWith("_") && campo !== "id",
  );
  return JSON.stringify([
    ordenar(Object.fromEntries(visible)),
    registro._fotos || [],
    !!registro._borrado,
  ]);
};

// La app original podía dejar registros sin ID, o dos con el mismo. En Firebase
// uno taparía al otro, así que cada uno pasa a tener el suyo.
export const asegurarIds = (registros, hoja) => {
  const usados = new Set();
  return registros
    .filter((registro) => registro && typeof registro === "object")
    .map((registro) => {
      let id = String(registro.ID || registro.id || "").replace(/\//g, "-");
      if (!id || id === "." || id === ".." || usados.has(id)) {
        id = nuevoId(hoja);
      }
      usados.add(id);
      return registro.ID === id ? registro : { ...registro, ID: id };
    });
};

const adoptar = (remoto) => ({
  ...remoto,
  _v: VERSION,
  _updatedAt: remoto._updatedAt || new Date(0).toISOString(),
  _subido: remoto._updatedAt || new Date(0).toISOString(),
  ...(remoto._v ? {} : { _viejo: true }),
});

const elegir = (local, remoto) => {
  if (contenido(local) === contenido(remoto)) {
    // Mismo contenido: no hay nada que elegir ni que subir.
    return { queda: adoptar(remoto) };
  }
  if (!local._v) {
    // La app original no subía los pagos de cuotas, así que el celular está más
    // al día que lo que ella misma dejó en Firebase.
    return remoto._v
      ? { queda: adoptar(remoto), descartado: local }
      : {
          queda: marcarCambio({
            ...local,
            _updatedAt: remoto._updatedAt,
            _subido: remoto._updatedAt,
          }),
          descartado: remoto,
        };
  }
  const cambioRemoto = remoto._updatedAt !== local._subido;
  if (local._updatedAt > (remoto._updatedAt || "")) {
    return {
      queda: { ...local, _subido: remoto._updatedAt },
      descartado: cambioRemoto ? remoto : undefined,
    };
  }
  return {
    queda: adoptar(remoto),
    descartado: estaPendiente(local) ? local : undefined,
  };
};

// Une las dos listas. Que un registro falte en Firebase nunca lo borra del
// celular: se vuelve a subir. Los borrados viajan con _borrado.
export const fusionar = (locales, remotos) => {
  const porId = new Map(remotos.map((r) => [r.ID, r]));
  const descartados = [];
  const registros = locales.map((local) => {
    const remoto = porId.get(local.ID);
    porId.delete(local.ID);
    if (!remoto) {
      if (!local._v) return marcarCambio(local);
      const { _subido, ...resto } = local;
      return resto;
    }
    const { queda, descartado } = elegir(local, remoto);
    if (descartado) descartados.push(descartado);
    return queda;
  });
  const nuevos = [...porId.values()].map(adoptar);
  return {
    registros: nuevos.length
      ? [...nuevos, ...registros].sort((a, b) =>
          String(b.Fecha || "").localeCompare(String(a.Fecha || "")),
        )
      : registros,
    descartados,
  };
};

// La app original numeraba los préstamos con cuatro cifras, así que dos personas
// pueden tener el mismo número. En la familia llevan además una marca de quién
// los trajo, y al volver a los datos propios la pierden.
const ID_CORTO = /^P-(IMP-)?\d{1,6}$/;
const marcaDe = (uid) => `-${uid.slice(0, 6)}`;
const idEnEspacio = (id, uid, enFamilia) => {
  const marca = marcaDe(uid);
  if (enFamilia) return ID_CORTO.test(id) ? id + marca : id;
  const sinMarca = id.endsWith(marca) ? id.slice(0, -marca.length) : id;
  return ID_CORTO.test(sinMarca) ? sinMarca : id;
};

// Prepara los registros para subirlos a otro lugar: de lo propio a la familia o
// al revés.
export const mudar = (registros, uid, enFamilia) =>
  registros.map(({ _subido, _viejo, ...registro }) => ({
    ...registro,
    ID: idEnEspacio(registro.ID, uid, enFamilia),
  }));

// Suma un respaldo a lo que hay. No pisa lo actual, salvo que esté borrado o
// que sea lo que la app original dejó atrasado en Firebase.
export const sumarRespaldo = (actuales, respaldo) => {
  const porId = new Map(actuales.map((r) => [r.ID, r]));
  const agregados = [];
  const descartados = [];
  for (const registro of respaldo) {
    if (registro._borrado) continue;
    const { _subido, ...limpio } = registro;
    const actual = porId.get(registro.ID);
    if (!actual) {
      agregados.push(marcarCambio(limpio));
    } else if (contenido(actual) !== contenido(limpio)) {
      if (actual._borrado || actual._viejo) {
        porId.set(
          registro.ID,
          marcarCambio({
            ...limpio,
            _updatedAt: actual._updatedAt,
            _subido: actual._subido,
          }),
        );
        if (actual._viejo) descartados.push(actual);
      } else {
        descartados.push(limpio);
      }
    }
  }
  return {
    registros: [...agregados, ...actuales.map((r) => porId.get(r.ID))],
    agregados: agregados.length,
    descartados,
  };
};
