import { useCallback, useEffect, useRef, useState } from 'react';

export interface ReplyInProgress {
  convId: string;
  text: string;
}

export interface ReplyHandlers {
  /** Recibe el texto YA acumulado (lo envía `sendWithStreaming`). */
  onDelta: (accumulatedText: string) => void;
  onWorking: () => void;
}

/** Caracteres mínimos que se revelan por fotograma: así el texto avanza a ritmo de lectura. */
const MIN_CHARS_PER_FRAME = 6;
/** Fotogramas en los que se intenta alcanzar el texto recibido: si llega mucho de golpe, se acelera. */
const CATCH_UP_FRAMES = 30;

interface RevealTarget {
  convId: string;
  text: string;
}

/** Avanza `desde` hasta el final de la palabra en curso, incluido el espacio que la cierra. */
function avanzarHastaFinDePalabra(text: string, desde: number): number {
  let posicion = desde;
  while (posicion < text.length && !/\s/.test(text.charAt(posicion))) posicion += 1;
  return posicion < text.length ? posicion + 1 : posicion;
}

/**
 * Estado de la respuesta que llega en streaming. El texto recibido se revela por
 * fotogramas, a ritmo de lectura, sin retrasar la llegada de los fragmentos.
 * `clear` invalida los handlers ya entregados; `drain` espera a que todo lo
 * recibido esté mostrado.
 */
export function useReplyInProgress(): {
  replyInProgress: ReplyInProgress | null;
  isWorking: boolean;
  handlers: (convId: string) => ReplyHandlers;
  clear: () => void;
  drain: () => Promise<void>;
} {
  const [replyInProgress, setReplyInProgress] = useState<ReplyInProgress | null>(null);
  const [isWorking, setIsWorking] = useState(false);
  const generationRef = useRef(0);
  const frameRef = useRef<number | null>(null);
  const targetRef = useRef<RevealTarget | null>(null);
  const shownLengthRef = useRef(0);
  const drainResolversRef = useRef<Array<() => void>>([]);

  const cancelFrame = useCallback((): void => {
    if (frameRef.current === null) return;
    cancelAnimationFrame(frameRef.current);
    frameRef.current = null;
  }, []);

  const resolveDrains = useCallback((): void => {
    const resolvers = drainResolversRef.current;
    drainResolversRef.current = [];
    resolvers.forEach((resolver) => resolver());
  }, []);

  const revealStep = useCallback(function revealNext(): void {
    frameRef.current = null;
    const target = targetRef.current;
    if (target === null || target.text.length <= shownLengthRef.current) {
      resolveDrains();
      return;
    }
    const backlog = target.text.length - shownLengthRef.current;
    const step = Math.max(MIN_CHARS_PER_FRAME, Math.ceil(backlog / CATCH_UP_FRAMES));
    const nextLength = avanzarHastaFinDePalabra(target.text, Math.min(target.text.length, shownLengthRef.current + step));
    shownLengthRef.current = nextLength;
    setReplyInProgress({ convId: target.convId, text: target.text.slice(0, nextLength) });
    if (nextLength < target.text.length) {
      frameRef.current = requestAnimationFrame(revealNext);
    } else {
      resolveDrains();
    }
  }, [resolveDrains]);

  const scheduleFrame = useCallback((): void => {
    if (frameRef.current !== null) return;
    frameRef.current = requestAnimationFrame(revealStep);
  }, [revealStep]);

  const handlers = useCallback(
    (convId: string): ReplyHandlers => {
      const generation = generationRef.current;
      const isCurrent = (): boolean => generation === generationRef.current;
      return {
        onDelta: (accumulatedText: string): void => {
          if (!isCurrent()) return;
          setIsWorking(false);
          if (accumulatedText.length < shownLengthRef.current) shownLengthRef.current = 0;
          targetRef.current = { convId, text: accumulatedText };
          scheduleFrame();
        },
        onWorking: (): void => {
          if (isCurrent()) setIsWorking(true);
        },
      };
    },
    [scheduleFrame],
  );

  const drain = useCallback((): Promise<void> => {
    const target = targetRef.current;
    const todoMostrado = target === null || (shownLengthRef.current >= target.text.length && frameRef.current === null);
    if (todoMostrado) return Promise.resolve();
    return new Promise<void>((resolver) => {
      drainResolversRef.current.push(resolver);
    });
  }, []);

  const clear = useCallback((): void => {
    generationRef.current += 1;
    cancelFrame();
    targetRef.current = null;
    shownLengthRef.current = 0;
    setReplyInProgress(null);
    setIsWorking(false);
    resolveDrains();
  }, [cancelFrame, resolveDrains]);

  useEffect(
    () => () => {
      cancelFrame();
      resolveDrains();
    },
    [cancelFrame, resolveDrains],
  );

  return { replyInProgress, isWorking, handlers, clear, drain };
}
