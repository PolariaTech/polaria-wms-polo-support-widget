import { useEffect, useId, useRef, useState, type KeyboardEvent as TeclaReact, type RefObject } from 'react';
import type { CardState } from '../../types';
import { t } from '../../i18n';

export interface CardFilterProps {
  options: CardState[];
  counts: Map<number, number>;
  total: number;
  /** null = «Todas». */
  selectedRank: number | null;
  onSelect: (rank: number | null) => void;
}

interface OpcionFiltro {
  rank: number | null;
  label: string;
  count: number;
  /** Un estado sin solicitudes no se puede elegir; «Todas» siempre se puede. */
  disabled: boolean;
}

/** «Todas» primero (con el total) y luego un estado por opción, con su cuenta. */
function construirOpciones(options: CardState[], counts: Map<number, number>, total: number): OpcionFiltro[] {
  const estados = options.map((estado) => {
    const count = counts.get(estado.rank) ?? 0;
    return { rank: estado.rank, label: estado.label, count, disabled: count === 0 };
  });
  return [{ rank: null, label: t('cardFilterAll'), count: total, disabled: false }, ...estados];
}

/** Opción vecina en el sentido indicado, saltando las deshabilitadas y dando la vuelta al llegar al final. */
function opcionVecina(elementos: HTMLElement[], actual: HTMLElement, paso: 1 | -1): HTMLElement | undefined {
  const inicio = elementos.indexOf(actual);
  if (inicio < 0) return undefined;
  for (let salto = 1; salto < elementos.length; salto += 1) {
    const indice = (((inicio + paso * salto) % elementos.length) + elementos.length) % elementos.length;
    const candidato = elementos[indice];
    if (candidato && candidato.getAttribute('aria-disabled') !== 'true') return candidato;
  }
  return undefined;
}

/** Al abrir, el foco va a la opción activa; si no hay ninguna habilitada, a la primera habilitada. */
function enfocarOpcionInicial(menu: HTMLElement | null): void {
  const activa = menu?.querySelector<HTMLElement>('[aria-checked="true"]');
  const primera = menu?.querySelector<HTMLElement>('[role="menuitemradio"]:not([aria-disabled="true"])');
  (activa ?? primera)?.focus();
}

/** Teclas del menú: Escape cierra y devuelve el foco, Tab cierra y las flechas recorren en círculo. */
function teclearMenu(
  evento: TeclaReact<HTMLDivElement>,
  menu: HTMLElement | null,
  cerrar: () => void,
  cerrarYDevolverFoco: () => void,
): void {
  if (evento.key === 'Escape') {
    evento.preventDefault();
    cerrarYDevolverFoco();
  } else if (evento.key === 'Tab') {
    cerrar();
  } else if (evento.key === 'ArrowDown' || evento.key === 'ArrowUp') {
    evento.preventDefault();
    const elementos = Array.from(menu?.querySelectorAll<HTMLElement>('[role="menuitemradio"]') ?? []);
    const paso = evento.key === 'ArrowDown' ? 1 : -1;
    opcionVecina(elementos, evento.target as HTMLElement, paso)?.focus();
  }
}

/** Cierra el menú con un clic fuera del selector. Usa `composedPath` porque el widget vive en un shadow root. */
function useCerrarAlPulsarFuera(abierto: boolean, contenedorRef: RefObject<HTMLDivElement | null>, cerrar: () => void): void {
  useEffect(() => {
    if (!abierto) return;
    const alPulsar = (evento: MouseEvent) => {
      const contenedor = contenedorRef.current;
      if (contenedor && !evento.composedPath().includes(contenedor)) cerrar();
    };
    document.addEventListener('click', alPulsar);
    return () => document.removeEventListener('click', alPulsar);
  }, [abierto, contenedorRef, cerrar]);
}

interface EtiquetaOpcionProps {
  rank: number | null;
  label: string;
}

function EtiquetaOpcion({ rank, label }: EtiquetaOpcionProps) {
  if (rank === null) return <span>{label}</span>;
  return (
    <span className="polo-card-state" data-rank={rank}>
      {label}
    </span>
  );
}

interface CardFilterBotonProps {
  referencia: RefObject<HTMLButtonElement | null>;
  idMenu: string;
  abierto: boolean;
  etiqueta: string;
  onAlternar: () => void;
  onAbrir: () => void;
}

