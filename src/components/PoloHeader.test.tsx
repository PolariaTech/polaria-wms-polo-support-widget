import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import isotipoInline from '../assets/isotipo-71.svg?inline';
import { ChatButton } from './ChatButton';
import { ChatModal } from './ChatModal';
import { Header } from './Header';
import { resetBackendConfig, resolveBackendConfig, setBackendConfig } from '../lib/backendConfig';
import { setLocale } from '../i18n';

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

function usarBackend(nombre: 'n8n' | 'polo'): void {
  setBackendConfig(resolveBackendConfig({ backend: nombre }, undefined));
}

function montarEncabezado(): void {
  act(() => {
    raiz?.render(
      <Header
        onMinimize={vi.fn()}
        onClose={vi.fn()}
        isFullscreen={false}
        onToggleFullscreen={vi.fn()}
        historyOpen={false}
        onToggleHistory={vi.fn()}
      />,
    );
  });
}

function titulo(): string | null | undefined {
  return host?.querySelector('#chat-dialog-title')?.textContent;
}

describe('encabezado con backend polo', () => {
  it('[W-RED-10] isotipo, «Polo Support» y estado «En línea» en español', () => {
    usarBackend('polo');
    montarEncabezado();

    expect(host?.querySelector('img')?.getAttribute('src')).toBe(isotipoInline);
    expect(titulo()).toBe('Polo Support');
    expect(host?.textContent).toContain('En línea');
    expect(host?.textContent).not.toContain('polaria.tech');
  });

  it('el estado es «Online» en inglés', () => {
    usarBackend('polo');
    setLocale('en');
    montarEncabezado();

    expect(host?.textContent).toContain('Online');
    expect(host?.textContent).not.toContain('En línea');
  });
});

describe('CONTROL n8n sin clase polo', () => {
  it('[W-RED-11] encabezado con SparkleIcon y textos de hoy; ni #modal-container ni #chat-button llevan la clase polo', () => {
    usarBackend('n8n');
    montarEncabezado();

    expect(host?.querySelector('img')).toBeNull();
    expect(host?.querySelector('svg')).not.toBeNull();
    expect(titulo()).toBe('Mateo Support');
    expect(host?.textContent).toContain('En línea · polaria.tech');

    act(() => {
      raiz?.render(<ChatButton onClick={vi.fn()} />);
    });
    const boton = host?.querySelector('#chat-button');
    expect(boton).not.toBeNull();
    expect(boton?.classList.contains('polo')).toBe(false);

    act(() => {
      raiz?.render(
        <ChatModal
          modal={{ animateIn: true, isFullscreen: false, onToggleFullscreen: vi.fn(), onMinimize: vi.fn(), onClose: vi.fn() }}
          history={{
            conversations: [],
            currentConversationId: null,
            onSelect: vi.fn(),
            onNewConversation: vi.fn(),
            onDeleteConversation: vi.fn(),
            onClearAll: vi.fn(),
            isOpen: false,
            onToggle: vi.fn(),
            onClose: vi.fn(),
          }}
          chat={{
            visibleMessages: [],
            draftRef: { current: '' },
            isSending: false,
            selectedImage: null,
            onImageSelected: vi.fn(),
            onImageRemoved: vi.fn(),
            onSend: vi.fn(),
            media: { selected: null, progress: null, onSelected: vi.fn(), onRemoved: vi.fn(), onCancel: vi.fn() },
          }}
          lightbox={{ src: null, onOpen: vi.fn(), onClose: vi.fn() }}
        />,
      );
    });
    const contenedor = host?.querySelector('#modal-container');
    expect(contenedor).not.toBeNull();
    expect(contenedor?.classList.contains('polo')).toBe(false);
  });
});
