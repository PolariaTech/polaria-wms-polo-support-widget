import { useState } from 'react';
import type { CardManual as CardManualData } from '../../types';
import { t } from '../../i18n';
import { sendFeedback, type FeedbackValue } from '../../lib/sendFeedback';

interface CardManualProps {
  card: CardManualData;
  /** Hay un envío en curso: el botón de registrar no se puede usar. */
  sending: boolean;
  /** Ya hay un mensaje posterior de la persona: la oferta queda desactivada. */
  answered: boolean;
  onPick: (message: string) => void;
}

/** Paso de la tarjeta: sin elegir, pulgar arriba, pulgar abajo (con la oferta) o oferta descartada. */
type PasoManual = 'idle' | FeedbackValue | 'dismissed';

/** Pulgar con SVG inline; el de abajo es el mismo trazo girado 180 grados. */
function IconoPulgar({ abajo }: { abajo: boolean }) {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M7 10v11H4a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1h3zm0 0 4-7a2 2 0 0 1 2 2v4h5.5a2 2 0 0 1 2 2.3l-1.3 7.2A2 2 0 0 1 17.2 21H7"
        transform={abajo ? 'rotate(180 12 12)' : undefined}
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Texto de la fuente: una sola fuente o varias unidas por coma; sin fuentes no hay línea. */
function textoFuentes(sources: string[]): string | null {
  if (sources.length === 0) return null;
  const clave = sources.length === 1 ? 'cardManualSource' : 'cardManualSources';
  return t(clave, { names: sources.join(', ') });
}

interface PulgaresProps {
  bloqueados: boolean;
  onElegir: (valor: FeedbackValue) => void;
}

/** Los dos pulgares; quedan deshabilitados en cuanto se elige uno. */
function Pulgares({ bloqueados, onElegir }: PulgaresProps) {
  return (
    <div className="polo-card-manual-thumbs">
      <button
        type="button"
        className="polo-card-manual-thumb"
        aria-label={t('cardManualYes')}
        title={t('cardManualYes')}
        disabled={bloqueados}
        onClick={() => onElegir('up')}
      >
        <IconoPulgar abajo={false} />
      </button>
      <button
        type="button"
        className="polo-card-manual-thumb"
        aria-label={t('cardManualNo')}
        title={t('cardManualNo')}
        disabled={bloqueados}
        onClick={() => onElegir('down')}
      >
        <IconoPulgar abajo />
      </button>
    </div>
  );
}

interface OfertaProps {
  answered: boolean;
  sending: boolean;
  onRegistrar: () => void;
  onDescartar: () => void;
}

/** Oferta tras un pulgar abajo: registrar una solicitud o cerrar con las gracias. */
function Oferta({ answered, sending, onRegistrar, onDescartar }: OfertaProps) {
  return (
    <div className="polo-card-manual-offer">
      <p>{t('cardManualOffer')}</p>
      <div className="polo-card-manual-actions">
        <button type="button" className="polo-card-confirm-register" disabled={answered || sending} onClick={onRegistrar}>
          {t('cardManualRegister')}
        </button>
        <button type="button" className="polo-card-confirm-correct" disabled={answered} onClick={onDescartar}>
          {t('cardManualDismiss')}
        </button>
      </div>
    </div>
  );
}

/**
 * Pie de una respuesta de manual: la fuente y «¿Te sirvió?». El pulgar se envía sin bloquear
 * el chat; un pulgar abajo ofrece registrar una solicitud. Solo guarda el paso elegido.
 */
export function CardManual({ card, sending, answered, onPick }: CardManualProps) {
  const [paso, setPaso] = useState<PasoManual>('idle');
  const fuentes = textoFuentes(card.sources);

  function elegirPulgar(valor: FeedbackValue): void {
    if (paso !== 'idle') return;
    setPaso(valor);
    if (card.target) sendFeedback(card.target, valor).catch(() => undefined);
  }

  return (
    <div role="group" aria-label={t('cardManualHelpful')} className="polo-card-manual">
      {fuentes ? <p className="polo-card-manual-source">{fuentes}</p> : null}
      <div className="polo-card-manual-ask">
        <p>{t('cardManualHelpful')}</p>
        <Pulgares bloqueados={paso !== 'idle'} onElegir={elegirPulgar} />
      </div>
      {paso === 'down' ? (
        <Oferta
          answered={answered}
          sending={sending}
          onRegistrar={() => onPick(t('cardManualRegisterMessage'))}
          onDescartar={() => setPaso('dismissed')}
        />
      ) : null}
      {paso === 'up' || paso === 'dismissed' ? (
        <p role="status" className="polo-card-manual-status">
          {t('cardManualThanks')}
        </p>
      ) : null}
    </div>
  );
}
