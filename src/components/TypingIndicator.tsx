import { AiIcon } from './AiIcon';
import { PoloAvatar } from './PoloAvatar';
import { t } from '../i18n';
import { esPolo } from '../lib/backendConfig';

const CLASE_BURBUJA_N8N =
  'bg-[rgba(248,248,246,0.05)] border border-[rgba(248,248,246,0.07)] rounded-bl-[4px] rounded-br-[14px] rounded-tl-[14px] rounded-tr-[14px] px-[13px] py-[11px] flex gap-[4px] items-center';
/** En polo, la burbuja de espera usa el estilo Velo, igual que la burbuja de Polo (ver polo.css). */
const CLASE_BURBUJA_POLO =
  'polo-burbuja rounded-bl-[4px] rounded-br-[14px] rounded-tl-[14px] rounded-tr-[14px] px-[13px] py-[11px] flex gap-[4px] items-center';

/** Puntos de espera. Con polo, a partir de 3 s los sustituye la tarjeta de Polo que coloca ChatModal. */
export function TypingIndicator() {
  return (
    <div className="flex gap-[8px] items-end w-full">
      {esPolo() ? <PoloAvatar tamano={28} /> : <AiIcon />}
      <div className={esPolo() ? CLASE_BURBUJA_POLO : CLASE_BURBUJA_N8N}>
        <span className="sr-only">{t('typingSrText')}</span>
        <span className="w-[5px] h-[5px] rounded-full bg-[rgba(0,229,204,0.6)] animate-bounce" style={{ animationDelay: '0ms' }} />
        <span className="w-[5px] h-[5px] rounded-full bg-[rgba(0,229,204,0.6)] animate-bounce" style={{ animationDelay: '150ms' }} />
        <span className="w-[5px] h-[5px] rounded-full bg-[rgba(0,229,204,0.6)] animate-bounce" style={{ animationDelay: '300ms' }} />
      </div>
    </div>
  );
}
