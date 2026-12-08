import type { ReactNode } from 'react';
import { SidebarToggleIcon } from './SidebarToggleIcon';
import { t } from '../i18n';

const CLASE_CTL =
  'flex items-center justify-center rounded-[8px] w-[28px] h-[28px] hover:bg-white/10 transition-colors focus:outline-none focus:ring-2 focus:ring-[#00E5CC] focus:ring-offset-2 focus:ring-offset-transparent cursor-pointer';
const CLASE_CTL_MOSTRAR =
  'flex items-center justify-center rounded-[8px] w-[28px] h-[28px] hover:bg-white/10 transition-colors focus:outline-none focus:ring-2 focus:ring-[#00E5CC] focus:ring-offset-2 focus:ring-offset-transparent shrink-0 cursor-pointer';

interface BotonProps {
  polo: boolean;
  clase: string;
  etiqueta: string;
  titulo?: string;
  onClick: () => void;
  children: ReactNode;
}

/** Botón del encabezado: en n8n conserva su clase de siempre; en Polo usa el vidrio de la maqueta. */
function Boton({ polo, clase, etiqueta, titulo, onClick, children }: BotonProps) {
  return (
    <button onClick={onClick} className={polo ? 'polo-ctl' : clase} title={titulo} aria-label={etiqueta}>
      {children}
    </button>
  );
}

interface BotonMostrarHistorialProps {
  polo: boolean;
  onClick: () => void;
}

/** Reaparece el historial cuando la pantalla completa lo tiene colapsado (lado izquierdo del encabezado). */
export function BotonMostrarHistorial({ polo, onClick }: BotonMostrarHistorialProps) {
  return (
    <Boton polo={polo} clase={CLASE_CTL_MOSTRAR} etiqueta={t('headerShowHistory')} titulo={t('headerShowHistory')} onClick={onClick}>
      <SidebarToggleIcon />
    </Boton>
  );
}

interface ControlesEncabezadoProps {
  polo: boolean;
  isFullscreen: boolean;
  onMinimize: () => void;
  onClose: () => void;
  onToggleFullscreen: () => void;
  onToggleHistory: () => void;
}

/** Grupo de la derecha del encabezado: historial (modal compacto), minimizar, pantalla completa y cerrar. */
export function ControlesEncabezado({
  polo,
  isFullscreen,
  onMinimize,
  onClose,
  onToggleFullscreen,
  onToggleHistory,
}: ControlesEncabezadoProps) {
  return (
    <div className={polo ? 'polo-ctls flex-1 flex justify-end items-center' : 'flex-1 flex justify-end items-center gap-[2px]'}>
      {!isFullscreen && (
        <Boton polo={polo} clase={CLASE_CTL} etiqueta={t('headerHistoryToggle')} titulo={t('headerHistoryToggle')} onClick={onToggleHistory}>
          <svg className="w-[14px] h-[14px]" fill="none" viewBox="0 0 16 16">
            <circle cx="8" cy="8" r="6.3" stroke="#F8F8F6" strokeOpacity="0.45" strokeWidth="1.4" />
            <path d="M8 4.8V8L10.2 9.4" stroke="#F8F8F6" strokeLinecap="round" strokeLinejoin="round" strokeOpacity="0.45" strokeWidth="1.4" />
          </svg>
        </Boton>
      )}

      <Boton polo={polo} clase={CLASE_CTL} etiqueta={t('headerMinimizeAria')} titulo={t('headerMinimize')} onClick={onMinimize}>
        <svg className="w-[14px] h-[14px]" fill="none" viewBox="0 0 16 16">
          <path d="M3 8H13" stroke="#F8F8F6" strokeLinecap="round" strokeOpacity="0.45" strokeWidth="1.5" />
        </svg>
      </Boton>

      <Boton polo={polo} clase={CLASE_CTL} etiqueta={t('headerFullscreen')} titulo={t('headerFullscreen')} onClick={onToggleFullscreen}>
        {isFullscreen ? (
          <svg className="w-[14px] h-[14px]" fill="none" viewBox="0 0 16 16">
            <path
              d="M6 2v3.5A.5.5 0 015.5 6H2M10 2v3.5a.5.5 0 00.5.5H14M14 10h-3.5a.5.5 0 00-.5.5V14M6 14v-3.5A.5.5 0 005.5 10H2"
              stroke="#F8F8F6" strokeLinecap="round" strokeLinejoin="round" strokeOpacity="0.45" strokeWidth="1.4"
            />
          </svg>
        ) : (
          <svg className="w-[14px] h-[14px]" fill="none" viewBox="0 0 16 16">
            <path
              d="M2 6V3.5A1.5 1.5 0 013.5 2H6M10 2h2.5A1.5 1.5 0 0114 3.5V6M14 10v2.5A1.5 1.5 0 0112.5 14H10M6 14H3.5A1.5 1.5 0 012 12.5V10"
              stroke="#F8F8F6" strokeLinecap="round" strokeLinejoin="round" strokeOpacity="0.45" strokeWidth="1.4"
            />
          </svg>
        )}
      </Boton>

      <Boton polo={polo} clase={CLASE_CTL} etiqueta={t('headerClose')} onClick={onClose}>
        <svg className="w-[16px] h-[16px]" fill="none" viewBox="0 0 16 16">
          <path d="M4 4L12 12M12 4L4 12" stroke="#F8F8F6" strokeLinecap="round" strokeOpacity="0.45" strokeWidth="1.5" />
        </svg>
      </Boton>
    </div>
  );
}
