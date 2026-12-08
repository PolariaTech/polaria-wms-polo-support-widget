/**
 * useDictado.ts — Dictado por voz con el reconocimiento del navegador.
 * Confirma los trozos finales, muestra el parcial aparte y entrega el texto
 * al terminar. Sin interfaz: el componente que lo use decide cómo mostrarlo.
 */
import { useEffect, useRef, useState } from 'react';
import { getLocaleTag } from '../i18n';
import {
  crearReconocimiento,
  hayDictado,
  type EventoResultado,
  type Reconocimiento,
  type ResultadoReconocido,
} from '../lib/dictado';
import { abrirPreguntas } from '../lib/signosDictado';

export type DictadoError = 'permiso' | 'sin-microfono' | 'nada' | 'falla';

interface EstadoDictado {
  reconocimiento: Reconocimiento | null;
  finPedido: 'ninguno' | 'terminar';
  /** Finales de las sesiones ya cerradas por reinicio. */
  previos: string[];
  /** Finales de la sesión actual, por índice de resultado. */
  finalesSesion: string[];
  parcial: string;
  inicio: number;
  huboResultado: boolean;
  finesRapidos: number;
}

interface Vista {
  escuchando: boolean;
  confirmado: string;
  provisional: string;
  error: DictadoError | null;
}

interface Contexto {
  estado: { current: EstadoDictado };
  alTerminar: { current: (texto: string) => void };
  pintar: (cambios: Partial<Vista>) => void;
}

const VISTA_INICIAL: Vista = { escuchando: false, confirmado: '', provisional: '', error: null };
const ERRORES_IGNORADOS = new Set(['no-speech', 'aborted']);
const ERRORES_PERMISO = new Set(['not-allowed', 'service-not-allowed']);
const LIMITE_FINES_RAPIDOS = 5;
const VENTANA_RAPIDA_MS = 1000;

function estadoInicial(): EstadoDictado {
  return {
    reconocimiento: null,
    finPedido: 'ninguno',
    previos: [],
    finalesSesion: [],
    parcial: '',
    inicio: 0,
    huboResultado: false,
    finesRapidos: 0,
  };
}

function idiomaDictado(): string {
  return getLocaleTag().startsWith('es') ? 'es-CO' : 'en-US';
}

function errorDeReconocimiento(codigo: string): DictadoError {
  if (ERRORES_PERMISO.has(codigo)) return 'permiso';
  if (codigo === 'audio-capture') return 'sin-microfono';
  return 'falla';
}

/** Une los trozos con un espacio, normaliza los espacios y abre las preguntas. */
function textoDe(trozos: ReadonlyArray<string | undefined>): string {
  const unido = trozos
    .filter((trozo): trozo is string => Boolean(trozo))
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
  return abrirPreguntas(unido, idiomaDictado());
}

function ejecutarSiVigente(estado: { current: EstadoDictado }, instancia: Reconocimiento, accion: () => void): void {
  if (estado.current.reconocimiento === instancia) accion();
}

function mostrarTextos(ctx: Contexto): void {
  const sesion = ctx.estado.current;
  ctx.pintar({ confirmado: textoDe([...sesion.previos, ...sesion.finalesSesion]), provisional: sesion.parcial });
}

function limpiarTextos(ctx: Contexto): void {
  const sesion = ctx.estado.current;
  sesion.previos = [];
  sesion.finalesSesion = [];
  sesion.parcial = '';
  ctx.pintar({ confirmado: '', provisional: '' });
}

/** Devuelve todo lo dicho (finales y parcial) y vacía los textos. */
function tomarTexto(ctx: Contexto): string {
  const sesion = ctx.estado.current;
  const texto = textoDe([...sesion.previos, ...sesion.finalesSesion, sesion.parcial]);
  limpiarTextos(ctx);
  return texto;
}

function pararEscucha(ctx: Contexto): void {
  ctx.estado.current.reconocimiento = null;
  ctx.pintar({ escuchando: false });
}

/** Para la escucha por un error: muestra el error y entrega lo dicho, si hay algo. */
function detenerPorFalla(ctx: Contexto, error: DictadoError): void {
  ctx.pintar({ error });
  pararEscucha(ctx);
  const texto = tomarTexto(ctx);
  if (texto) ctx.alTerminar.current(texto);
}

function finalizarTerminar(ctx: Contexto): void {
  const texto = tomarTexto(ctx);
  pararEscucha(ctx);
  if (texto) ctx.alTerminar.current(texto);
  else ctx.pintar({ error: 'nada' });
}

/** Pasa los finales y el parcial de la sesión que acaba a los previos. */
function consolidarSesion(sesion: EstadoDictado): void {
  sesion.previos = [...sesion.previos, ...sesion.finalesSesion, sesion.parcial];
  sesion.finalesSesion = [];
  sesion.parcial = '';
}

