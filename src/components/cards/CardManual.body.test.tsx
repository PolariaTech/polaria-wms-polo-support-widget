import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CardManual } from './CardManual';
import { setLocale } from '../../i18n';
import type { CardManual as CardManualData } from '../../types';

vi.mock('../../lib/sendFeedback', () => ({
  sendFeedback: vi.fn().mockResolvedValue(undefined),
}));

const CONTENIDO_PASOS = 'Se hace así:\n\n1. Entra a Recepción.\n2. Escanea.';
const TARJETA: CardManualData = { type: 'manual', sources: ['Guía de pedidos'], feedback: true };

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
});

function montar(content: string, card: CardManualData = TARJETA): void {
  act(() => {
    raiz?.render(<CardManual card={card} content={content} sending={false} answered={false} onPick={vi.fn()} />);
  });
}

describe('CardManual: cuerpo de la respuesta', () => {
  it('[N-CARD-25] paints one bubble with the steps as one ordered list and the source, without step actions', () => {
    montar(CONTENIDO_PASOS);
    expect(host?.querySelectorAll('.polo-card-manual')).toHaveLength(1);
    expect(host?.querySelector('.polo-card-manual ol')).not.toBeNull();
    expect(host?.querySelector('.polo-card-manual ol')?.querySelectorAll('li')).toHaveLength(2);
    expect(host?.querySelector('.polo-card-manual .polo-card-manual-source')).not.toBeNull();
    expect(host?.textContent).not.toContain('Preguntar sobre este paso');
    expect(host?.textContent).not.toContain('Sin detalle adicional');
  });

  it('paints a bullet list as ul with no numbers', () => {
    montar('Revisa esto:\n\n- Primer punto\n- Segundo punto');
    expect(host?.querySelector('.polo-card-manual ul')?.querySelectorAll('li')).toHaveLength(2);
    expect(host?.querySelector('.polo-card-manual ol')).toBeNull();
  });

  it('paints no body when the content is empty', () => {
    montar('');
    expect(host?.querySelector('.polo-card-manual-body')).toBeNull();
    expect(host?.querySelector('.polo-card-manual')).not.toBeNull();
  });
});
