import { SparkleIcon } from './SparkleIcon';
import { PoloAvatar } from './PoloAvatar';
import { BotonMostrarHistorial, ControlesEncabezado } from './HeaderControls';
import { t } from '../i18n';
import { esPolo } from '../lib/backendConfig';

interface HeaderProps {
  onMinimize: () => void;
  onClose: () => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  historyOpen: boolean;
  onToggleHistory: () => void;
  /** Solo polo: mientras el dictado escucha, el estado dice «Escuchando». */
  escuchando?: boolean;
}

export function Header({ onMinimize, onClose, isFullscreen, onToggleFullscreen, historyOpen, onToggleHistory, escuchando = false }: HeaderProps) {
  const polo = esPolo();
  const estado = escuchando ? t('dictationListening') : polo ? t('headerStatusPolo') : t('headerStatus');
  return (
    <div
      className={
        polo
          ? 'polo-encabezado w-full shrink-0'
          : 'bg-gradient-to-r from-[rgba(0,229,204,0.08)] to-[rgba(0,85,200,0.06)] w-full border-b border-[rgba(0,229,204,0.1)] shrink-0'
      }
    >
      <div className={polo ? 'polo-encabezado-fila flex flex-row items-center w-full' : 'flex flex-row items-center gap-[12px] pb-[13px] pt-[12px] px-[16px] w-full'}>
        {/* En pantalla completa, el historial vive como sidebar persistente (ver HistorySidebar);
            este botón solo reaparece aquí, pegado a la esquina donde estaba el borde del sidebar,
            cuando ese sidebar está colapsado — mismo lugar de siempre para volver a abrirlo. */}
        {isFullscreen && !historyOpen && <BotonMostrarHistorial polo={polo} onClick={onToggleHistory} />}

        {polo ? (
          <PoloAvatar tamano={38} radio="11px" />
        ) : (
          <div
            className="relative rounded-[12px] w-[36px] h-[36px] shrink-0 flex items-center justify-center p-px border border-[rgba(0,229,204,0.3)]"
            style={{ backgroundImage: 'linear-gradient(135deg, rgba(0,229,204,0.2) 0%, rgba(0,85,200,0.15) 100%)' }}
          >
            <SparkleIcon className="w-[30px] h-[30px] shrink-0" />
            <div className="absolute bg-[#00e5cc] rounded-full w-[10px] h-[10px] border-2 border-[#040e14]" style={{ left: '27px', top: '27px' }} />
          </div>
        )}

        <div className="flex flex-col items-start shrink-0">
          <span
            id="chat-dialog-title"
            className={polo ? 'polo-encabezado-titulo' : 'font-semibold text-[#f8f8f6] text-[13px] leading-[13px] tracking-[-0.2px] whitespace-nowrap'}
          >
            {t('headerTitle')}
          </span>
          <span className={polo ? 'polo-encabezado-estado' : 'font-normal text-[#00e5cc] text-[11px] leading-[11px] pt-[2px] whitespace-nowrap'}>{estado}</span>
        </div>

        {/* En modo modal compacto, el historial reemplaza toda la conversación (ver HistoryOverlay)
            y su botón sigue siendo el toggle, igual que siempre. */}
        <ControlesEncabezado
          polo={polo}
          isFullscreen={isFullscreen}
          onMinimize={onMinimize}
          onClose={onClose}
          onToggleFullscreen={onToggleFullscreen}
          onToggleHistory={onToggleHistory}
        />
      </div>
    </div>
  );
}
