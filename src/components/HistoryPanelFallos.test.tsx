import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Conversation } from '../types';
import { HistoryPanel } from './HistoryPanel';
import { confirmDestructiveAction } from '../lib/alerts';
import { resetBackendConfig, resolveBackendConfig, setBackendConfig } from '../lib/backendConfig';
import { setLocale, t as traducir } from '../i18n';

vi.mock('../lib/alerts', () => ({ confirmDestructiveAction: vi.fn() }));

const CONVERSACIONES: Conversation[] = [
  { id: 'c1', title: 'Pedido de prueba', createdAt: 1, updatedAt: 2, messages: [] },
];

let raiz: Root | null = null;
let host: HTMLDivElement | null = null;
const onDelete = vi.fn();
const onClear = vi.fn();

beforeEach(() => {
  setLocale('es');
  setBackendConfig(resolveBackendConfig({ backend: 'n8n' }, undefined));
  host = document.createElement('div');
  document.body.appendChild(host);
  raiz = createRoot(host);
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
});

afterEach(() => {
  act(() => {
    raiz?.unmount();
  });
  raiz = null;
  host?.remove();
  host = null;
  onDelete.mockClear();
  onClear.mockClear();
  vi.restoreAllMocks();
  resetBackendConfig();
});

async function vaciar(): Promise<void> {
  for (let vuelta = 0; vuelta < 5; vuelta += 1) {
    await act(async () => {
      await new Promise((resolver) => setTimeout(resolver, 0));
    });
  }
}

function clic(elemento: HTMLElement): void {
  act(() => {
    elemento.click();
  });
}

describe('historial: fallo al confirmar un borrado', () => {
  it('si la confirmación de borrar una conversación rechaza, el fallo queda en console.warn y no se borra', async () => {
    const espiaAviso = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const motivo = new Error('confirmación rota');
    vi.mocked(confirmDestructiveAction).mockRejectedValueOnce(motivo);
    const etiquetaBorrar = traducir('historyDeleteItemAria', { title: 'Pedido de prueba' });
    const botonBorrar = Array.from(host?.querySelectorAll('button') ?? []).find(
      (boton) => boton.getAttribute('aria-label') === etiquetaBorrar,
    ) as HTMLButtonElement;
    clic(botonBorrar);
    await vaciar();
    expect(espiaAviso).toHaveBeenCalledWith(expect.stringContaining('[HistoryPanel]'), motivo);
    expect(onDelete).not.toHaveBeenCalled();
  });

  it('si la confirmación de borrar todo rechaza, el fallo queda en console.warn y no se vacía el historial', async () => {
    const espiaAviso = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const motivo = new Error('confirmación rota');
    vi.mocked(confirmDestructiveAction).mockRejectedValueOnce(motivo);
    const botonTodo = Array.from(host?.querySelectorAll('button') ?? []).find(
      (boton) => boton.textContent === traducir('historyClearAllButton'),
    ) as HTMLButtonElement;
    clic(botonTodo);
    await vaciar();
    expect(espiaAviso).toHaveBeenCalledWith(expect.stringContaining('[HistoryPanel]'), motivo);
    expect(onClear).not.toHaveBeenCalled();
  });
});
