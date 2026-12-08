/**
 * fakeSpeechRecognition.ts — Doble del reconocimiento de voz del navegador para
 * pruebas. Registra las llamadas a start/stop/abort y deja emitir resultados,
 * errores y fin a mano. Solo lo usan las pruebas; no lo importa ningún módulo
 * de producción.
 */
import type { EventoError, EventoResultado, Reconocimiento, ResultadoReconocido } from '../lib/dictado';

type ClaveApi = 'SpeechRecognition' | 'webkitSpeechRecognition';

export class FakeSpeechRecognition implements Reconocimiento {
  lang = '';
  continuous = false;
  interimResults = false;
  declare unspokenPunctuation?: boolean;
  onresult: ((evento: EventoResultado) => void) | null = null;
  onerror: ((evento: EventoError) => void) | null = null;
  onend: (() => void) | null = null;
  readonly llamadas: string[] = [];
  private readonly resultados: ResultadoReconocido[] = [];

  constructor(conPuntuacion: boolean) {
    if (conPuntuacion) this.unspokenPunctuation = false;
  }

  start(): void {
    this.llamadas.push('start');
  }

  stop(): void {
    this.llamadas.push('stop');
  }

  abort(): void {
    this.llamadas.push('abort');
  }

  /** Emite un resultado como la API real: reemplaza el parcial abierto o agrega uno nuevo al final de la sesión. */
  oir(texto: string, esFinal: boolean): void {
    const ultimo = this.resultados.at(-1);
    const indice = ultimo && !ultimo.isFinal ? this.resultados.length - 1 : this.resultados.length;
    this.resultados[indice] = { isFinal: esFinal, 0: { transcript: texto } };
    this.onresult?.({ resultIndex: indice, results: [...this.resultados] });
  }

  /** Emite a la vez varios resultados, como cuando hay un tramo estable y otro inestable. Reemplaza los parciales abiertos del final. */
  oirVarios(trozos: ReadonlyArray<{ readonly texto: string; readonly esFinal: boolean }>): void {
    let inicio = this.resultados.length;
    while (inicio > 0 && this.resultados[inicio - 1]?.isFinal === false) inicio -= 1;
    this.resultados.length = inicio;
    for (const { texto, esFinal } of trozos) this.resultados.push({ isFinal: esFinal, 0: { transcript: texto } });
    this.onresult?.({ resultIndex: inicio, results: [...this.resultados] });
  }

  fallar(codigo: string): void {
    this.onerror?.({ error: codigo });
  }

  emitirFin(): void {
    this.onend?.();
  }
}

/**
 * Instala el falso bajo la clave indicada de `window` y devuelve la lista de
 * instancias creadas, en orden de creación.
 */
export function instalarFakeSpeech(clave: ClaveApi, conPuntuacion: boolean): FakeSpeechRecognition[] {
  const creadas: FakeSpeechRecognition[] = [];
  class FakeConfigurado extends FakeSpeechRecognition {
    constructor() {
      super(conPuntuacion);
      creadas.push(this);
    }
  }
  (window as unknown as Record<ClaveApi, unknown>)[clave] = FakeConfigurado;
  return creadas;
}

/** Quita las dos claves de `window` para que no quede ninguna API de dictado. */
export function quitarFakeSpeech(): void {
  const ventana = window as unknown as Partial<Record<ClaveApi, unknown>>;
  delete ventana.SpeechRecognition;
  delete ventana.webkitSpeechRecognition;
}
