import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Conversation } from '../types';
import { HistoryPanel } from './HistoryPanel';
import { HistorySidebar } from './HistorySidebar';
import { Header } from './Header';
import { confirmDestructiveAction } from '../lib/alerts';
import { resetBackendConfig, resolveBackendConfig, setBackendConfig } from '../lib/backendConfig';
import { resetEmbedRuntimeConfig, setEmbedRuntimeConfig } from '../lib/embedConfig';
import { setLocale, t } from '../i18n';

vi.mock('../lib/alerts', () => ({ confirmDestructiveAction: vi.fn() }));

const BASE_REMOTA = 'https://api.polaria.tech/conversaciones';
const AVISO_REMOTO_ES = 'Tus conversaciones se guardan en tu cuenta de Polaria.';
const AVISO_HOY_ES = 'Tus conversaciones se guardan solo en este navegador.';

const CONVERSACIONES: Conversation[] = [
  { id: 'c1', title: 'Pedido de prueba', createdAt: 1, updatedAt: 2, messages: [] },
  { id: 'c2', title: 'Etiquetas de prueba', createdAt: 3, updatedAt: 4, messages: [] },
];

let raiz: Root | null = null;
let host: HTMLDivElement | null = null;
const onDelete = vi.fn();
const onClear = vi.fn();
const onCollapse = vi.fn();
const onToggleHistory = vi.fn();
const confirmarMock = vi.mocked(confirmDestructiveAction);

beforeEach(() => {
  setLocale('es');
  confirmarMock.mockReset();
  confirmarMock.mockResolvedValue(false);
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
  resetEmbedRuntimeConfig();
  onDelete.mockClear();
  onClear.mockClear();
  onCollapse.mockClear();
  onToggleHistory.mockClear();
});

function usarBackend(nombre: 'n8n' | 'polo'): void {
  setBackendConfig(resolveBackendConfig({ backend: nombre }, undefined));
}

function montarPanel(): void {
  act(() => {
    raiz?.render(
      <HistoryPanel
        conversations={CONVERSACIONES}
        currentConversationId="c1"
        onSelect={vi.fn()}
        onNewConversation={vi.fn()}
        onDeleteConversation={onDelete}
        onClearAll={onClear}
      />,
    );
  });
}

function montarColumna(): void {
  act(() => {
    raiz?.render(
      <HistorySidebar
        conversations={CONVERSACIONES}
        currentConversationId="c1"
        onSelect={vi.fn()}
        onNewConversation={vi.fn()}
        onDeleteConversation={onDelete}
        onClearAll={onClear}
        onCollapse={onCollapse}
      />,
    );
  });
}

function montarEncabezado(historyOpen: boolean): void {
  act(() => {
    raiz?.render(
      <Header
        onMinimize={vi.fn()}
        onClose={vi.fn()}
        isFullscreen
        onToggleFullscreen={vi.fn()}
        historyOpen={historyOpen}
        onToggleHistory={onToggleHistory}
      />,
    );
  });
}

function boton(selector: string): HTMLButtonElement | null | undefined {
  return host?.querySelector<HTMLButtonElement>(selector);
}

async function pulsar(selector: string): Promise<void> {
  await act(async () => {
    boton(selector)?.click();
  });
}

describe('historial con backend polo', () => {
  it('[W-RED-23] con modo remoto muestra el aviso de cuenta de Polaria', () => {
    usarBackend('polo');
    setEmbedRuntimeConfig({ conversationApiBase: BASE_REMOTA });
    montarPanel();

    expect(host?.textContent).toContain(AVISO_REMOTO_ES);
    expect(host?.textContent).not.toContain(AVISO_HOY_ES);
  });

  it('[W-RED-24] sin modo remoto muestra el aviso de hoy', () => {
    usarBackend('polo');
    montarPanel();

    expect(host?.textContent).toContain(AVISO_HOY_ES);
    expect(host?.textContent).not.toContain(AVISO_REMOTO_ES);
  });

  it('[W-RED-25] los dos borrados llevan clases polo- y cancelar no borra', async () => {
    usarBackend('polo');
    montarPanel();

    expect(boton('button.polo-historial-quitar')).not.toBeNull();
    expect(boton('button.polo-historial-todo')).not.toBeNull();

    await pulsar('button.polo-historial-quitar');
    await pulsar('button.polo-historial-todo');

    expect(confirmarMock).toHaveBeenCalledTimes(2);
    expect(onDelete).not.toHaveBeenCalled();
    expect(onClear).not.toHaveBeenCalled();
  });

  it('[W-RED-27] CONTROL: ocultar y mostrar la columna sigue funcionando con polo', async () => {
    usarBackend('polo');
    montarColumna();
    await pulsar('button[aria-label="Ocultar historial"]');
    expect(onCollapse).toHaveBeenCalledTimes(1);

    montarEncabezado(false);
    await pulsar('button[aria-label="Mostrar historial"]');
    expect(onToggleHistory).toHaveBeenCalledTimes(1);
  });
});

describe('historial con n8n (control)', () => {
  it('[W-RED-26] CONTROL: columna de 260 px, sin clases polo- y aviso de hoy', () => {
    usarBackend('n8n');
    montarColumna();

    const columna = host?.firstElementChild?.className ?? '';
    expect(columna).toContain('w-[260px]');
    expect(host?.querySelector('[class*="polo-"]')).toBeNull();
    expect(host?.textContent).toContain(AVISO_HOY_ES);
  });
});

describe('clave historyPrivacyNoticeRemote', () => {
  it('tiene el texto en español y en inglés', () => {
    setLocale('es');
    expect(t('historyPrivacyNoticeRemote')).toBe(AVISO_REMOTO_ES);
    setLocale('en');
    expect(t('historyPrivacyNoticeRemote')).toBe('Your conversations are saved to your Polaria account.');
    setLocale('es');
  });
});
