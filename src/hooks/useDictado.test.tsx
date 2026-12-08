import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setLocale } from '../i18n';
import { useDictado } from './useDictado';
import { FakeSpeechRecognition, instalarFakeSpeech, quitarFakeSpeech } from '../test/fakeSpeechRecognition';

type Dictado = ReturnType<typeof useDictado>;

let raiz: Root | null = null;
let host: HTMLDivElement | null = null;
let dictado: Dictado | null = null;
let creadas: FakeSpeechRecognition[] = [];
let onTerminado = vi.fn<(texto: string) => void>();

function Harness({ onTerminado: alTerminar }: { onTerminado: (texto: string) => void }) {
  dictado = useDictado({ onTerminado: alTerminar });
  return null;
}

function montar(): void {
  host = document.createElement('div');
  document.body.appendChild(host);
  raiz = createRoot(host);
  act(() => {
    raiz?.render(<Harness onTerminado={onTerminado} />);
  });
}

function desmontar(): void {
  act(() => {
    raiz?.unmount();
  });
  raiz = null;
  host?.remove();
  host = null;
}

function ejecutar(accion: (actual: Dictado) => void): void {
  act(() => {
    if (dictado) accion(dictado);
  });
}

function ultima(): FakeSpeechRecognition {
  const reconocimiento = creadas.at(-1);
  if (!reconocimiento) throw new Error('no hay reconocimiento creado');
  return reconocimiento;
}

function emitir(accion: (reconocimiento: FakeSpeechRecognition) => void): void {
  act(() => {
    accion(ultima());
  });
}

function repetir(veces: number, accion: () => void): void {
  for (let vuelta = 0; vuelta < veces; vuelta += 1) accion();
}

const iniciar = () => ejecutar((actual) => actual.iniciar());
const terminar = () => ejecutar((actual) => actual.terminar());
const cancelar = () => ejecutar((actual) => actual.cancelar());

beforeEach(() => {
  setLocale('es');
  creadas = instalarFakeSpeech('SpeechRecognition', true);
  onTerminado = vi.fn<(texto: string) => void>();
  dictado = null;
  montar();
});

