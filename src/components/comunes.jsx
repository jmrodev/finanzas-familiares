import { Search, X } from "lucide-react";

// Panel que sube desde abajo, para formularios y ajustes.
export const Hoja = ({ titulo, subtitulo, onClose, children }) => (
  <div className="modal-overlay">
    <div className="bottom-sheet" role="dialog" aria-label={titulo}>
      <div className="hoja-encabezado">
        <div>
          <h2>{titulo}</h2>
          {subtitulo && <p className="nota">{subtitulo}</p>}
        </div>
        <button className="btn-icono" onClick={onClose} aria-label="Cerrar">
          <X size={20} />
        </button>
      </div>
      {children}
    </div>
  </div>
);

export const Campo = ({ etiqueta, ayuda, children }) => (
  <label className="campo">
    <span>{etiqueta}</span>
    {children}
    {ayuda && <small>{ayuda}</small>}
  </label>
);

// Elección entre pocas opciones. Cada opción es [valor, texto].
export const Opciones = ({ etiqueta, opciones, valor, onChange }) => (
  <div className="campo" role="group" aria-label={etiqueta}>
    <span>{etiqueta}</span>
    <div className="opciones">
      {opciones.map(([clave, texto]) => (
        <button
          type="button"
          key={clave}
          aria-pressed={valor === clave}
          onClick={() => onChange(clave)}
        >
          {texto}
        </button>
      ))}
    </div>
  </div>
);

export const Vacio = ({ icono: Icono, titulo, children }) => (
  <div className="vacio">
    <Icono size={28} />
    <h3>{titulo}</h3>
    {children}
  </div>
);

export const Buscador = ({ valor, onChange, ayuda }) => (
  <label className="buscador">
    <Search size={18} />
    <input
      type="search"
      placeholder={ayuda}
      aria-label={ayuda}
      value={valor}
      onChange={(e) => onChange(e.target.value)}
    />
  </label>
);
