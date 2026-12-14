import { memo } from 'react';
import type { ReactNode } from 'react';
import type { Message } from '../types';
import { formatMessageTime } from '../lib/format';
import { parseInline } from '../lib/parseRichContent';
import { AiIcon } from './AiIcon';
import { PoloAvatar } from './PoloAvatar';
import { PoloNotice } from './PoloNotice';
import { MediaContent } from './MediaContent';
import { analyzeRichContent } from './rich/analyzeRichContent';
import { RichBlocks } from './rich/RichMessageContent';
import { InlineText } from './rich/InlineText';
import { t } from '../i18n';
import { esPolo } from '../lib/backendConfig';
import { useCard } from '../hooks/useCard';
import { CardList } from './cards/CardList';
import { CardDetail } from './cards/CardDetail';
import { CardConfirm } from './cards/CardConfirm';
import { CardRegistered } from './cards/CardRegistered';
import { CardManual } from './cards/CardManual';
import type { Card, CardManual as CardManualData } from '../types';

/** Burbujas de texto: en n8n el estilo de siempre; en Polo, la variante Velo (ver polo.css). */
const CLASE_PERSONA_N8N =
  'bg-[rgba(0,229,204,0.08)] border border-[rgba(0,229,204,0.18)] rounded-bl-[14px] rounded-br-[4px] rounded-tl-[14px] rounded-tr-[14px] px-[13px] py-[9px]';
const CLASE_PERSONA_POLO = 'polo-burbuja-persona px-[13px] py-[10px]';
const CLASE_IA_N8N =
  'bg-[rgba(248,248,246,0.05)] border border-[rgba(248,248,246,0.07)] rounded-bl-[4px] rounded-br-[14px] rounded-tl-[14px] rounded-tr-[14px] px-[13px] py-[9px] w-full min-w-0';
const CLASE_IA_POLO = 'polo-burbuja px-[13px] py-[10px] w-full min-w-0';

type ResultadoRico = ReturnType<typeof analyzeRichContent>;

interface MessageBubbleProps {
  message: Message;
  onImageClick?: (src: string) => void;
  /** Pregunta de seguimiento desde un paso interactivo. */
  onAskStep?: (prompt: string) => void;
  askDisabled?: boolean;
  /** Hay una pregunta de seguimiento posterior: las filas de la tarjeta no se pueden elegir. */
  answered?: boolean;
}

/** Respuesta con fallo: con polo, un aviso de Polo dentro de la lista (sin alerta); con n8n, la burbuja roja de siempre. */
function ErrorRespuesta({ contenido, polo }: { contenido: string; polo: boolean }) {
  const texto = (
    <p className="chat-msg-text leading-[19px] text-[rgba(248,248,246,0.85)] whitespace-pre-wrap break-words">
      <span className="sr-only">{t('errorReplyLabel')}: </span>
      {contenido}
    </p>
  );
  if (polo) {
    return (
      <PoloNotice anunciar={false} className="polo-aviso-lista">
        {texto}
      </PoloNotice>
    );
  }
  return (
    <div className="bg-[rgba(239,68,68,0.08)] border border-[rgba(239,68,68,0.25)] rounded-bl-[4px] rounded-br-[14px] rounded-tl-[14px] rounded-tr-[14px] px-[13px] py-[9px] flex items-start gap-[6px]">
      <svg className="w-[14px] h-[14px] mt-[2px] shrink-0" fill="none" viewBox="0 0 16 16" aria-hidden="true">
        <path d="M8 5.5V8.5M8 11H8.01M7.09 2.15L1.4 12a1.2 1.2 0 001.04 1.8h11.12A1.2 1.2 0 0014.6 12L8.91 2.15a1.05 1.05 0 00-1.82 0z" stroke="#ef4444" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.3" />
      </svg>
      {texto}
    </div>
  );
}

interface MensajeUsuarioProps {
  message: Message;
  polo: boolean;
  time: ReactNode;
  onImageClick?: (src: string) => void;
}

/** Burbuja del usuario: texto con formato en línea, o media dentro de un contenedor. */
function MensajeUsuario({ message, polo, time, onImageClick }: MensajeUsuarioProps) {
  const anchoPersona = polo ? 'max-w-[84%]' : 'max-w-[80%]';
  return (
    <div className="flex justify-end w-full">
      <div className={`flex flex-col items-end ${anchoPersona}`}>
        {message.type === 'text' ? (
          <div className={polo ? CLASE_PERSONA_POLO : CLASE_PERSONA_N8N}>
            <p className="chat-msg-text leading-[19px] text-[rgba(248,248,246,0.92)] whitespace-pre-wrap break-words">
              <InlineText nodes={parseInline(message.content)} />
            </p>
          </div>
        ) : (
          <div className="bg-[rgba(0,229,204,0.08)] border border-[rgba(0,229,204,0.18)] rounded-bl-[14px] rounded-br-[4px] rounded-tl-[14px] rounded-tr-[14px] p-[8px]">
            <MediaContent
              tipo={message.type}
              content={message.content}
              caption={message.caption}
              onImageClick={onImageClick}
            />
          </div>
        )}
        {time}
      </div>
    </div>
  );
}

