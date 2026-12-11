import { useEffect, useMemo, useState } from 'react';
import type { Message } from '../types';
import { MessageBubble } from './MessageBubble';
import { PoloGreeting } from './PoloGreeting';
import { TypingIndicator } from './TypingIndicator';
import { t } from '../i18n';
import { esPolo } from '../lib/backendConfig';
import { useSeguirAlFinal } from '../hooks/useSeguirAlFinal';

interface MessagesAreaProps {
  messages: Message[];
  isSending: boolean;
  /** Mientras sube el archivo, la animación ya está en su chip: aquí no se pinta el indicador. */
  isUploading?: boolean;
  /** Con polo, a partir de 3 s de espera la tarjeta de Polo sustituye a los puntos (la decide ChatModal). */
  esperaLarga?: boolean;
  /** Texto de la respuesta que aún llega en streaming: se pinta como burbuja de la IA al final de la lista. */
  replyInProgress?: { text: string } | null;
  onImageClick: (src: string) => void;
  onAskStep?: (prompt: string) => void;
}

/** Con Polo, título y pregunta van en líneas separadas (salto de línea; la burbuja lo pinta con pre-wrap). n8n conserva su frase única. */
function buildGreeting(): Message {
  const contenido = esPolo() ? `${t('greetingTitle')}\n${t('greetingQuestion')}` : t('greeting');
  return { role: 'ai', type: 'text', content: contenido, timestamp: 0 };
}

/** Por cada mensaje, `true` si es de la IA y hay un mensaje del usuario después. Una sola pasada hacia atrás. */
function marcarRespondidos(messages: Message[]): boolean[] {
  const respondidos = new Array<boolean>(messages.length).fill(false);
  let hayUsuarioDespues = false;
  for (let indice = messages.length - 1; indice >= 0; indice -= 1) {
    const mensaje = messages[indice];
    respondidos[indice] = mensaje?.role === 'ai' && hayUsuarioDespues;
    if (mensaje?.role === 'user') hayUsuarioDespues = true;
  }
  return respondidos;
}

interface ListaDeMensajesProps {
  messages: Message[];
  isSending: boolean;
  onImageClick: (src: string) => void;
  onAskStep?: (prompt: string) => void;
}

/** Burbujas de la conversación. Cada respuesta de la IA sabe si ya tiene una pregunta posterior, para desactivar sus filas. */
function ListaDeMensajes({ messages, isSending, onImageClick, onAskStep }: ListaDeMensajesProps) {
  const respondidos = useMemo(() => marcarRespondidos(messages), [messages]);
  return (
    <>
      {messages.map((mensaje, indice) => (
        <MessageBubble
          key={`${mensaje.timestamp}-${indice}`}
          message={mensaje}
          onImageClick={onImageClick}
          onAskStep={onAskStep}
          askDisabled={isSending}
          answered={respondidos[indice] === true}
        />
      ))}
    </>
  );
}

/**
 * `#messages-container` (scrollable) y `#messages-column` (columna de
 * lectura, `max-w-[640px] mx-auto`) son elementos distintos a propósito: así
 * el modal puede ser tan ancho como quiera en pantalla completa mientras el
 * texto de los mensajes se mantiene a un ancho cómodo de lectura. El scroll
 * (`scrollTop`/`scrollHeight`) siempre actúa sobre el contenedor, nunca sobre
 * la columna. Es `relative` para que los textos `sr-only` de los mensajes
 * queden dentro de su scroll y no alarguen el panel.
 */
export function MessagesArea({
  messages,
  isSending,
  isUploading,
  esperaLarga,
  replyInProgress,
  onImageClick,
  onAskStep,
}: MessagesAreaProps) {
  const { scrollerRef, columnaRef, alDesplazar, irAlFinal } = useSeguirAlFinal(esPolo());
  // Estado inicial perezoso: el saludo se construye una vez por montaje, así
  // `MessageBubble` recibe siempre el mismo objeto `message` para el saludo y su
  // `memo` puede saltarse la reconciliación en vez de comparar un objeto
  // "distinto" en cada render.
  const [greetingMessage] = useState(buildGreeting);

  useEffect(() => {
    irAlFinal();
  }, [messages, isSending, isUploading, esperaLarga, replyInProgress, irAlFinal]);

  const polo = esPolo();
  const saludoPolo = polo && messages.length === 0;
  // Con mensajes en polo, la columna ancla los mensajes abajo (polo-anclada-abajo, polo.css); sin ellos, el saludo queda centrado.
  // Con el saludo de Polo solo, la columna ocupa el alto del chat, lo centra en vertical y puede encogerse (min-h-0).
  // Cada clase va completa y separada por espacio: el escáner de Tailwind no genera una clase pegada a `${`.
  const claseColumna = `flex flex-col gap-[12px] w-full max-w-[640px] mx-auto ${polo ? 'p-[14px]' : 'p-[16px]'} ${saludoPolo ? 'h-full min-h-0 justify-center' : ''} ${polo && messages.length > 0 ? 'polo-anclada-abajo' : ''}`;

  return (
    <div id="messages-container" ref={scrollerRef} onScroll={alDesplazar} role="log" aria-live="polite" className="relative overflow-y-auto flex-1">
      <div id="messages-column" ref={columnaRef} className={claseColumna}>
        {saludoPolo ? <PoloGreeting /> : <MessageBubble message={greetingMessage} />}
        <ListaDeMensajes messages={messages} isSending={isSending} onImageClick={onImageClick} onAskStep={onAskStep} />
        {replyInProgress && (
          <div key="reply-in-progress" data-reply-in-progress aria-hidden="true">
            <MessageBubble message={{ role: 'ai', type: 'text', content: replyInProgress.text, timestamp: 0 }} />
          </div>
        )}
        {isSending && !isUploading && !esperaLarga && !replyInProgress && <TypingIndicator />}
      </div>
    </div>
  );
}