afterEach(() => {
  if (raiz) desmontar();
  quitarFakeSpeech();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('texto que se va confirmando mientras se dicta: parciales y finales', () => {
  it('[W-DIC-04] un parcial queda en provisional y al volverse final pasa a confirmado', () => {
    expect(dictado?.disponible).toBe(true);
    iniciar();
    expect(creadas[0]?.lang).toBe('es-CO');
    emitir((reconocimiento) => reconocimiento.oir('hola', false));
    expect(dictado?.provisional).toBe('hola');
    expect(dictado?.confirmado).toBe('');
    emitir((reconocimiento) => reconocimiento.oir('hola', true));
    expect(dictado?.confirmado).toBe('hola');
    expect(dictado?.provisional).toBe('');
  });

  it('[W-DIC-05] dos finales se unen y se abre la pregunta', () => {
    iniciar();
    emitir((reconocimiento) => reconocimiento.oir('Hola Polo,', true));
    emitir((reconocimiento) => reconocimiento.oir('cómo va?', true));
    expect(dictado?.confirmado).toBe('Hola Polo, ¿cómo va?');
  });

  it('[W-DIC-04b] dos parciales a la vez se muestran unidos en provisional', () => {
    iniciar();
    emitir((reconocimiento) =>
      reconocimiento.oirVarios([
        { texto: 'cómo va', esFinal: false },
        { texto: 'mi pedido', esFinal: false },
      ]),
    );
    expect(dictado?.provisional).toBe('cómo va mi pedido');
    expect(dictado?.confirmado).toBe('');
  });
});

describe('texto que se va confirmando mientras se dicta: entrega del texto', () => {
  it('[W-DIC-04c] al terminar entrega los parciales unidos tras el final, una sola vez', () => {
    iniciar();
    emitir((reconocimiento) => reconocimiento.oir('Hola Polo,', true));
    emitir((reconocimiento) =>
      reconocimiento.oirVarios([
        { texto: 'cómo va', esFinal: false },
        { texto: 'mi pedido?', esFinal: false },
      ]),
    );
    terminar();
    emitir((reconocimiento) => reconocimiento.emitirFin());
    expect(onTerminado).toHaveBeenCalledTimes(1);
    expect(onTerminado).toHaveBeenCalledWith('Hola Polo, ¿cómo va mi pedido?');
  });

  it('[W-DIC-04d] control: al volverse finales los trozos no se duplican y provisional queda vacío', () => {
    iniciar();
    emitir((reconocimiento) => reconocimiento.oir('Hola Polo,', true));
    emitir((reconocimiento) =>
      reconocimiento.oirVarios([
        { texto: 'cómo va', esFinal: false },
        { texto: 'mi pedido?', esFinal: false },
      ]),
    );
    emitir((reconocimiento) =>
      reconocimiento.oirVarios([
        { texto: 'cómo va', esFinal: true },
        { texto: 'mi pedido?', esFinal: true },
      ]),
    );
    expect(dictado?.confirmado).toBe('Hola Polo, ¿cómo va mi pedido?');
    expect(dictado?.provisional).toBe('');
  });
});

describe('texto que se va confirmando mientras se dicta: terminar y cancelar', () => {
  it('[W-DIC-06] terminar para la escucha y entrega el texto una sola vez', () => {
    iniciar();
    emitir((reconocimiento) => reconocimiento.oir('Hola Polo,', true));
    emitir((reconocimiento) => reconocimiento.oir('cómo va?', false));
    terminar();
    expect(ultima().llamadas).toEqual(['start', 'stop']);
    expect(onTerminado).not.toHaveBeenCalled();
    emitir((reconocimiento) => reconocimiento.emitirFin());
    expect(onTerminado).toHaveBeenCalledTimes(1);
    expect(onTerminado).toHaveBeenCalledWith('Hola Polo, ¿cómo va?');
    emitir((reconocimiento) => reconocimiento.emitirFin());
    expect(onTerminado).toHaveBeenCalledTimes(1);
    expect(dictado?.escuchando).toBe(false);
    expect(dictado?.confirmado).toBe('');
    expect(dictado?.provisional).toBe('');
  });

  it('[W-DIC-07] cancelar aborta y, aunque llegue onend u onresult después, no entrega ni reinicia', () => {
    iniciar();
    emitir((reconocimiento) => reconocimiento.oir('hola', true));
    cancelar();
    expect(ultima().llamadas).toContain('abort');
    emitir((reconocimiento) => reconocimiento.oir('adiós', true));
    emitir((reconocimiento) => reconocimiento.emitirFin());
    expect(onTerminado).not.toHaveBeenCalled();
    expect(creadas).toHaveLength(1);
    expect(dictado?.escuchando).toBe(false);
    expect(dictado?.confirmado).toBe('');
  });
});

describe('texto que se va confirmando mientras se dicta: reinicio y sin palabras', () => {
  it('[W-DIC-08] un onend sin terminar reinicia la escucha y conserva lo dicho', () => {
    iniciar();
    emitir((reconocimiento) => reconocimiento.oir('Hola Polo,', true));
    emitir((reconocimiento) => reconocimiento.emitirFin());
    expect(creadas).toHaveLength(2);
    expect(creadas[1]?.llamadas).toEqual(['start']);
    expect(dictado?.escuchando).toBe(true);
    expect(dictado?.confirmado).toBe('Hola Polo,');
    emitir((reconocimiento) => reconocimiento.oir('cómo va?', true));
    expect(dictado?.confirmado).toBe('Hola Polo, ¿cómo va?');
    expect(onTerminado).not.toHaveBeenCalled();
  });

  it('[W-DIC-11] terminar sin ninguna palabra da error nada y no entrega', () => {
    iniciar();
    terminar();
    emitir((reconocimiento) => reconocimiento.emitirFin());
    expect(dictado?.error).toBe('nada');
    expect(dictado?.escuchando).toBe(false);
    expect(onTerminado).not.toHaveBeenCalled();
  });
});

describe('errores del reconocimiento: falla y permiso', () => {
  it.each([
    ['not-allowed', 'permiso'],
    ['service-not-allowed', 'permiso'],
    ['audio-capture', 'sin-microfono'],
    ['network', 'falla'],
  ])('[W-DIC-09] el error %s deja %s, entrega lo dictado una vez y no reinicia', (codigo, esperado) => {
    iniciar();
    emitir((reconocimiento) => reconocimiento.oir('Hola', true));
    emitir((reconocimiento) => reconocimiento.fallar(codigo));
    expect(dictado?.error).toBe(esperado);
    expect(dictado?.escuchando).toBe(false);
    expect(onTerminado).toHaveBeenCalledTimes(1);
    expect(onTerminado).toHaveBeenCalledWith('Hola');
    emitir((reconocimiento) => reconocimiento.emitirFin());
    expect(creadas).toHaveLength(1);
    expect(onTerminado).toHaveBeenCalledTimes(1);
  });
});

describe('errores del reconocimiento: errores ignorados y descarte', () => {
  it.each(['no-speech', 'aborted'])('[W-DIC-10] el error %s se ignora y sigue escuchando', (codigo) => {
    iniciar();
    emitir((reconocimiento) => reconocimiento.fallar(codigo));
    expect(dictado?.error).toBeNull();
    expect(dictado?.escuchando).toBe(true);
  });

  it('descartarError quita el error mostrado', () => {
    iniciar();
    emitir((reconocimiento) => reconocimiento.fallar('network'));
    expect(dictado?.error).toBe('falla');
    ejecutar((actual) => actual.descartarError());
    expect(dictado?.error).toBeNull();
  });
});

describe('errores del reconocimiento: límite de reinicios', () => {
  it('[W-DIC-12] cinco onend seguidos en menos de 1000 ms dan falla y no reinician más', () => {
    vi.useFakeTimers();
    iniciar();
    repetir(5, () => emitir((reconocimiento) => reconocimiento.emitirFin()));
    expect(dictado?.error).toBe('falla');
    expect(dictado?.escuchando).toBe(false);
    expect(creadas).toHaveLength(5);
  });

  it('[W-DIC-12] control: con 1500 ms entre cada onend sigue escuchando tras seis', () => {
    vi.useFakeTimers();
    iniciar();
    repetir(6, () => {
      vi.advanceTimersByTime(1500);
      emitir((reconocimiento) => reconocimiento.emitirFin());
    });
    expect(dictado?.error).toBeNull();
    expect(dictado?.escuchando).toBe(true);
    expect(creadas).toHaveLength(7);
  });
});

describe('ciclo de vida del reconocimiento', () => {
  it('[W-DIC-13] al desmontar llama abort()', () => {
    iniciar();
    desmontar();
    expect(ultima().llamadas).toEqual(['start', 'abort']);
  });

  it('[W-DIC-14] iniciar dos veces crea una sola instancia', () => {
    iniciar();
    iniciar();
    expect(creadas).toHaveLength(1);
  });

  it('[W-DIC-15] si start() lanza, error falla y escuchando false', () => {
    vi.spyOn(FakeSpeechRecognition.prototype, 'start').mockImplementation(() => {
      throw new Error('no arranca');
    });
    iniciar();
    expect(dictado?.error).toBe('falla');
    expect(dictado?.escuchando).toBe(false);
  });
});