/** Une, en orden, los trozos de todos los resultados no finales. */
function parcialDe(resultados: ArrayLike<ResultadoReconocido>): string {
  const trozos: string[] = [];
  for (let indice = 0; indice < resultados.length; indice += 1) {
    const resultado = resultados[indice];
    if (resultado && !resultado.isFinal) trozos.push(resultado[0].transcript.trim());
  }
  return trozos.filter(Boolean).join(' ');
}

function manejarResultado(ctx: Contexto, evento: EventoResultado): void {
  const sesion = ctx.estado.current;
  sesion.finesRapidos = 0;
  sesion.huboResultado = true;
  for (let indice = evento.resultIndex; indice < evento.results.length; indice += 1) {
    const resultado = evento.results[indice];
    if (resultado?.isFinal) sesion.finalesSesion[indice] = resultado[0].transcript.trim();
  }
  sesion.parcial = parcialDe(evento.results);
  mostrarTextos(ctx);
}

function manejarError(ctx: Contexto, codigo: string): void {
  if (ERRORES_IGNORADOS.has(codigo)) return;
  detenerPorFalla(ctx, errorDeReconocimiento(codigo));
}

function manejarFin(ctx: Contexto): void {
  const sesion = ctx.estado.current;
  if (sesion.finPedido === 'terminar') {
    finalizarTerminar(ctx);
    return;
  }
  const rapido = Date.now() - sesion.inicio < VENTANA_RAPIDA_MS;
  sesion.finesRapidos = rapido && !sesion.huboResultado ? sesion.finesRapidos + 1 : 0;
  consolidarSesion(sesion);
  if (sesion.finesRapidos >= LIMITE_FINES_RAPIDOS) {
    detenerPorFalla(ctx, 'falla');
    return;
  }
  if (lanzarSesion(ctx)) mostrarTextos(ctx);
  else detenerPorFalla(ctx, 'falla');
}

/** Crea un reconocimiento nuevo con sus manejadores y lo arranca. Devuelve false si no se pudo. */
function lanzarSesion(ctx: Contexto): boolean {
  const { estado } = ctx;
  const reconocimiento = crearReconocimiento(idiomaDictado());
  if (!reconocimiento) return false;
  reconocimiento.onresult = (evento) => ejecutarSiVigente(estado, reconocimiento, () => manejarResultado(ctx, evento));
  reconocimiento.onerror = (evento) => ejecutarSiVigente(estado, reconocimiento, () => manejarError(ctx, evento.error));
  reconocimiento.onend = () => ejecutarSiVigente(estado, reconocimiento, () => manejarFin(ctx));
  const sesion = estado.current;
  sesion.reconocimiento = reconocimiento;
  sesion.finPedido = 'ninguno';
  sesion.inicio = Date.now();
  sesion.huboResultado = false;
  try {
    reconocimiento.start();
  } catch {
    sesion.reconocimiento = null;
    return false;
  }
  ctx.pintar({ escuchando: true });
  return true;
}

function iniciar(ctx: Contexto): void {
  if (ctx.estado.current.reconocimiento) return;
  ctx.pintar({ error: null });
  limpiarTextos(ctx);
  ctx.estado.current.finesRapidos = 0;
  if (!lanzarSesion(ctx)) detenerPorFalla(ctx, 'falla');
}

function terminar(estado: { current: EstadoDictado }): void {
  const { reconocimiento } = estado.current;
  if (!reconocimiento) return;
  estado.current.finPedido = 'terminar';
  reconocimiento.stop();
}

function cancelar(ctx: Contexto): void {
  const { reconocimiento } = ctx.estado.current;
  ctx.estado.current.reconocimiento = null;
  reconocimiento?.abort();
  limpiarTextos(ctx);
  ctx.pintar({ escuchando: false });
}

function abortarAlDesmontar(estado: { current: EstadoDictado }): void {
  const { reconocimiento } = estado.current;
  estado.current.reconocimiento = null;
  reconocimiento?.abort();
}

export function useDictado({ onTerminado }: { onTerminado: (texto: string) => void }) {
  const [vista, setVista] = useState<Vista>(VISTA_INICIAL);
  const estado = useRef<EstadoDictado>(estadoInicial());
  const alTerminar = useRef(onTerminado);

  useEffect(() => {
    alTerminar.current = onTerminado;
  }, [onTerminado]);

  useEffect(() => () => abortarAlDesmontar(estado), []);

  const ctx: Contexto = {
    estado,
    alTerminar,
    pintar: (cambios) => setVista((anterior) => ({ ...anterior, ...cambios })),
  };

  return {
    disponible: hayDictado(),
    escuchando: vista.escuchando,
    confirmado: vista.confirmado,
    provisional: vista.provisional,
    error: vista.error,
    iniciar: () => iniciar(ctx),
    terminar: () => terminar(estado),
    cancelar: () => cancelar(ctx),
    descartarError: () => ctx.pintar({ error: null }),
  };
}
