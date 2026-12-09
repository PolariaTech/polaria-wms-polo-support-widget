import { afterEach, describe, expect, it, vi } from 'vitest';
import { INACTIVITY_ERROR_MESSAGE, readSse, type SseEvent } from './sseReader';

const encoder = new TextEncoder();

function streamFrom(chunks: Array<string | Uint8Array>): ReadableStream<Uint8Array> {
  return new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) {
        controller.enqueue(typeof chunk === 'string' ? encoder.encode(chunk) : chunk);
      }
      controller.close();
    },
  });
}

function controllableStream() {
  let controller!: ReadableStreamDefaultController<Uint8Array>;
  const stream = new ReadableStream<Uint8Array>({
    start(created) {
      controller = created;
    },
  });
  return {
    stream,
    push(chunk: string) {
      controller.enqueue(encoder.encode(chunk));
    },
    close() {
      controller.close();
    },
  };
}

function recordEvents(): { received: SseEvent[]; onEvent: (event: SseEvent) => void } {
  const received: SseEvent[] = [];
  return { received, onEvent: (event) => received.push(event) };
}

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('readSse: separación y decodificación de eventos', () => {
  it('un evento partido en tres trozos se reconstruye una sola vez', async () => {
    const { received, onEvent } = recordEvents();
    await readSse(
      streamFrom(['event: de', 'lta\ndata: {"tex', 'to":"Hola"}\n\n']),
      onEvent,
      { inactivityMs: 60000 },
    );
    expect(received).toEqual([{ event: 'delta', data: { texto: 'Hola' } }]);
  });

  it('una ñ partida entre 0xC3 y 0xB1 se decodifica completa', async () => {
    const bytes = encoder.encode('event: delta\ndata: {"texto":"añ"}\n\n');
    const indiceC3 = bytes.indexOf(0xc3);
    const { received, onEvent } = recordEvents();
    await readSse(
      streamFrom([bytes.slice(0, indiceC3 + 1), bytes.slice(indiceC3 + 1)]),
      onEvent,
      { inactivityMs: 60000 },
    );
    expect(received).toEqual([{ event: 'delta', data: { texto: 'añ' } }]);
  });

  it('acepta el fin de línea \\r\\n', async () => {
    const { received, onEvent } = recordEvents();
    await readSse(
      streamFrom(['event: done\r\ndata: {"response":"Hola","channel":"web"}\r\n\r\n']),
      onEvent,
      { inactivityMs: 60000 },
    );
    expect(received).toEqual([
      { event: 'done', data: { response: 'Hola', channel: 'web' } },
    ]);
  });

  it('un latido ": ping" se ignora y el evento siguiente sí llega', async () => {
    const { received, onEvent } = recordEvents();
    await readSse(
      streamFrom([': ping\n\n', 'event: delta\ndata: {"texto":"B"}\n\n']),
      onEvent,
      { inactivityMs: 60000 },
    );
    expect(received).toEqual([{ event: 'delta', data: { texto: 'B' } }]);
  });

  it('une dos líneas data con salto de línea antes de parsear', async () => {
    const { received, onEvent } = recordEvents();
    await readSse(
      streamFrom(['event: delta\ndata: {"texto":\ndata: "x"}\n\n']),
      onEvent,
      { inactivityMs: 60000 },
    );
    expect(received).toEqual([{ event: 'delta', data: { texto: 'x' } }]);
  });

  it('un bloque sin línea data no produce evento', async () => {
    const { received, onEvent } = recordEvents();
    await readSse(streamFrom(['event: delta\n\n']), onEvent, { inactivityMs: 60000 });
    expect(received).toEqual([]);
  });

  it('un JSON inválido se ignora y el aviso no contiene el contenido', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { received, onEvent } = recordEvents();
    await readSse(
      streamFrom(['event: delta\ndata: {"texto":"secreto-de-prueba\n\n']),
      onEvent,
      { inactivityMs: 60000 },
    );
    expect(received).toEqual([]);
    expect(warnSpy).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(warnSpy.mock.calls)).not.toContain('secreto-de-prueba');
  });

  it('sin línea event el nombre es message', async () => {
    const { received, onEvent } = recordEvents();
    await readSse(streamFrom(['data: {"a":1}\n\n']), onEvent, { inactivityMs: 60000 });
    expect(received).toEqual([{ event: 'message', data: { a: 1 } }]);
  });

  it('un bloque incompleto al cerrar el cuerpo se descarta', async () => {
    const { received, onEvent } = recordEvents();
    await readSse(streamFrom(['event: delta\ndata: {"texto":"a"}']), onEvent, {
      inactivityMs: 60000,
    });
    expect(received).toEqual([]);
  });
});

describe('readSse: inactividad', () => {
  it('sin bytes, a los inactivityMs rechaza con el mensaje inactivity', async () => {
    vi.useFakeTimers();
    const { stream } = controllableStream();
    const promise = readSse(stream, () => {}, { inactivityMs: 1000 });
    const comprobacion = expect(promise).rejects.toThrow(INACTIVITY_ERROR_MESSAGE);
    await vi.advanceTimersByTimeAsync(1000);
    await comprobacion;
  });

  it('un latido reinicia el contador de inactividad', async () => {
    vi.useFakeTimers();
    const sonda = controllableStream();
    let fallo: unknown = null;
    const promise = readSse(sonda.stream, () => {}, { inactivityMs: 1000 });
    promise.catch((error: unknown) => {
      fallo = error;
    });
    await vi.advanceTimersByTimeAsync(600);
    sonda.push(': ping\n\n');
    await vi.advanceTimersByTimeAsync(400);
    expect(fallo).toBeNull();
    await vi.advanceTimersByTimeAsync(600);
    expect(fallo).toBeInstanceOf(Error);
    expect((fallo as Error).message).toBe(INACTIVITY_ERROR_MESSAGE);
  });
});

describe('readSse: aborto y limpieza', () => {
  it('abortar la señal rechaza con AbortError', async () => {
    const controller = new AbortController();
    const sonda = controllableStream();
    const promise = readSse(sonda.stream, () => {}, {
      inactivityMs: 60000,
      signal: controller.signal,
    });
    controller.abort();
    await expect(promise).rejects.toMatchObject({ name: 'AbortError' });
  });

  it('con la señal ya abortada rechaza con AbortError', async () => {
    const controller = new AbortController();
    controller.abort();
    const sonda = controllableStream();
    await expect(
      readSse(sonda.stream, () => {}, { inactivityMs: 60000, signal: controller.signal }),
    ).rejects.toMatchObject({ name: 'AbortError' });
  });

  it('al terminar el cuerpo sin error resuelve y no deja temporizadores', async () => {
    vi.useFakeTimers();
    const promise = readSse(streamFrom(['event: done\ndata: {"a":1}\n\n']), () => {}, {
      inactivityMs: 1000,
    });
    await expect(promise).resolves.toBeUndefined();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('al rechazar por inactividad tampoco deja temporizadores', async () => {
    vi.useFakeTimers();
    const sonda = controllableStream();
    const promise = readSse(sonda.stream, () => {}, { inactivityMs: 1000 });
    const comprobacion = expect(promise).rejects.toThrow(INACTIVITY_ERROR_MESSAGE);
    await vi.advanceTimersByTimeAsync(1000);
    await comprobacion;
    expect(vi.getTimerCount()).toBe(0);
  });
});
