import { useState } from 'react';
import type { CardManual as CardManualData } from '../../types';
import { t } from '../../i18n';
import { sendFeedback, type FeedbackValue } from '../../lib/sendFeedback';
import { ManualBody } from './ManualBody';
import { IconoTarjeta } from './IconoTarjeta';
import { ICONO_LIBRO, ICONO_MAS, ICONO_PULGAR } from './iconosTarjeta';

interface CardManualProps {
  card: CardManualData;
  /** Texto de la respuesta: es el cuerpo de la burbuja de manual. */
  content: string;
  /** Hay un envío en curso: el botón de registrar no se puede usar. */
  sending: boolean;
  /** Ya hay un mensaje posterior de la persona: la oferta queda desactivada. */
  answered: boolean;
  onPick: (message: string) => void;
}

/** Paso de la tarjeta: sin elegir, pulgar arriba, pulgar abajo (con la oferta) o oferta descartada. */
type PasoManual = 'idle' | FeedbackValue | 'dismissed';

/** Texto de la fuente: «Manual · nombre», con las fuentes unidas por coma; sin fuentes no hay línea. */
function textoFuentes(sources: string[]): string | null {
  return sources.length > 0 ? t('cardManualSource', { names: sources.join(', ') }) : null;
}

/** Texto de la fila de satisfacción según el paso. */
function textoSatisfaccion(paso: PasoManual): string {
  if (paso === 'up') return t('cardManualThanksUp');
  if (paso === 'down' || paso === 'dismissed') return t('cardManualThanks');
  return t('cardManualHelpful');
}

interface PulgarProps {
  abajo: boolean;
  elegido: boolean;
  bloqueado: boolean;
  etiqueta: string;
  onClick: () => void;
}

/** Un pulgar: el elegido lleva la clase `elegido` y, si es de abajo, el color ámbar. */
function Pulgar({ abajo, elegido, bloqueado, etiqueta, onClick }: PulgarProps) {
  const clases = ['polo-card-manual-thumb', abajo ? 'polo-card-manual-thumb-abajo' : '', elegido ? 'elegido' : '']
    .filter((clase) => clase !== '')
    .join(' ');
  return (
    <button type="button" className={clases} aria-label={etiqueta} title={etiqueta} disabled={bloqueado} onClick={onClick}>
      <IconoTarjeta trazos={ICONO_PULGAR} tamano={16} girado={abajo} />
    </button>
  );
}

interface FilaSatisfaccionProps {
  paso: PasoManual;
  onElegir: (valor: FeedbackValue) => void;
}

/** Texto de satisfacción a la izquierda y los dos pulgares a la derecha; quedan bloqueados al elegir uno. */
function FilaSatisfaccion({ paso, onElegir }: FilaSatisfaccionProps) {
  const bloqueados = paso !== 'idle';
  return (
    <div className="polo-card-manual-ask">
      <p role="status" className="polo-card-manual-ask-text">
        {textoSatisfaccion(paso)}
      </p>
      <div className="polo-card-manual-thumbs">
        <Pulgar
          abajo={false}
          elegido={paso === 'up'}
          bloqueado={bloqueados}
          etiqueta={t('cardManualYes')}
          onClick={() => onElegir('up')}
        />
        <Pulgar
          abajo
          elegido={paso === 'down' || paso === 'dismissed'}
          bloqueado={bloqueados}
          etiqueta={t('cardManualNo')}
          onClick={() => onElegir('down')}
        />
      </div>
    </div>
  );
}

interface OfertaProps {
  answered: boolean;
  sending: boolean;
  onRegistrar: () => void;
  onDescartar: () => void;
}

/** Segunda burbuja tras un pulgar abajo: registrar una solicitud o cerrar con las gracias. */
function Oferta({ answered, sending, onRegistrar, onDescartar }: OfertaProps) {
  return (
    <div className="polo-card-manual-offer">
      <p className="polo-card-manual-offer-text">{t('cardManualOffer')}</p>
      <div className="polo-card-sep" aria-hidden="true" />
      <div className="polo-card-actions">
        <button type="button" className="polo-card-confirm-register" disabled={answered || sending} onClick={onRegistrar}>
          <IconoTarjeta trazos={ICONO_MAS} tamano={14} />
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
 * Respuesta de manual: una burbuja con el cuerpo, la fuente y «¿Te sirvió?». El pulgar se envía sin
 * bloquear el chat; un pulgar abajo ofrece registrar una solicitud en otra burbuja. Solo guarda el paso.
 */
export function CardManual({ card, content, sending, answered, onPick }: CardManualProps) {
  const [paso, setPaso] = useState<PasoManual>('idle');
  const fuentes = textoFuentes(card.sources);

  function elegirPulgar(valor: FeedbackValue): void {
    if (paso !== 'idle') return;
    setPaso(valor);
    if (card.target) sendFeedback(card.target, valor).catch(() => undefined);
  }

  return (
    <div className="polo-card-manual-stack">
      <div role="group" aria-label={t('cardManualHelpful')} className="polo-card-manual">
        <ManualBody content={content} />
        {fuentes ? (
          <p className="polo-card-manual-source">
            <IconoTarjeta trazos={ICONO_LIBRO} tamano={14} />
            <span>{fuentes}</span>
          </p>
        ) : null}
        <FilaSatisfaccion paso={paso} onElegir={elegirPulgar} />
      </div>
      {paso === 'down' ? (
        <Oferta
          answered={answered}
          sending={sending}
          onRegistrar={() => onPick(t('cardManualRegisterMessage'))}
          onDescartar={() => setPaso('dismissed')}
        />
      ) : null}
    </div>
  );
}
