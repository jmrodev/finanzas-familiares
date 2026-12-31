import { useEffect, useState } from "react";
import { Receipt, ReceiptText, Repeat, X } from "lucide-react";
import {
  leerRegistros,
  actualizarGasto,
  eliminarGasto,
  leerConfig,
} from "../services/datos";
import { quienSoy } from "../services/nube";
import { confirmarConHuella } from "../services/biometria";
import { Vacio } from "./comunes";
import { iconoDeCategoria, nombreDeCategoria } from "./categoriasGasto";
import FormularioGasto, { fotosDe } from "./FormularioGasto";
import GastosFijos from "./GastosFijos";
import ListaMovimientos from "./ListaMovimientos";

const Gastos = ({ refreshKey, onDataChanged, onAviso, onVerDescuentos }) => {
  const [gastos, setGastos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [gastoEditando, setGastoEditando] = useState(null);
  const [visorFotos, setVisorFotos] = useState(null);
  const [config, setConfig] = useState([]);
  const [mostrarFijos, setMostrarFijos] = useState(false);
  useEffect(() => {
    let vigente = true;
    leerConfig()
      .then((datos) => vigente && setConfig(datos))
      .catch((error) => console.error(error));
    leerRegistros("Gastos", { fotos: true })
      .then((datos) => vigente && setGastos(datos))
      .catch((error) => console.error(error))
      .finally(() => vigente && setCargando(false));
    return () => {
      vigente = false;
    };
  }, [refreshKey]);
  const eliminar = async (gasto) => {
    if (
      await confirmarConHuella(
        `eliminar el gasto de ${gasto.Categoría || "Gasto"}`,
      )
    ) {
      await eliminarGasto(gasto.ID);
      onAviso("Gasto eliminado", () =>
        actualizarGasto(gasto.ID, { _borrado: false }),
      );
      onDataChanged();
    }
  };
  const movimientos = gastos.map((gasto) => {
    const categoria = gasto.Categoría || gasto.Categoria || "Gasto";
    const detalle = gasto.Detalle && gasto.Detalle !== "-" ? gasto.Detalle : "";
    return {
      registro: gasto,
      fecha: gasto.Fecha,
      titulo: detalle || nombreDeCategoria(categoria),
      categoria: nombreDeCategoria(categoria),
      medio: gasto["Medio de Pago"] || gasto.MedioPago || "Transferencia",
      quien: gasto["Pagado por"] || gasto.PagadoPor || "Titular",
      monto: gasto.Monto,
      icono: iconoDeCategoria(categoria),
      fotos: fotosDe(gasto),
    };
  });
  return (
    <div>
      <div className="titulo-pantalla">
        <h2>Gastos</h2>
        <button className="btn" onClick={onVerDescuentos}>
          <ReceiptText size={16} /> Descuentos
        </button>
        <button className="btn" onClick={() => setMostrarFijos(true)}>
          <Repeat size={16} /> Fijos
        </button>
      </div>

      {mostrarFijos && (
        <GastosFijos
          config={config}
          quien={quienSoy("Juan")}
          onClose={() => setMostrarFijos(false)}
          onCambio={onDataChanged}
          onAviso={onAviso}
        />
      )}

      {gastoEditando && (
        <FormularioGasto
          gasto={gastoEditando}
          onClose={() => setGastoEditando(null)}
          onGuardado={(tope) => {
            setGastoEditando(null);
            onAviso(["Cambios guardados", tope].filter(Boolean).join(". "));
            onDataChanged();
          }}
        />
      )}

      {visorFotos && (
        <div className="visor">
          <div className="hoja-encabezado">
            <div>
              <h2>Comprobante</h2>
              {visorFotos.fotos.length > 1 && (
                <p className="nota">
                  Parte {visorFotos.activeIndex + 1} de{" "}
                  {visorFotos.fotos.length}
                </p>
              )}
            </div>
            <button
              className="btn-icono"
              onClick={() => setVisorFotos(null)}
              aria-label="Cerrar"
            >
              <X size={20} />
            </button>
          </div>
          {visorFotos.fotos.length > 1 && (
            <div className="visor-partes">
              {visorFotos.fotos.map((_foto, indice) => (
                <button
                  key={indice}
                  className={`btn ${visorFotos.activeIndex === indice ? "btn-principal" : ""}`}
                  onClick={() =>
                    setVisorFotos((previo) => ({
                      ...previo,
                      activeIndex: indice,
                    }))
                  }
                >
                  Parte {indice + 1}
                </button>
              ))}
            </div>
          )}
          <div className="visor-foto">
            <img
              src={visorFotos.fotos[visorFotos.activeIndex]}
              alt={`Comprobante, parte ${visorFotos.activeIndex + 1}`}
            />
          </div>
        </div>
      )}

      {cargando ? (
        <p className="nota">Cargando gastos...</p>
      ) : gastos.length === 0 ? (
        <Vacio icono={Receipt} titulo="Todavía no cargaste gastos">
          <p>
            Tocá el botón Gasto, abajo a la derecha, para anotar el primero.
          </p>
        </Vacio>
      ) : (
        <ListaMovimientos
          esGasto
          movimientos={movimientos}
          onEditar={(gasto) => {
            onAviso(null);
            setGastoEditando(gasto);
          }}
          onEliminar={eliminar}
          onVerFotos={(fotos) => setVisorFotos({ fotos, activeIndex: 0 })}
        />
      )}
    </div>
  );
};

export default Gastos;
