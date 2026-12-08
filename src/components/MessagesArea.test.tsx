import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MessagesArea } from './MessagesArea';
import { setLocale } from '../i18n';
import type { Message } from '../types';
import { resetBackendConfig, resolveBackendConfig, setBackendConfig } from '../lib/backendConfig';

let raiz: Root | null = null;
let host: HTMLDivElement | null = null;

beforeEach(() => {
  setLocale('es');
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
  resetBackendConfig();
});

function errorDeIa(): Message {
  return { role: 'ai', type: 'text', content: 'Algo salió mal', timestamp: 1, isError: true };
}

function montarArea(messages: Message[]): void {
  act(() => {
    raiz?.render(<MessagesArea messages={messages} isSending={false} onImageClick={vi.fn()} />);
  });
}

function contenedor(): HTMLElement | null {
  return host?.querySelector<HTMLElement>('#messages-container') ?? null;
}

describe('área de mensajes: contenedor con scroll y textos para lectores de pantalla', () => {
  it('[W-UI-19] el contenedor con scroll es relative y contiene los sr-only de un error de la IA', () => {
    montarArea([errorDeIa()]);
    const scroller = contenedor();
    expect(scroller).not.toBeNull();
    expect(scroller?.classList.contains('relative')).toBe(true);
    expect(scroller?.querySelectorAll('.sr-only').length).toBeGreaterThan(0);
  });

  it('[W-UI-19b] CONTROL: el contenedor conserva overflow-y-auto, flex-1 y role="log"', () => {
    montarArea([errorDeIa()]);
    const scroller = contenedor();
    expect(scroller?.classList.contains('overflow-y-auto')).toBe(true);
    expect(scroller?.classList.contains('flex-1')).toBe(true);
    expect(scroller?.getAttribute('role')).toBe('log');
  });
});

describe('saludo de Polo centrado en vertical', () => {
  function columna(): HTMLElement | null {
    return host?.querySelector<HTMLElement>('#messages-column') ?? null;
  }

  it('con polo y sin mensajes la columna ocupa el alto completo y centra en vertical', () => {
    setBackendConfig(resolveBackendConfig({ backend: 'polo' }, undefined));
    montarArea([]);
    expect(columna()?.classList.contains('h-full')).toBe(true);
    expect(columna()?.classList.contains('justify-center')).toBe(true);
  });

  it('CONTROL: con polo y con mensajes la columna no cambia su alto', () => {
    setBackendConfig(resolveBackendConfig({ backend: 'polo' }, undefined));
    montarArea([errorDeIa()]);
    expect(columna()?.classList.contains('h-full')).toBe(false);
    expect(columna()?.classList.contains('justify-center')).toBe(false);
  });

  it('CONTROL: con n8n y sin mensajes la columna no cambia su alto', () => {
    setBackendConfig(resolveBackendConfig({ backend: 'n8n' }, undefined));
    montarArea([]);
    expect(columna()?.classList.contains('h-full')).toBe(false);
    expect(columna()?.classList.contains('justify-center')).toBe(false);
  });
});

describe('desplazamiento al final al aparecer la tarjeta de espera', () => {
  it('[W-RED-33] al pasar esperaLarga a true se vuelve a desplazar al final', () => {
    setBackendConfig(resolveBackendConfig({ backend: 'polo' }, undefined));
    const mensajes = [errorDeIa()];
    const desplazamientos: number[] = [];
    const renderizar = (esperaLargaActiva: boolean) => {
      act(() => {
        raiz?.render(<MessagesArea messages={mensajes} isSending esperaLarga={esperaLargaActiva} onImageClick={vi.fn()} />);
      });
    };
    renderizar(false);
    const scroller = contenedor();
    expect(scroller).not.toBeNull();
    Object.defineProperty(scroller, 'scrollHeight', { value: 480, configurable: true });
    Object.defineProperty(scroller, 'scrollTop', {
      configurable: true,
      get: () => 0,
      set: (valor: number) => desplazamientos.push(valor),
    });
    desplazamientos.length = 0;
    renderizar(true);
    expect(desplazamientos).toEqual([480]);
  });
});
