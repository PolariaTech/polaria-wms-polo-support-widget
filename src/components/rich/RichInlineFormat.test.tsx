import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { RichMessageContent } from './RichMessageContent';

let raiz: Root | null = null;
let host: HTMLDivElement | null = null;

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement('div');
  document.body.appendChild(host);
  raiz = createRoot(host);
});

afterEach(() => {
  act(() => raiz?.unmount());
  host?.remove();
});

function pintar(content: string): HTMLElement {
  act(() => raiz?.render(<RichMessageContent content={content} />));
  return host!;
}

describe('RichMessageContent: la negrita se ve formateada en todos los bloques', () => {
  it('pasos: título y detalle sin asteriscos', () => {
    const html = pintar('1. **Abrir** el módulo — entra a **Pedidos**\n2. **Guardar** — pulsa *Guardar*');
    expect(html.textContent).not.toContain('*');
    expect(html.querySelectorAll('strong').length).toBeGreaterThanOrEqual(3);
  });

  it('tabla: encabezados y celdas sin asteriscos', () => {
    const html = pintar('| **Pedido** | **Estado** |\n|---|---|\n| 123 | **Listo** |');
    expect(html.textContent).not.toContain('*');
    expect(html.querySelectorAll('th strong').length).toBe(2);
  });
});
