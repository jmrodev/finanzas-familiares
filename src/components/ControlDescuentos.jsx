import { useEffect, useState } from "react";
import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Pencil,
  Plus,
  ReceiptText,
  Undo2,
  X,
} from "lucide-react";
import { leerConfig, leerRegistros } from "../services/datos";
import { quienSoy } from "../services/nube";
import {
  agregarDelResumen,
  cambiarCuota,
  corregirCuota,
  guardarTotalDelResumen,
} from "../services/descuentos";
import {
  clavePersona,
  destildar,
  elegirPersona,
  filasDelMes,
  idDeControl,
  mesSiguiente,
  pasarAlSiguiente,
  personasConDescuentos,
  proximoMes,
  resultadoDelControl,
  siVino,
  tildar,
} from "../utils/descuentos";
import { formatearMonto, partesDeFecha } from "../utils/formato";
import { correrMes } from "../utils/mes";
import { Campo, Hoja, Opciones, Vacio } from "./comunes";
import CampoMonto from "./CampoMonto";
import { CATEGORIAS } from "./categoriasGasto";

const tituloDeMes = (mes) => partesDeFecha(`${mes}-01`).titulo;
const nombreDeMes = (mes) => tituloDeMes(mes).toLowerCase();

const Resultado = ({ filas, total }) => {
  const { tildado, porRevisar, esperado, diferencia, coincide } =
    resultadoDelControl(filas, total);
  const faltan = `${porRevisar === 1 ? "Falta" : "Faltan"} revisar ${porRevisar}`;
  const [clase, texto] = coincide
    ? ["bien", "Todo coincide con el resumen."]
    : diferencia === null
      ? [
          "",
          porRevisar > 0
            ? `${faltan}.`
            : "Cargá el total del resumen para saber si coincide.",
        ]
      : diferencia === 0
        ? [
            "atencion",
            `El total ya coincide, pero ${porRevisar === 1 ? "queda 1" : `quedan ${porRevisar}`} sin tildar. Si no está en el resumen, marcá que no vino.`,
          ]
        : diferencia < 0
          ? [
              "atencion",
              `Lo tildado supera al resumen por ${formatearMonto(-diferencia)}. Revisá los montos.`,
            ]
          : porRevisar > 0
            ? [
                "",
                `${faltan}. Quedan ${formatearMonto(diferencia)} por tildar.`,
              ]
            : [
                "atencion",
                `El resumen tiene ${formatearMonto(diferencia)} más. Falta un crédito o cambió un monto.`,
              ];
  return (
    <div className="control-resultado" role="status">
      <div>
        <span>Tildado</span>
        <strong>{formatearMonto(tildado)}</strong>
      </div>
      <div>
        <span>Esperado</span>
        <strong>{formatearMonto(esperado)}</strong>
      </div>
      <p className={clase}>{texto}</p>
    </div>
  );
};

const FormularioMonto = ({ cuota, onGuardar, onCancelar }) => {
  const [monto, setMonto] = useState(String(cuota.monto));
  const [resto, setResto] = useState(false);
  const guardar = (e) => {
    e.preventDefault();
    if (!(parseFloat(monto) > 0)) {
      return alert("Ingresá un monto válido");
    }
    onGuardar(monto, resto);
  };
  return (
    <form className="formulario" onSubmit={guardar} noValidate>
      <Campo etiqueta="Monto que figura en el resumen ($)">
        <CampoMonto name="montoCuota" valor={monto} onChange={setMonto} />
      </Campo>
      {cuota.numero < cuota.totalCuotas && (
        <label className="casilla">
          <input
            type="checkbox"
            checked={resto}
            onChange={(e) => setResto(e.target.checked)}
          />
          Las cuotas que faltan también
        </label>
      )}
      <div className="acciones">
        <button type="submit" className="btn btn-principal">
          Guardar y tildar
        </button>
        <button type="button" className="btn" onClick={onCancelar}>
          Cancelar
        </button>
      </div>
    </form>
  );
};

