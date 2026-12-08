import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AttachMenu } from './AttachMenu';
import { resetBackendConfig, resolveBackendConfig, setBackendConfig } from '../lib/backendConfig';
import { setLocale } from '../i18n';

let raiz: Root | null = null;
let host: HTMLDivElement | null = null;

beforeEach(() => {
  setLocale('es');
  host = document.createElement('div');
  document.body.appendChild(host);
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

function montar(): void {
  raiz = createRoot(host as HTMLDivElement);
  act(() => {
    raiz?.render(<AttachMenu disabled={false} onFile={vi.fn(() => Promise.resolve())} />);
  });
}

function boton(): HTMLButtonElement {
  return host?.querySelector('button[aria-haspopup="menu"]') as HTMLButtonElement;
}

function menu(): HTMLElement | null {
  return host?.querySelector('[role="menu"]') ?? null;
}

function opciones(): HTMLButtonElement[] {
  return Array.from(host?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]') ?? []);
}

function clic(elemento: Element): void {
  act(() => {
    (elemento as HTMLElement).click();
  });
}

function tecla(nombre: string): void {
  act(() => {
    document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', { key: nombre, bubbles: true }));
  });
}

function presionarFuera(): void {
  act(() => {
    document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, composed: true }));
  });
}

describe('AttachMenu con polo: menú abierto', () => {
  it('[W-RED-15] con polo el menú abre dos menuitem, el «+» marca aria-expanded y el menú lleva la marca polo-menu; Escape y clic fuera cierran y quitan la marca', () => {
    usarBackend('polo');
    montar();
    clic(boton());
    expect(opciones()).toHaveLength(2);
    expect(boton().getAttribute('aria-expanded')).toBe('true');
    expect(menu()?.classList.contains('polo-menu')).toBe(true);

    tecla('Escape');
    expect(menu()).toBeNull();
    expect(boton().getAttribute('aria-expanded')).toBe('false');

    clic(boton());
    presionarFuera();
    expect(menu()).toBeNull();
    expect(boton().getAttribute('aria-expanded')).toBe('false');
  });

  it('CONTROL: con n8n el menú abre como hoy y no lleva la marca polo-menu', () => {
    usarBackend('n8n');
    montar();
    clic(boton());
    expect(opciones()).toHaveLength(2);
    expect(boton().getAttribute('aria-expanded')).toBe('true');
    expect(menu()?.classList.contains('polo-menu')).toBe(false);
  });
});
