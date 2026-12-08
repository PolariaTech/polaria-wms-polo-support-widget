import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { InputFooter, type FooterMedia } from './InputFooter';
import { MAX_MESSAGE_LENGTH } from '../config';
import { resetBackendConfig, resolveBackendConfig, setBackendConfig } from '../lib/backendConfig';
import { setLocale, t } from '../i18n';
import { FakeSpeechRecognition, instalarFakeSpeech, quitarFakeSpeech } from '../test/fakeSpeechRecognition';

let raiz: Root | null = null;
let host: HTMLDivElement | null = null;
let creadas: FakeSpeechRecognition[] = [];
let draftRef = { current: '' };

function usarBackend(nombre: 'n8n' | 'polo'): void {
  setBackendConfig(resolveBackendConfig({ backend: nombre }, undefined));
}

function montarCampo(isSending = false): void {
  const media: FooterMedia = { selected: null, progress: null, onSelected: vi.fn(), onRemoved: vi.fn(), onCancel: vi.fn() };
  act(() => {
    raiz?.render(
      <InputFooter
        selectedImage={null}
        onImageSelected={vi.fn()}
        onImageRemoved={vi.fn()}
        onPreviewClick={vi.fn()}
        onSend={vi.fn()}
        isSending={isSending}
        media={media}
        draftRef={draftRef}
      />,
    );
  });
}

function boton(etiqueta: string): HTMLButtonElement | null {
  return host?.querySelector<HTMLButtonElement>(`button[aria-label="${etiqueta}"]`) ?? null;
}

function botonConTexto(texto: string): HTMLButtonElement {
  const encontrado = Array.from(host?.querySelectorAll<HTMLButtonElement>('button') ?? []).find(
    (elemento) => elemento.textContent === texto,
  );
  if (!encontrado) throw new Error(`no hay botón con el texto «${texto}»`);
  return encontrado;
}

function textarea(): HTMLTextAreaElement {
  const campo = host?.querySelector<HTMLTextAreaElement>('textarea');
  if (!campo) throw new Error('no hay campo de texto');
  return campo;
}

function alerta(): string | null {
  return host?.querySelector('[role="alert"]')?.textContent ?? null;
}

function escribir(valor: string): void {
  const asignar = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')?.set;
  act(() => {
    asignar?.call(textarea(), valor);
    textarea().dispatchEvent(new Event('input', { bubbles: true }));
  });
}

function pulsar(elemento: HTMLElement | null): void {
  act(() => {
    elemento?.click();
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

function tocarMicrofono(): void {
  pulsar(boton(t('dictationStart')));
}

function dictarUnTrozo(texto: string): void {
  tocarMicrofono();
  emitir((reconocimiento) => reconocimiento.oir(texto, true));
  pulsar(botonConTexto(t('dictationDone')));
  emitir((reconocimiento) => reconocimiento.emitirFin());
}

beforeEach(() => {
  setLocale('es');
  draftRef = { current: '' };
  creadas = instalarFakeSpeech('SpeechRecognition', true);
  host = document.createElement('div');
  document.body.appendChild(host);
  raiz = createRoot(host);
  usarBackend('polo');
  montarCampo();
});

afterEach(() => {
  act(() => {
    raiz?.unmount();
  });
  raiz = null;
  host?.remove();
  host = null;
  quitarFakeSpeech();
  resetBackendConfig();
});

const casos = [
  { nombre: 'sin permiso', codigo: 'not-allowed', clave: 'micPermissionDenied' as const },
  { nombre: 'sin micrófono', codigo: 'audio-capture', clave: 'dictationNoMic' as const },
  { nombre: 'otra falla', codigo: 'network', clave: 'dictationFailed' as const },
];

describe('errores del dictado en polo', () => {
  it.each(casos)('[W-DIC-20] error $nombre: muestra su texto en un role="alert"', ({ codigo, clave }) => {
    tocarMicrofono();
    emitir((reconocimiento) => reconocimiento.fallar(codigo));
    expect(alerta()).toBe(t(clave));
  });

  it('[W-DIC-20] «nada» aparece al terminar sin texto', () => {
    tocarMicrofono();
    pulsar(botonConTexto(t('dictationDone')));
    emitir((reconocimiento) => reconocimiento.emitirFin());
    expect(alerta()).toBe(t('dictationNothing'));
  });

  it('[W-DIC-20] con error y texto dictado, el texto queda en el campo', () => {
    tocarMicrofono();
    emitir((reconocimiento) => reconocimiento.oir('buenos días', true));
    emitir((reconocimiento) => reconocimiento.fallar('network'));
    expect(alerta()).toBe(t('dictationFailed'));
    expect(textarea().value).toBe('buenos días');
  });

  it('[W-DIC-20] el aviso se quita al escribir', () => {
    tocarMicrofono();
    emitir((reconocimiento) => reconocimiento.fallar('network'));
    expect(alerta()).not.toBeNull();
    escribir('x');
    expect(alerta()).toBeNull();
  });

  it('[W-DIC-20] el aviso se quita al volver a tocar el micrófono', () => {
    tocarMicrofono();
    emitir((reconocimiento) => reconocimiento.fallar('network'));
    expect(alerta()).not.toBeNull();
    tocarMicrofono();
    expect(alerta()).toBeNull();
  });

  it('[W-DIC-20] el aviso se quita al enviar', () => {
    tocarMicrofono();
    emitir((reconocimiento) => reconocimiento.fallar('network'));
    escribir('hola');
    pulsar(boton(t('sendMessageAria')));
    expect(alerta()).toBeNull();
  });
});

describe('texto unido en polo', () => {
  it('[W-DIC-21] el texto unido no pasa de MAX_MESSAGE_LENGTH', () => {
    const base = 'a'.repeat(1990);
    escribir(base);
    dictarUnTrozo('b'.repeat(50));
    expect(textarea().value.length).toBe(MAX_MESSAGE_LENGTH);
    expect(textarea().value.startsWith(base)).toBe(true);
  });

  it('[W-DIC-21] con números y texto corriente los une sin recortar', () => {
    escribir('Pedido 1234');
    dictarUnTrozo('son 3 y 4 cajas');
    expect(textarea().value).toBe('Pedido 1234 son 3 y 4 cajas');
  });
});
