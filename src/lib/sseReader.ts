/**
 * sseReader.ts — Lector de eventos Server-Sent Events sobre un cuerpo de
 * respuesta en streaming (la API de Polo responde así con `Accept: text/event-stream`).
 *
 * Cada evento llega como bloque de líneas `event:` / `data:` terminado en una
 * línea en blanco. Los latidos `: ping` cuentan como bytes para la inactividad.
 */

export const INACTIVITY_ERROR_MESSAGE = 'inactivity';

export interface SseEvent {
  event: string;
  data: unknown;
}

export interface ReadSseOptions {
  /** Milisegundos sin ningún byte antes de cancelar el stream. */
  inactivityMs: number;
  signal?: AbortSignal;
}

const EVENT_NAME_PREFIX = 'event:';
const DATA_PREFIX = 'data:';

function stripLeadingSpace(value: string): string {
  return value.startsWith(' ') ? value.slice(1) : value;
}

/** Convierte un bloque completo en un evento, o `null` si no debe entregarse. */
function parseSseBlock(block: string): SseEvent | null {
  let eventName = 'message';
  const dataLines: string[] = [];
  for (const line of block.split('\n')) {
    if (line.startsWith(':')) continue;
    if (line.startsWith(EVENT_NAME_PREFIX)) {
      eventName = stripLeadingSpace(line.slice(EVENT_NAME_PREFIX.length));
    } else if (line.startsWith(DATA_PREFIX)) {
      dataLines.push(stripLeadingSpace(line.slice(DATA_PREFIX.length)));
    }
  }
  if (dataLines.length === 0) return null;
  try {
    return { event: eventName, data: JSON.parse(dataLines.join('\n')) as unknown };
  } catch {
    console.warn('[Polo] evento SSE ignorado: JSON inválido');
    return null;
  }
}

/** Entrega los bloques completos del buffer y devuelve lo que queda sin terminar. */
function drainBlocks(buffer: string, onEvent: (event: SseEvent) => void): string {
  const partes = buffer.split('\n\n');
  const restante = partes.pop() ?? '';
  for (const bloque of partes) {
    const evento = parseSseBlock(bloque);
    if (evento) onEvent(evento);
  }
  return restante;
}

function abortError(): DOMException {
  return new DOMException('The operation was aborted.', 'AbortError');
}

/**
 * Lee el stream y llama a `onEvent` por cada evento válido. Resuelve al terminar
 * el cuerpo; rechaza por inactividad, por aborto o por error de red.
 */
export async function readSse(
  body: ReadableStream<Uint8Array>,
  onEvent: (event: SseEvent) => void,
  options: ReadSseOptions,
): Promise<void> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let timer: ReturnType<typeof setTimeout> | undefined;
  let interrumpir: (error: Error) => void = () => {};
  const interrupcion = new Promise<never>((_resolve, reject) => {
    interrumpir = reject;
  });
  interrupcion.catch(() => {});
  const alAbortar = (): void => interrumpir(abortError());
  const armarTemporizador = (): void => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      interrumpir(new Error(INACTIVITY_ERROR_MESSAGE));
    }, options.inactivityMs);
  };

  try {
    if (options.signal?.aborted) throw abortError();
    options.signal?.addEventListener('abort', alAbortar, { once: true });
    armarTemporizador();
    for (;;) {
      const resultado = await Promise.race([reader.read(), interrupcion]);
      if (resultado.done) break;
      armarTemporizador();
      buffer += decoder.decode(resultado.value, { stream: true });
      buffer = drainBlocks(buffer.replace(/\r\n/g, '\n'), onEvent);
    }
    return undefined;
  } catch (error) {
    await reader.cancel().catch(() => {});
    throw error;
  } finally {
    clearTimeout(timer);
    options.signal?.removeEventListener('abort', alAbortar);
  }
}
