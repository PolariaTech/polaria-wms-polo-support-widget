/**
 * AttachMenu.tsx — Botón «+» del campo (backend polo): abre un menú con imagen
 * y video. Cada opción fija el `accept` del input de archivo y abre el
 * selector del sistema.
 *
 * El widget vive en un shadow root: el cierre por clic fuera mira
 * `composedPath()` y no `target`, porque `target` se redirige al host.
 */
import { useEffect, useRef, useState } from 'react';
import type { ChangeEvent, KeyboardEvent, ReactNode } from 'react';
import { t } from '../i18n';
import { avisarFallo } from '../lib/avisarFallo';
import { esPolo } from '../lib/backendConfig';

interface AttachMenuProps {
  disabled: boolean;
  onFile: (file: File) => Promise<void>;
}

interface Opcion {
  etiqueta: 'attachMenuImage' | 'attachMenuVideo';
  accept: string;
  /** Icono de la burbuja con polo (trazos de la maqueta rediseno-polo.html). */
  icono: ReactNode;
}

const OPCIONES: Opcion[] = [
  {
    etiqueta: 'attachMenuImage',
    accept: 'image/jpeg,image/png,image/webp',
    icono: (
      <>
        <rect x="3.5" y="4.5" width="17" height="15" rx="4" />
        <circle cx="9" cy="10" r="1.5" />
        <path d="M4.5 17l4.5-4 3.5 3 3-2.5 4 3.5" />
      </>
    ),
  },
  {
    etiqueta: 'attachMenuVideo',
    accept: 'video/mp4,video/quicktime',
    icono: (
      <>
        <rect x="3" y="6" width="13" height="12" rx="3.5" />
        <path d="M16 10.5l5-3v9l-5-3" />
      </>
    ),
  },
];

/** Clases con polo: el estilo está en polo.css (sección del menú «+»). */
const CLASE_MAS_POLO = 'polo-mas';
const CLASE_MENU_POLO = 'polo-menu';
const CLASE_OPCION_POLO = 'polo-menu-it';

const BOTON_MAS =
  'rounded-[8px] w-[28px] h-[28px] flex items-center justify-center hover:bg-white/5 text-white/40 hover:text-white/70 transition-colors focus:outline-none focus:ring-2 focus:ring-[#00E5CC] focus:ring-offset-2 focus:ring-offset-transparent shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed';

const MENU =
  'absolute bottom-[calc(100%+8px)] left-0 z-10 min-w-[150px] flex flex-col gap-[2px] p-[4px] rounded-[10px] border border-[rgba(0,229,204,0.15)] bg-[#020609] text-[#F8F8F6] shadow-[0px_8px_32px_0px_rgba(0,0,0,0.6)]';

const OPCION =
  'text-left text-[13px] leading-[18px] px-[10px] py-[7px] rounded-[8px] hover:bg-white/5 focus:outline-none focus:bg-white/5 cursor-pointer';

type Cerrar = (devolverFoco: boolean) => void;

function opcionesEnMenu(contenedor: HTMLElement | null): HTMLButtonElement[] {
  return Array.from(contenedor?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]') ?? []);
}

/** Mueve el foco una posición (paso 1 o -1) dando la vuelta en los extremos. */
function moverFoco(lista: HTMLButtonElement[], actual: number, paso: number): void {
  lista[(actual + paso + lista.length) % lista.length]?.focus();
}

/** Teclas dentro del menú abierto: Escape cierra y devuelve el foco; Tab cierra; flechas mueven el foco. */
function teclaEnMenu(evento: KeyboardEvent<HTMLDivElement>, contenedor: HTMLElement | null, cerrar: Cerrar): void {
  if (evento.key === 'Escape') {
    evento.preventDefault();
    evento.stopPropagation();
    cerrar(true);
  } else if (evento.key === 'Tab') {
    cerrar(false);
  } else if (evento.key === 'ArrowDown' || evento.key === 'ArrowUp') {
    const lista = opcionesEnMenu(contenedor);
    evento.preventDefault();
    moverFoco(lista, lista.indexOf(evento.target as HTMLButtonElement), evento.key === 'ArrowDown' ? 1 : -1);
  }
}