const Fila = ({ fila, mes, abierta, onAbrir, onCambiar }) => {
  const [corrigiendo, setCorrigiendo] = useState(false);
  const { gasto, cuota, estado } = fila;
  const tildada = estado === "descontada";
  const noVino = estado === "no-vino";
  const cambiar = (cambio) =>
    onCambiar(() => cambiarCuota(gasto.ID, cuota.numero, cambio));
  const notas = [
    cuota.totalCuotas > 1
      ? `Cuota ${cuota.numero} de ${cuota.totalCuotas}`
      : "Un pago",
    noVino && `no vino, pasó a ${nombreDeMes(cuota.mes)}`,
    estado === "pendiente" &&
      cuota.mes < mes &&
      `atrasada, era de ${nombreDeMes(cuota.mes)}`,
    !noVino && cuota.previsto && `esperabas ${formatearMonto(cuota.previsto)}`,
  ].filter(Boolean);
  return (
    <li className={noVino ? "control-no-vino" : ""}>
      <div className="control-fila">
        {!noVino && (
          <button
            className="control-tilde"
            role="checkbox"
            aria-checked={tildada}
            aria-label={`${gasto.Detalle}, ${notas[0]}, está en el resumen`}
            onClick={() => cambiar(tildada ? destildar : (c) => tildar(c, mes))}
          >
            <span>{tildada && <Check size={18} strokeWidth={3} />}</span>
          </button>
        )}
        <button className="fila" aria-expanded={abierta} onClick={onAbrir}>
          <span className="fila-texto">
            <strong>{gasto.Detalle}</strong>
            <small>{notas.join(", ")}</small>
          </span>
          <span className="monto">{formatearMonto(cuota.monto)}</span>
          <ChevronDown className="flecha" size={16} />
        </button>
      </div>
      {abierta && (
        <div className="control-acciones">
          {corrigiendo ? (
            <FormularioMonto
              cuota={cuota}
              onCancelar={() => setCorrigiendo(false)}
              onGuardar={(monto, resto) => {
                setCorrigiendo(false);
                onCambiar(() =>
                  corregirCuota(gasto.ID, cuota.numero, monto, mes, resto),
                );
              }}
            />
          ) : (
            <div className="acciones">
              {noVino ? (
                <button
                  className="btn"
                  onClick={() => cambiar((c) => siVino(c, mes))}
                >
                  <Undo2 size={16} /> Sí vino
                </button>
              ) : (
                <>
                  <button className="btn" onClick={() => setCorrigiendo(true)}>
                    <Pencil size={16} /> Corregir monto
                  </button>
                  <button
                    className="btn"
                    onClick={() => cambiar((c) => pasarAlSiguiente(c, mes))}
                  >
                    <X size={16} /> No vino
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      )}
    </li>
  );
};

const NUEVO = {
  comercio: "",
  montoCuota: "",
  numero: "1",
  totalCuotas: "1",
  categoria: "Varios / Hogar",
};

const FormularioCredito = ({ mes, onGuardar, onClose }) => {
  const [form, setForm] = useState(NUEVO);
  const cambiar = (e) => setForm({ ...form, [e.target.name]: e.target.value });
  const numero = parseInt(form.numero, 10);
  const totalCuotas = parseInt(form.totalCuotas, 10);
  const guardar = (e) => {
    e.preventDefault();
    if (!form.comercio.trim()) {
      return alert("Poné el comercio");
    }
    if (!(parseFloat(form.montoCuota) > 0)) {
      return alert("Ingresá un monto válido");
    }
    if (!(numero >= 1 && numero <= totalCuotas && totalCuotas <= 60)) {
      return alert("Revisá las cuotas, por ejemplo 2 de 6");
    }
    onGuardar({
      ...form,
      comercio: form.comercio.trim(),
      numero,
      totalCuotas,
    });
  };
  return (
    <Hoja
      titulo="Agregar del resumen"
      subtitulo={`Un crédito que figura en ${nombreDeMes(mes)} y no estaba cargado.`}
      onClose={onClose}
    >
      <form className="formulario" onSubmit={guardar} noValidate>
        <Campo etiqueta="Comercio">
          <input
            type="text"
            name="comercio"
            placeholder="Ej: Casa Pérez"
            value={form.comercio}
            onChange={cambiar}
          />
        </Campo>
        <Campo etiqueta="Monto de esta cuota ($)">
          <CampoMonto
            name="montoCuota"
            placeholder="0"
            valor={form.montoCuota}
            onChange={(montoCuota) => setForm({ ...form, montoCuota })}
          />
        </Campo>
        <div className="dos-columnas">
          <Campo etiqueta="Cuota número">
            <input
              type="number"
              inputMode="numeric"
              min="1"
              name="numero"
              value={form.numero}
              onChange={cambiar}
            />
          </Campo>
          <Campo etiqueta="De un total de">
            <input
              type="number"
              inputMode="numeric"
              min="1"
              max="60"
              name="totalCuotas"
              value={form.totalCuotas}
              onChange={cambiar}
            />
          </Campo>
        </div>
        <Campo etiqueta="Categoría">
          <select name="categoria" value={form.categoria} onChange={cambiar}>
            {CATEGORIAS.map(([valor, texto]) => (
              <option value={valor} key={valor}>
                {texto}
              </option>
            ))}
          </select>
        </Campo>
        {numero >= 1 && numero <= 60 && (
          <p className="nota">
            La compra completa se anota como gasto de{" "}
            {nombreDeMes(correrMes(mes, -numero))}. Podés cambiar la fecha en
            Gastos.
          </p>
        )}
        <button type="submit" className="btn btn-principal btn-grande">
          Agregar y tildar
        </button>
      </form>
    </Hoja>
  );
};

// Control del resumen de descuentos: lo que la app espera de cada comercio,
// para tildarlo contra el resumen. `inicial` puede traer { mes, persona }.
const ControlDescuentos = ({ inicial, refreshKey, onDataChanged, onClose }) => {
  const [datos, setDatos] = useState(null);
  const [mesElegido, setMesElegido] = useState(inicial.mes);
  const [personaElegida, setPersonaElegida] = useState(null);
  const [abierta, setAbierta] = useState(null);
  const [agregando, setAgregando] = useState(false);
  // Solo mientras se escribe; después manda lo guardado.
  const [totalEscrito, setTotalEscrito] = useState(null);
  useEffect(() => {
    let vigente = true;
    Promise.all([leerRegistros("Gastos"), leerConfig()])
      .then(([gastos, config]) => vigente && setDatos({ gastos, config }))
      .catch((error) => console.error(error));
    return () => {
      vigente = false;
    };
  }, [refreshKey]);
  // Al terminar de revisar un mes, que no salte solo al siguiente.
  const persona =
    datos &&
    (personaElegida ??
      elegirPersona(datos.gastos, inicial.persona, quienSoy("Juan")));
  useEffect(() => {
    if (datos && !mesElegido) {
      setMesElegido(proximoMes(datos.gastos, persona) || mesSiguiente());
    }
  }, [datos, mesElegido, persona]);
  if (!datos || !mesElegido) {
    return null;
  }
  const mes = mesElegido;
  const { gastos, config } = datos;
  const personas = personasConDescuentos(gastos);
  const filas = filasDelMes(gastos, persona, mes);
  const guardado = config.find((c) => c.ID === idDeControl(mes, persona));
  const total = totalEscrito ?? guardado?.Total ?? "";
  const cambiarDatos = async (accion) => {
    try {
      await accion();
    } catch (error) {
      alert("Error: " + error.message);
    }
    onDataChanged();
  };
  const irAlMes = (nuevo) => {
    setMesElegido(nuevo);
    setAbierta(null);
    setTotalEscrito(null);
  };
  if (agregando) {
    return (
      <FormularioCredito
        mes={mes}
        onClose={() => setAgregando(false)}
        onGuardar={async (credito) => {
          await cambiarDatos(() =>
            agregarDelResumen({
              ...credito,
              mes,
              quien:
                personas.find(([clave]) => clave === persona)?.[1] ||
                quienSoy("Juan"),
            }),
          );
          setAgregando(false);
        }}
      />
    );
  }
  return (
    <Hoja
      titulo="Descuentos del sueldo"
      subtitulo="Pedí el resumen y tildá cada crédito que figure."
      onClose={onClose}
    >
      <div className="formulario">
        <div className="mes-navegar control-mes">
          <button
            className="btn-icono"
            onClick={() => irAlMes(correrMes(mes, -1))}
            aria-label="Mes anterior"
          >
            <ChevronLeft size={20} />
          </button>
          <h3>{tituloDeMes(mes)}</h3>
          <button
            className="btn-icono"
            onClick={() => irAlMes(correrMes(mes, 1))}
            aria-label="Mes siguiente"
          >
            <ChevronRight size={20} />
          </button>
        </div>
        {personas.length > 1 && (
          <Opciones
            etiqueta="Sueldo de"
            opciones={personas}
            valor={persona}
            onChange={(clave) => {
              setPersonaElegida(clavePersona(clave));
              setTotalEscrito(null);
              setAbierta(null);
            }}
          />
        )}
        {filas.length === 0 ? (
          <Vacio
            icono={ReceiptText}
            titulo={`Sin descuentos en ${nombreDeMes(mes)}`}
          >
            <p>
              Agregá los créditos de tu resumen. Las compras nuevas cargalas
              como gasto, con el medio de pago Descuento de sueldo.
            </p>
          </Vacio>
        ) : (
          <>
            <Campo etiqueta="Total del resumen ($)">
              <CampoMonto
                name="totalResumen"
                placeholder="0"
                valor={total}
                onChange={setTotalEscrito}
                onBlur={async () => {
                  if (
                    totalEscrito !== null &&
                    totalEscrito !== (guardado?.Total ?? "")
                  ) {
                    await cambiarDatos(() =>
                      guardarTotalDelResumen(mes, persona, totalEscrito),
                    );
                  }
                }}
              />
            </Campo>
            <Resultado filas={filas} total={total} />
            <ul className="lista control-lista">
              {filas.map((fila) => {
                const clave = `${fila.gasto.ID}-${fila.cuota.numero}`;
                return (
                  <Fila
                    key={`${mes}-${clave}-${fila.estado}`}
                    fila={fila}
                    mes={mes}
                    abierta={abierta === clave}
                    onAbrir={() => setAbierta(abierta === clave ? null : clave)}
                    onCambiar={(accion) => {
                      setAbierta(null);
                      cambiarDatos(accion);
                    }}
                  />
                );
              })}
            </ul>
          </>
        )}
        <button className="btn btn-grande" onClick={() => setAgregando(true)}>
          <Plus size={18} /> Agregar uno que falta
        </button>
      </div>
    </Hoja>
  );
};

export default ControlDescuentos;
