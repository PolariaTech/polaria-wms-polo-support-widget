/**
 * dictado.ts — Acceso a la API de reconocimiento de voz del navegador
 * (SpeechRecognition o webkitSpeechRecognition). Brave la trae pero no la
 * soporta bien, así que se trata como no disponible.
 */

export interface ResultadoReconocido {
  readonly isFinal: boolean;
  readonly 0: { readonly transcript: string };
}

export interface EventoResultado {
  readonly resultIndex: number;
  readonly results: ArrayLike<ResultadoReconocido>;
}

export interface EventoError {
  readonly error: string;
}

export interface Reconocimiento {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  unspokenPunctuation?: boolean;
  onresult: ((evento: EventoResultado) => void) | null;
  onerror: ((evento: EventoError) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

type ConstructorReconocimiento = new () => Reconocimiento;

interface VentanaConDictado {
  SpeechRecognition?: ConstructorReconocimiento;
  webkitSpeechRecognition?: ConstructorReconocimiento;
}

function constructorDisponible(): ConstructorReconocimiento | undefined {
  const ventana = window as unknown as VentanaConDictado;
  return ventana.SpeechRecognition ?? ventana.webkitSpeechRecognition;
}

function esBrave(): boolean {
  return 'brave' in navigator;
}

/** `true` si el navegador ofrece la API de dictado y no es Brave. */
export function hayDictado(): boolean {
  return !esBrave() && constructorDisponible() !== undefined;
}

/** Crea un reconocimiento listo para el idioma indicado, o `null` si no hay API o es Brave. */
export function crearReconocimiento(idioma: string): Reconocimiento | null {
  const Constructor = constructorDisponible();
  if (!Constructor || esBrave()) return null;
  const reconocimiento = new Constructor();
  reconocimiento.lang = idioma;
  reconocimiento.continuous = true;
  reconocimiento.interimResults = true;
  if ('unspokenPunctuation' in reconocimiento) reconocimiento.unspokenPunctuation = true;
  return reconocimiento;
}
