import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MessageBubble } from './MessageBubble';
import { setLocale } from '../i18n';
import { clearCards, setCard } from '../lib/cardStore';
import { resetBackendConfig, resolveBackendConfig, setBackendConfig } from '../lib/backendConfig';
import type { CardConfirm, CardRegistered, Message } from '../types';

const MARCA_TIEMPO = 1700000000456;
const TEXTO_RESPUESTA = 'Texto que no debe verse con tarjeta de confirmación';
const CONFIRMAR: CardConfirm = { type: 'confirm', summary: 'Pallet dañado en recepción, bodega norte.' };
const REGISTRADA: CardRegistered = { type: 'registered', key: 'POL-520', title: 'Pallet dañado en recepción' };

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
});

function respuestaDeIa(extra: Partial<Message> = {}): Message {
  return { role: 'ai', type: 'text', content: TEXTO_RESPUESTA, timestamp: MARCA_TIEMPO, ...extra };
}

function montar(message: Message, onAskStep = vi.fn()): void {
  act(() => {
    raiz?.render(<MessageBubble message={message} onAskStep={onAskStep} />);
  });
}

function botonConTexto(texto: string): HTMLButtonElement | undefined {
  return Array.from(host?.querySelectorAll<HTMLButtonElement>('button') ?? []).find(
    (boton) => boton.textContent?.trim() === texto,
  );
}

describe('MessageBubble with a confirm or registered card', () => {
  it('shows the confirm card instead of the text bubble', () => {
    setCard(MARCA_TIEMPO, CONFIRMAR);
    montar(respuestaDeIa());
    expect(host?.textContent).toContain('Esto es lo que entendí');
    expect(host?.textContent).not.toContain(TEXTO_RESPUESTA);
    expect(botonConTexto('Registrar')).toBeDefined();
  });

  it('sends the register message through onAskStep when Registrar is clicked', () => {
    setCard(MARCA_TIEMPO, CONFIRMAR);
    const onAskStep = vi.fn();
    montar(respuestaDeIa(), onAskStep);
    act(() => {
      botonConTexto('Registrar')?.click();
    });
    expect(onAskStep).toHaveBeenCalledWith('Sí, regístrala');
  });

  it('shows the registered strip instead of the text bubble', () => {
    setCard(MARCA_TIEMPO, REGISTRADA);
    montar(respuestaDeIa());
    expect(host?.textContent).toContain('Listo, quedó registrada');
    expect(host?.textContent).toContain('POL-520');
    expect(host?.textContent).not.toContain(TEXTO_RESPUESTA);
  });

  it('shows only the error when the message is an error, even with a card stored', () => {
    setCard(MARCA_TIEMPO, CONFIRMAR);
    montar(respuestaDeIa({ isError: true, content: 'No pudimos responder ahora' }));
    expect(host?.textContent).toContain('No pudimos responder ahora');
    expect(host?.textContent).not.toContain('Esto es lo que entendí');
    expect(botonConTexto('Registrar')).toBeUndefined();
  });

  it('shows the normal text when there is no card', () => {
    montar(respuestaDeIa());
    expect(host?.textContent).toContain(TEXTO_RESPUESTA);
    expect(botonConTexto('Registrar')).toBeUndefined();
  });
});
