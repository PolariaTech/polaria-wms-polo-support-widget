import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MessagesArea } from './MessagesArea';
import { setLocale } from '../i18n';
import { clearCards, setCard } from '../lib/cardStore';
import { resetBackendConfig, resolveBackendConfig, setBackendConfig } from '../lib/backendConfig';
import type { CardConfirm, CardRegistered, Message } from '../types';

const MARCA_CONFIRMACION = 10;
const MARCA_PREGUNTA = 20;
const MARCA_REGISTRADA = 30;
const CONFIRMACION: CardConfirm = { type: 'confirm', summary: 'Pallet dañado en recepción, bodega norte.' };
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

const IA_CONFIRMA: Message = { role: 'ai', type: 'text', content: 'Esto entendí', timestamp: MARCA_CONFIRMACION };
const PERSONA_REGISTRA: Message = { role: 'user', type: 'text', content: 'Sí, regístrala', timestamp: MARCA_PREGUNTA };
const IA_REGISTRADA: Message = { role: 'ai', type: 'text', content: 'Listo', timestamp: MARCA_REGISTRADA };

describe('MessagesArea with confirm and registered cards', () => {
  it('[N-CARD-13] disables the confirm buttons once the user answered, and shows the registered strip', () => {
    setCard(MARCA_CONFIRMACION, CONFIRMACION);
    setCard(MARCA_REGISTRADA, REGISTRADA);
    montarArea([IA_CONFIRMA, PERSONA_REGISTRA, IA_REGISTRADA]);
    expect(botonConTexto('Registrar')?.disabled).toBe(true);
    expect(botonConTexto('Corregir')?.disabled).toBe(true);
    expect(host?.querySelector('.polo-card-registered')).not.toBeNull();
    expect(host?.textContent).toContain('Listo, quedó registrada');
  });

  it('keeps the confirm buttons enabled when the confirm message is the last one', () => {
    setCard(MARCA_CONFIRMACION, CONFIRMACION);
    montarArea([IA_CONFIRMA]);
    expect(botonConTexto('Registrar')?.disabled).toBe(false);
    expect(botonConTexto('Corregir')?.disabled).toBe(false);
  });
});
