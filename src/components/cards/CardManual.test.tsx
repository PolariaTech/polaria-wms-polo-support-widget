import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CardManual } from './CardManual';
import { setLocale } from '../../i18n';
import { sendFeedback } from '../../lib/sendFeedback';
import type { CardManual as CardManualData } from '../../types';

vi.mock('../../lib/sendFeedback', () => ({
  sendFeedback: vi.fn().mockResolvedValue(undefined),
}));

const DESTINO = { conversationId: 'conv-de-prueba', messageId: 'msg-de-prueba' };
const TARJETA: CardManualData = { type: 'manual', sources: ['Guía de pedidos'], feedback: true, target: DESTINO };
const CONTENIDO = 'Texto de la respuesta de prueba.';

let raiz: Root | null = null;
let host: HTMLDivElement | null = null;

beforeEach(() => {
  setLocale('es');
  vi.mocked(sendFeedback).mockClear();
  vi.mocked(sendFeedback).mockResolvedValue(undefined);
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

interface OpcionesMontaje {
  card?: CardManualData;
  sending?: boolean;
  answered?: boolean;
  onPick?: (message: string) => void;
}

function montar({ card = TARJETA, sending = false, answered = false, onPick = vi.fn() }: OpcionesMontaje = {}): void {
  act(() => {
    raiz?.render(<CardManual card={card} content={CONTENIDO} sending={sending} answered={answered} onPick={onPick} />);
  });
}

function botonConTexto(texto: string): HTMLButtonElement | undefined {
  return Array.from(host?.querySelectorAll<HTMLButtonElement>('button') ?? []).find(
    (boton) => boton.textContent?.trim() === texto,
  );
}

function botonConEtiqueta(etiqueta: string): HTMLButtonElement | undefined {
  return Array.from(host?.querySelectorAll<HTMLButtonElement>('button') ?? []).find(
    (boton) => boton.getAttribute('aria-label') === etiqueta,
  );
}

function clicEn(boton: HTMLButtonElement | undefined): void {
  act(() => {
    boton?.click();
  });
}

/** Texto de la fila de satisfacción, el que cambia según el paso. */
function textoDeEstado(): string | null | undefined {
  return host?.querySelector('[role="status"]')?.textContent;
}

function pulgarArriba(): HTMLButtonElement | undefined {
  return botonConEtiqueta('Sí me sirvió');
}

function pulgarAbajo(): HTMLButtonElement | undefined {
  return botonConEtiqueta('No me sirvió');
}

describe('CardManual: fuentes y pregunta', () => {
  it('shows the single source with the word Manual', () => {
    montar();
    expect(host?.textContent).toContain('Manual · Guía de pedidos');
  });

  it('shows several sources joined with a comma after the word Manual', () => {
    montar({ card: { type: 'manual', sources: ['Guía de pedidos', 'Manual de cuenta'], feedback: true } });
    expect(host?.textContent).toContain('Manual · Guía de pedidos, Manual de cuenta');
  });

  it('shows the question but no source line when there are no sources', () => {
    montar({ card: { type: 'manual', sources: [], feedback: true } });
    expect(host?.textContent).toContain('¿Te sirvió?');
    expect(host?.textContent).not.toContain('Fuente');
  });
});

describe('CardManual: pulgar arriba y abajo', () => {
  it('[N-CARD-18] thumbs up sends up once with the target and shows only the thanks', () => {
    montar();
    clicEn(pulgarArriba());
    expect(sendFeedback).toHaveBeenCalledTimes(1);
    expect(sendFeedback).toHaveBeenCalledWith(DESTINO, 'up');
    expect(textoDeEstado()).toBe('Gracias');
    expect(host?.textContent).not.toContain('Registrar solicitud');
    expect(host?.textContent).not.toContain('No, gracias');
  });

  it('[N-CARD-18] thumbs down sends down once and shows the offer with both buttons', () => {
    montar();
    clicEn(pulgarAbajo());
    expect(sendFeedback).toHaveBeenCalledTimes(1);
    expect(sendFeedback).toHaveBeenCalledWith(DESTINO, 'down');
    expect(host?.textContent).toContain('Registrar solicitud');
    expect(host?.textContent).toContain('No, gracias');
  });

  it('[N-CARD-18] Registrar solicitud calls onPick with the register message', () => {
    const onPick = vi.fn();
    montar({ onPick });
    clicEn(pulgarAbajo());
    clicEn(botonConTexto('Registrar solicitud'));
    expect(onPick).toHaveBeenCalledTimes(1);
    expect(onPick).toHaveBeenCalledWith('Quiero registrar una solicitud');
  });

  it('[N-CARD-18] No, gracias removes both offer buttons and leaves the thanks', () => {
    montar();
    clicEn(pulgarAbajo());
    clicEn(botonConTexto('No, gracias'));
    expect(botonConTexto('Registrar solicitud')).toBeUndefined();
    expect(botonConTexto('No, gracias')).toBeUndefined();
    expect(textoDeEstado()).toBe('Gracias por avisar');
  });

});

describe('CardManual: botones y envío', () => {
  it('disables Registrar solicitud while sending', () => {
    montar({ sending: true });
    clicEn(pulgarAbajo());
    expect(botonConTexto('Registrar solicitud')?.disabled).toBe(true);
  });

  it('disables both thumbs after one is chosen and does not send twice', () => {
    montar();
    clicEn(pulgarArriba());
    expect(pulgarArriba()?.disabled).toBe(true);
    expect(pulgarAbajo()?.disabled).toBe(true);
    clicEn(pulgarArriba());
    clicEn(pulgarAbajo());
    expect(sendFeedback).toHaveBeenCalledTimes(1);
  });

  it('advances without a target and does not call sendFeedback', () => {
    montar({ card: { type: 'manual', sources: ['Guía de pedidos'], feedback: true } });
    clicEn(pulgarArriba());
    expect(sendFeedback).not.toHaveBeenCalled();
    expect(textoDeEstado()).toBe('Gracias');
  });

  it('shows no error when sendFeedback rejects', async () => {
    vi.mocked(sendFeedback).mockRejectedValue(new Error('red caída de prueba'));
    montar();
    await act(async () => {
      pulgarAbajo()?.click();
    });
    expect(botonConTexto('No, gracias')).toBeDefined();
    expect(host?.textContent).not.toContain('red caída de prueba');
  });
});

describe('CardManual: respuesta ya contestada', () => {
  it('[N-CARD-22] disables both offer buttons once a later message answers, and Registrar does not send', () => {
    const onPick = vi.fn();
    montar({ onPick });
    clicEn(pulgarAbajo());
    montar({ onPick, answered: true });
    expect(botonConTexto('Registrar solicitud')?.disabled).toBe(true);
    expect(botonConTexto('No, gracias')?.disabled).toBe(true);
    clicEn(botonConTexto('Registrar solicitud'));
    expect(onPick).not.toHaveBeenCalled();
  });

  it('keeps both offer buttons enabled while the card is not answered', () => {
    montar();
    clicEn(pulgarAbajo());
    expect(botonConTexto('Registrar solicitud')?.disabled).toBe(false);
    expect(botonConTexto('No, gracias')?.disabled).toBe(false);
  });

  it('keeps the thumbs enabled when answered, and a thumb sends feedback without creating a message', () => {
    const onPick = vi.fn();
    montar({ onPick, answered: true });
    expect(pulgarArriba()?.disabled).toBe(false);
    expect(pulgarAbajo()?.disabled).toBe(false);
    clicEn(pulgarArriba());
    expect(sendFeedback).toHaveBeenCalledTimes(1);
    expect(sendFeedback).toHaveBeenCalledWith(DESTINO, 'up');
    expect(onPick).not.toHaveBeenCalled();
  });
});

describe('CardManual: pulgar elegido, texto de satisfacción y oferta fuera de la burbuja', () => {
  it('thumbs down marks its thumb as elegido, shows Gracias por avisar and keeps the offer outside the main bubble', () => {
    montar();
    clicEn(pulgarAbajo());
    expect(pulgarAbajo()?.classList.contains('elegido')).toBe(true);
    expect(textoDeEstado()).toBe('Gracias por avisar');
    expect(host?.querySelector('.polo-card-manual-offer')).not.toBeNull();
    expect(host?.querySelector('.polo-card-manual .polo-card-manual-offer')).toBeNull();
  });

  it('thumbs up shows only Gracias, marks its thumb as elegido and shows no offer', () => {
    montar();
    clicEn(pulgarArriba());
    expect(pulgarArriba()?.classList.contains('elegido')).toBe(true);
    expect(textoDeEstado()).toBe('Gracias');
    expect(host?.querySelector('.polo-card-manual-offer')).toBeNull();
  });
});