interface TarjetaDeMensajeProps {
  card: Exclude<Card, CardManualData>;
  answered: boolean;
  askDisabled?: boolean;
  onAskStep?: (prompt: string) => void;
}

/** La tarjeta de la respuesta: la lista de solicitudes o el detalle de una solicitud. */
function TarjetaDeMensaje({ card, answered, askDisabled, onAskStep }: TarjetaDeMensajeProps) {
  if (card.type === 'detail') return <CardDetail card={card} />;
  if (card.type === 'confirm') {
    return (
      <CardConfirm
        card={card}
        answered={answered}
        sending={askDisabled === true}
        onPick={(message) => onAskStep?.(message)}
      />
    );
  }
  if (card.type === 'registered') return <CardRegistered card={card} />;
  return <CardList card={card} answered={answered} sending={askDisabled === true} onPick={(key) => onAskStep?.(key)} />;
}

interface ContenidoIaProps {
  message: Message;
  rich: ResultadoRico | null;
  polo: boolean;
  onAskStep?: (prompt: string) => void;
  askDisabled?: boolean;
}

/** Cuerpo de la respuesta de la IA: fallo, bloques estructurados sin burbuja externa o texto plano en burbuja. */
function ContenidoIa({ message, rich, polo, onAskStep, askDisabled }: ContenidoIaProps) {
  if (message.isError) return <ErrorRespuesta contenido={message.content} polo={polo} />;
  if (rich) {
    // Tabla = un solo contenedor Polaria (sin burbuja externa encima).
    const unboxed = rich.blocks.some((bloque) => bloque.type === 'table' || bloque.type === 'steps');
    if (unboxed) {
      return (
        <div className="flex w-full min-w-0 flex-col gap-[8px]">
          <RichBlocks blocks={rich.blocks} structured={rich.structured} onAskStep={onAskStep} askDisabled={askDisabled} />
        </div>
      );
    }
    return (
      <div className={polo ? CLASE_IA_POLO : CLASE_IA_N8N}>
        <RichBlocks blocks={rich.blocks} structured={rich.structured} onAskStep={onAskStep} askDisabled={askDisabled} />
      </div>
    );
  }
  return (
    <div className={polo ? CLASE_IA_POLO : CLASE_IA_N8N}>
      <p className="chat-msg-text leading-[19px] text-[rgba(248,248,246,0.85)] whitespace-pre-wrap break-words">
        {message.content}
      </p>
    </div>
  );
}

/** `memo`: en conversaciones largas, agregar un mensaje nuevo no debe volver a reconciliar cada burbuja anterior — solo re-renderiza si su propio `message`/`onImageClick` cambia. */
export const MessageBubble = memo(function MessageBubble({
  message,
  onImageClick,
  onAskStep,
  askDisabled,
  answered = false,
}: MessageBubbleProps) {
  const card = useCard(message.timestamp);
  const timeStr = formatMessageTime(message.timestamp);
  const isUser = message.role === 'user';
  const polo = esPolo();
  // Ancho máximo de la fila de Polo (92 %) y de la persona (84 %); el contenido estructurado sigue con el suyo.
  const anchoIa = polo ? 'max-w-[92%]' : 'max-w-[80%]';

  const time = timeStr ? (
    <span className={`chat-msg-time text-[rgba(248,248,246,0.55)] mt-[3px] ${isUser ? 'pr-[2px]' : 'pl-[2px]'}`}>{timeStr}</span>
  ) : null;

  if (isUser) {
    return <MensajeUsuario message={message} polo={polo} time={time} onImageClick={onImageClick} />;
  }

  const rich =
    !message.isError && message.type === 'text' ? analyzeRichContent(message.content) : null;
  const tarjeta = message.isError ? undefined : card;

  return (
    <div className={polo && timeStr ? 'flex gap-[8px] items-end w-full polo-fila-con-hora' : 'flex gap-[8px] items-end w-full'}>
      {polo ? (
        <span className="polo-avatar-mensaje shrink-0">
          <PoloAvatar tamano={28} />
        </span>
      ) : (
        <AiIcon />
      )}
      <div
        className={`flex flex-col items-start ${
          rich?.structured ? 'max-w-[95%] min-w-0 flex-1' : anchoIa
        }`}
      >
        {tarjeta?.type === 'manual' ? (
          <CardManual
            card={tarjeta}
            content={message.content}
            answered={answered}
            sending={askDisabled === true}
            onPick={(texto) => onAskStep?.(texto)}
          />
        ) : tarjeta ? (
          <TarjetaDeMensaje card={tarjeta} answered={answered} askDisabled={askDisabled} onAskStep={onAskStep} />
        ) : (
          <ContenidoIa message={message} rich={rich} polo={polo} onAskStep={onAskStep} askDisabled={askDisabled} />
        )}
        {time}
      </div>
    </div>
  );
});
