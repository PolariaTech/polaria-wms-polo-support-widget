import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MessagesArea } from './MessagesArea';
import { setLocale } from '../i18n';
import { clearCards, setCard } from '../lib/cardStore';
import { resetBackendConfig, resolveBackendConfig, setBackendConfig } from '../lib/backendConfig';
import type { CardManual, Message } from '../types';

const MARCA_RESPUESTA = 10;
const MARCA_PREGUNTA = 20;
const MANUAL: CardManual = { type: 'manual', sources: ['Guía de empresa y cuenta'], feedback: true };
const RESPUESTA_CON_MANUAL: Message = {
  role: 'ai',
  type: 'text',
  content: 'Para cambiar la cuenta, abre el menú del perfil.',
  timestamp: MARCA_RESPUESTA,
};
const PERSONA_PREGUNTA: Message = { role: 'user', type: 'text', content: '¿Y si no tengo menú?', timestamp: MARCA_PREGUNTA };

let raiz: Root | null = null;
let host: HTMLDivElement | null = null;

beforeEach(() => {
  setLocale('es');
  setBackendConfig(resolveBackendConfig({ backend: 'polo', messagesUrl: 'https://api.polaria.tech/webhook/mateo-support' }, undefined));
  host = document.createElement('div');
  document.body.appendChild(host);
  raiz = createRoot(host);
});

afterEach(() => {
  act(() => {
    raiz?.unmount();
  });
  raiz = null;
  host?.remove();
  host = null;
  clearCards();
  resetBackendConfig();
  vi.restoreAllMocks();
});

function montarArea(messages: Message[]): void {
  act(() => {
    raiz?.render(<MessagesArea messages={messages} isSending={false} onImageClick={vi.fn()} />);
  });
}

function botonConTexto(texto: string): HTMLButtonElement | undefined {
  return Array.from(host?.querySelectorAll<HTMLButtonElement>('button') ?? []).find(
    (boton) => boton.textContent?.trim() === texto,
  );
}

function pulgarAbajo(): HTMLButtonElement | undefined {
  return host?.querySelector<HTMLButtonElement>('button[aria-label="No me sirvió"]') ?? undefined;
}

describe('MessagesArea with a manual card', () => {
  it('[N-CARD-22] disables the offer buttons once the person wrote a later message', () => {
    setCard(MARCA_RESPUESTA, MANUAL);
    montarArea([RESPUESTA_CON_MANUAL, PERSONA_PREGUNTA]);
    act(() => {
      pulgarAbajo()?.click();
    });
    expect(botonConTexto('Registrar solicitud')?.disabled).toBe(true);
    expect(botonConTexto('No, gracias')?.disabled).toBe(true);
  });
});
