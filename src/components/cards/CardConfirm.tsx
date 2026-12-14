import type { CardConfirm as CardConfirmData } from '../../types';
import { t } from '../../i18n';
import { IconoTarjeta } from './IconoTarjeta';
import { ICONO_CHECK, ICONO_EDITAR } from './iconosTarjeta';

interface CardConfirmProps {
  card: CardConfirmData;
  /** La respuesta ya tiene una pregunta de seguimiento posterior: los botones no se pueden usar. */
  answered: boolean;
  /** Hay un envío en curso: los botones no se pueden usar. */
  sending: boolean;
  onPick: (message: string) => void;
}

/** Tarjeta de confirmación: el resumen de lo entendido y los botones Registrar y Corregir. No guarda estado propio. */
export function CardConfirm({ card, answered, sending, onPick }: CardConfirmProps) {
  const bloqueada = answered || sending;
  const titulo = t('cardConfirmTitle');
  return (
    <div role="group" aria-label={titulo} className="polo-card-confirm">
      <p className="polo-card-confirm-label">{titulo}</p>
      {card.title ? <p className="polo-card-confirm-title">{card.title}</p> : null}
      <p className="polo-card-confirm-summary">{card.summary}</p>
      <div className="polo-card-sep" aria-hidden="true" />
      <div className="polo-card-actions">
        <button
          type="button"
          className="polo-card-confirm-register"
          disabled={bloqueada}
          onClick={() => onPick(t('cardConfirmRegisterMessage'))}
        >
          <IconoTarjeta trazos={ICONO_CHECK} tamano={14} />
          {t('cardConfirmRegister')}
        </button>
        <button
          type="button"
          className="polo-card-confirm-correct"
          disabled={bloqueada}
          onClick={() => onPick(t('cardConfirmCorrectMessage'))}
        >
          <IconoTarjeta trazos={ICONO_EDITAR} tamano={14} />
          {t('cardConfirmCorrect')}
        </button>
      </div>
    </div>
  );
}
