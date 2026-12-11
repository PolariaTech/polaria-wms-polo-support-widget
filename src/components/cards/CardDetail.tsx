import type { CardDetail as CardDetailData, CardStep, CardStepStatus } from '../../types';
import { t } from '../../i18n';

interface CardDetailProps {
  card: CardDetailData;
}

const CLASE_DE_ESTADO: Record<CardStepStatus, string> = {
  done: 'is-done',
  current: 'is-current',
  pending: 'is-pending',
  blocked: 'is-blocked',
};

/** Estado hablado para lectores de pantalla. Los pasos pendientes no lo llevan. */
function estadoHablado(status: CardStepStatus): string | null {
  if (status === 'done') return t('cardStepDone');
  if (status === 'current') return t('cardStepCurrent');
  if (status === 'blocked') return t('cardStepBlocked');
  return null;
}

/** Asignación y estimación en una línea; las partes vacías se omiten. */
function lineaDeDetalle(assignment: string | null, estimate: string | null): string | null {
  const partes = [assignment, estimate].filter((parte): parte is string => parte !== null && parte !== '');
  return partes.length > 0 ? partes.join(' · ') : null;
}

interface PasoDeDetalleProps {
  step: CardStep;
  card: CardDetailData;
}

/** Un paso del recorrido. El actual y el bloqueado muestran asignación y estimación debajo. */
function PasoDeDetalle({ step, card }: PasoDeDetalleProps) {
  const conDetalle = step.status === 'current' || step.status === 'blocked';
  const linea = conDetalle ? lineaDeDetalle(card.assignment, card.estimate) : null;
  const hablado = estadoHablado(step.status);
  return (
    <li className={CLASE_DE_ESTADO[step.status]} aria-current={conDetalle ? 'step' : undefined}>
      <span className="polo-card-step-dot" aria-hidden="true" />
      <span className="polo-card-step-text">
        {hablado && <span className="sr-only">{hablado}</span>}
        <span className="polo-card-step-label">{step.label}</span>
        {linea && <small>{linea}</small>}
      </span>
    </li>
  );
}

/** Tarjeta de detalle de una solicitud: clave, fecha, título completo y recorrido. No tiene botones. */
export function CardDetail({ card }: CardDetailProps) {
  return (
    <div role="group" aria-label={`${card.key} ${card.title}`} className="polo-card-detail">
      <div className="polo-card-detail-head">
        <span className="polo-card-key">{card.key}</span>
        {card.createdLabel !== null && (
          <span className="polo-card-detail-created">{t('cardDetailCreated', { date: card.createdLabel })}</span>
        )}
      </div>
      <p className="polo-card-detail-title">{card.title}</p>
      {card.steps.length > 0 ? (
        <ol className="polo-card-steps">
          {card.steps.map((step, index) => (
            <PasoDeDetalle key={`${index}-${step.label}`} step={step} card={card} />
          ))}
        </ol>
      ) : (
        card.state && <p className="polo-card-detail-state">{card.state.label}</p>
      )}
    </div>
  );
}