/** Botón del selector: «Mostrar: estado activo». La flecha abajo lo abre. */
function CardFilterBoton({ referencia, idMenu, abierto, etiqueta, onAlternar, onAbrir }: CardFilterBotonProps) {
  return (
    <button
      ref={referencia}
      type="button"
      className="polo-card-filter-button"
      aria-haspopup="menu"
      aria-expanded={abierto}
      aria-controls={idMenu}
      onClick={onAlternar}
      onKeyDown={(evento) => {
        if (evento.key === 'ArrowDown') {
          evento.preventDefault();
          onAbrir();
        }
      }}
    >
      <span>
        {`${t('cardFilterLabel')}: `}
        <b className="polo-card-filter-value">{etiqueta}</b>
      </span>
      <svg className="polo-card-filter-chevron" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M9 6l6 6-6 6" />
      </svg>
    </button>
  );
}

interface CardFilterMenuProps {
  opciones: OpcionFiltro[];
  selectedRank: number | null;
  idMenu: string;
  menuRef: RefObject<HTMLDivElement | null>;
  onElegir: (opcion: OpcionFiltro) => void;
  onTeclear: (evento: TeclaReact<HTMLDivElement>) => void;
}

function CardFilterMenu({ opciones, selectedRank, idMenu, menuRef, onElegir, onTeclear }: CardFilterMenuProps) {
  return (
    <div ref={menuRef} id={idMenu} role="menu" className="polo-card-menu" onKeyDown={onTeclear}>
      {opciones.map((opcion) => {
        const activa = opcion.rank === selectedRank;
        return (
          <button
            key={opcion.rank ?? 'todas'}
            type="button"
            role="menuitemradio"
            tabIndex={-1}
            aria-checked={activa}
            aria-disabled={opcion.disabled || undefined}
            className={activa ? 'polo-card-option polo-card-option-activa' : 'polo-card-option'}
            onClick={() => onElegir(opcion)}
            onKeyDown={(evento) => {
              if (evento.key === 'Enter' || evento.key === ' ') {
                evento.preventDefault();
                onElegir(opcion);
              }
            }}
          >
            <EtiquetaOpcion rank={opcion.rank} label={opcion.label} />
            <span className="polo-card-count">{opcion.count}</span>
          </button>
        );
      })}
    </div>
  );
}

/** Selector de estado de una tarjeta de listado. Solo filtra en el cliente: no envía nada a la API. */
export function CardFilter({ options, counts, total, selectedRank, onSelect }: CardFilterProps) {
  const [abierto, setAbierto] = useState(false);
  const contenedorRef = useRef<HTMLDivElement>(null);
  const botonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const idMenu = useId();
  const opciones = construirOpciones(options, counts, total);
  const etiquetaActiva = opciones.find((opcion) => opcion.rank === selectedRank)?.label ?? t('cardFilterAll');
  const cerrar = () => setAbierto(false);
  const cerrarYDevolverFoco = () => {
    setAbierto(false);
    botonRef.current?.focus();
  };

  useCerrarAlPulsarFuera(abierto, contenedorRef, cerrar);
  useEffect(() => {
    if (abierto) enfocarOpcionInicial(menuRef.current);
  }, [abierto]);

  const elegir = (opcion: OpcionFiltro) => {
    if (opcion.disabled) return;
    if (opcion.rank !== selectedRank) onSelect(opcion.rank);
    cerrarYDevolverFoco();
  };

  return (
    <div ref={contenedorRef} className="polo-card-filter">
      <CardFilterBoton
        referencia={botonRef}
        idMenu={idMenu}
        abierto={abierto}
        etiqueta={etiquetaActiva}
        onAlternar={() => setAbierto((previo) => !previo)}
        onAbrir={() => setAbierto(true)}
      />
      {abierto && (
        <CardFilterMenu
          opciones={opciones}
          selectedRank={selectedRank}
          idMenu={idMenu}
          menuRef={menuRef}
          onElegir={elegir}
          onTeclear={(evento) => teclearMenu(evento, menuRef.current, cerrar, cerrarYDevolverFoco)}
        />
      )}
    </div>
  );
}