/** Estado de apertura del menú: foco en la primera opción al abrir y cierre por clic fuera. */
function useMenuAbierto(disabled: boolean) {
  const [abierto, setAbierto] = useState(false);
  const contenedorRef = useRef<HTMLDivElement | null>(null);
  const botonRef = useRef<HTMLButtonElement | null>(null);

  const cerrar: Cerrar = (devolverFoco) => {
    setAbierto(false);
    if (devolverFoco) botonRef.current?.focus();
  };

  const alternar = () => {
    if (!disabled) setAbierto((valor) => !valor);
  };

  useEffect(() => {
    if (abierto) opcionesEnMenu(contenedorRef.current)[0]?.focus();
  }, [abierto]);

  useEffect(() => {
    if (!abierto) return undefined;
    const alPresionar = (evento: MouseEvent) => {
      const contenedor = contenedorRef.current;
      if (contenedor && !evento.composedPath().includes(contenedor)) setAbierto(false);
    };
    document.addEventListener('mousedown', alPresionar);
    return () => document.removeEventListener('mousedown', alPresionar);
  }, [abierto]);

  return { abierto, cerrar, alternar, contenedorRef, botonRef };
}

function MenuOpciones({ onElegir }: { onElegir: (opcion: Opcion) => void }) {
  const polo = esPolo();
  return (
    <div role="menu" className={polo ? CLASE_MENU_POLO : MENU}>
      {OPCIONES.map((opcion) => (
        <button
          key={opcion.etiqueta}
          type="button"
          role="menuitem"
          onClick={() => onElegir(opcion)}
          className={polo ? CLASE_OPCION_POLO : OPCION}
        >
          {polo && (
            <span className="polo-menu-circulo">
              <svg viewBox="0 0 24 24" className="polo-menu-icono" aria-hidden="true">
                {opcion.icono}
              </svg>
            </span>
          )}
          {t(opcion.etiqueta)}
        </button>
      ))}
    </div>
  );
}

/** Signo «+» del botón con polo (trazos en polo.css). */
function SignoMasPolo() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="polo-mas-signo"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

export function AttachMenu({ disabled, onFile }: AttachMenuProps) {
  const { abierto, cerrar, alternar, contenedorRef, botonRef } = useMenuAbierto(disabled);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const polo = esPolo();

  // El accept y el click van en el mismo turno de evento: el navegador exige un gesto de usuario para abrir el selector.
  const elegir = (opcion: Opcion) => {
    const input = inputRef.current;
    if (!input) return;
    input.accept = opcion.accept;
    input.click();
    cerrar(true);
  };

  const alCambiar = (evento: ChangeEvent<HTMLInputElement>) => {
    const archivo = evento.target.files?.[0];
    if (archivo) onFile(archivo).catch(avisarFallo('[AttachMenu] no se pudo adjuntar el archivo'));
    evento.target.value = '';
  };

  const alTeclear = (evento: KeyboardEvent<HTMLDivElement>) => {
    if (abierto) teclaEnMenu(evento, contenedorRef.current, cerrar);
  };

  return (
    <div ref={contenedorRef} className="relative shrink-0" onKeyDown={alTeclear}>
      <button
        ref={botonRef}
        type="button"
        disabled={disabled}
        onClick={alternar}
        aria-label={t('attachFileAria')}
        aria-haspopup="menu"
        aria-expanded={abierto}
        className={polo ? CLASE_MAS_POLO : BOTON_MAS}
      >
        {polo ? <SignoMasPolo /> : '+'}
      </button>
      {abierto && <MenuOpciones onElegir={elegir} />}
      <input ref={inputRef} type="file" className="hidden" onChange={alCambiar} />
    </div>
  );
}
