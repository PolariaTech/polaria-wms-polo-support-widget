import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CardConfirm } from './CardConfirm';
import { setLocale } from '../../i18n';
import type { CardConfirm as CardConfirmData } from '../../types';

const RESUMEN = 'Pallet dañado en recepción\nBodega norte, turno de la mañana';
const TARJETA: CardConfirmData = { type: 'confirm', summary: RESUMEN };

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

interface OpcionesMontaje {
  answered?: boolean;
  sending?: boolean;
  onPick?: (message: string) => void;
}

function montar({ answered = false, sending = false, onPick = vi.fn() }: OpcionesMontaje = {}, card = TARJETA): void {
  act(() => {
    raiz?.render(<CardConfirm card={card} answered={answered} sending={sending} onPick={onPick} />);
  });
}

function botonConTexto(texto: string): HTMLButtonElement | undefined {
  return Array.from(host?.querySelectorAll<HTMLButtonElement>('button') ?? []).find(
    (boton) => boton.textContent?.trim() === texto,
  );
}

function clicEn(boton: HTMLButtonElement | undefined): void {
  act(() => {
    boton?.click();
  });
}

describe('CardConfirm', () => {
  it('shows the summary and the two buttons inside a labeled group', () => {
    montar();
    const grupo = host?.querySelector('[role="group"]');
    expect(grupo?.getAttribute('aria-label')).toBe('Esto es lo que entendí');
    expect(host?.textContent).toContain('Pallet dañado en recepción');
    expect(botonConTexto('Registrar')).toBeDefined();
    expect(botonConTexto('Corregir')).toBeDefined();
    expect(host?.querySelectorAll('button')).toHaveLength(2);
  });

  it('calls onPick with the register message when Registrar is clicked', () => {
    const onPick = vi.fn();
    montar({ onPick });
    clicEn(botonConTexto('Registrar'));
    expect(onPick).toHaveBeenCalledTimes(1);
    expect(onPick).toHaveBeenCalledWith('Sí, regístrala');
  });

  it('calls onPick with the correct message when Corregir is clicked', () => {
    const onPick = vi.fn();
    montar({ onPick });
    clicEn(botonConTexto('Corregir'));
    expect(onPick).toHaveBeenCalledTimes(1);
    expect(onPick).toHaveBeenCalledWith('Quiero corregir algo');
  });

});

describe('CardConfirm: bloqueo y estado', () => {
  it('disables both buttons and ignores clicks when answered', () => {
    const onPick = vi.fn();
    montar({ answered: true, onPick });
    expect(botonConTexto('Registrar')?.disabled).toBe(true);
    expect(botonConTexto('Corregir')?.disabled).toBe(true);
    clicEn(botonConTexto('Registrar'));
    clicEn(botonConTexto('Corregir'));
    expect(onPick).not.toHaveBeenCalled();
  });

  it('disables both buttons and ignores clicks while sending', () => {
    const onPick = vi.fn();
    montar({ sending: true, onPick });
    expect(botonConTexto('Registrar')?.disabled).toBe(true);
    expect(botonConTexto('Corregir')?.disabled).toBe(true);
    clicEn(botonConTexto('Corregir'));
    expect(onPick).not.toHaveBeenCalled();
  });

  it('keeps no state of its own: the buttons stay enabled after a click until the parent disables them', () => {
    const onPick = vi.fn();
    montar({ onPick });
    clicEn(botonConTexto('Registrar'));
    clicEn(botonConTexto('Registrar'));
    expect(onPick).toHaveBeenCalledTimes(2);
    expect(botonConTexto('Registrar')?.disabled).toBe(false);
    expect(botonConTexto('Corregir')?.disabled).toBe(false);
  });
});

describe('CardConfirm: título opcional', () => {
  it('shows the title on its own line after the heading Esto es lo que entendí', () => {
    montar({}, { type: 'confirm', summary: RESUMEN, title: 'Pallet dañado en recepción' });
    expect(host?.querySelector('[role="group"]')?.getAttribute('aria-label')).toBe('Esto es lo que entendí');
    expect(host?.querySelector('.polo-card-confirm-title')?.textContent).toBe('Pallet dañado en recepción');
  });

  it('leaves no empty element when the card has no title', () => {
    montar();
    const parrafos = Array.from(host?.querySelectorAll('p') ?? []);
    expect(parrafos.length).toBeGreaterThan(0);
    expect(parrafos.every((parrafo) => (parrafo.textContent ?? '').trim() !== '')).toBe(true);
    expect(host?.querySelector('.polo-card-confirm-title')).toBeNull();
  });
});
