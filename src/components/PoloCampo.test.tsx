import { act, type ReactElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AttachMenu } from './AttachMenu';
import { MicButton } from './MicButton';
import { SendButton } from './SendButton';
import { resetBackendConfig, resolveBackendConfig, setBackendConfig } from '../lib/backendConfig';
import { setLocale, t } from '../i18n';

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
  setLocale('es');
});

function usarBackend(nombre: 'n8n' | 'polo'): void {
  setBackendConfig(resolveBackendConfig({ backend: nombre }, undefined));
}

function montar(elemento: ReactElement): void {
  act(() => {
    raiz?.render(elemento);
  });
}

function botonPorEtiqueta(etiqueta: string): HTMLButtonElement | null {
  return host?.querySelector<HTMLButtonElement>(`button[aria-label="${etiqueta}"]`) ?? null;
}

function iconoDe(boton: HTMLButtonElement | null): SVGSVGElement | null {
  return boton?.querySelector('svg') ?? null;
}

/** Valores del atributo d de cada ruta del icono, en orden. */
function rutasDe(icono: SVGSVGElement | null): (string | null)[] {
  return Array.from(icono?.querySelectorAll('path') ?? []).map((ruta) => ruta.getAttribute('d'));
}

describe('campo de polo: botones con los iconos de la maqueta', () => {
  it('[W-RED-36] con polo, enviar usa la clase polo-enviar sin las clases translúcidas de n8n y su flecha es de 24', () => {
    usarBackend('polo');
    montar(<SendButton isSending={false} onClick={() => {}} />);

    const boton = botonPorEtiqueta(t('sendMessageAria'));
    expect(boton).not.toBeNull();
    expect(boton?.classList.contains('polo-enviar')).toBe(true);
    expect(boton?.className).not.toContain('bg-[rgba(0,229,204,0.15)]');
    expect(boton?.className).not.toContain('border-[rgba(0,229,204,0.3)]');
    expect(iconoDe(boton)?.getAttribute('viewBox')).toBe('0 0 24 24');
    expect(rutasDe(iconoDe(boton))).toEqual(['M5 12h13M12 5.5l6.5 6.5-6.5 6.5']);
  });

  it('[W-RED-37] con polo, «+» y micrófono llevan los iconos de la maqueta', () => {
    usarBackend('polo');
    montar(
      <>
        <AttachMenu disabled={false} onFile={() => Promise.resolve()} />
        <MicButton disabled={false} onClick={() => {}} />
      </>,
    );

    const mas = iconoDe(botonPorEtiqueta(t('attachFileAria')));
    expect(mas?.getAttribute('viewBox')).toBe('0 0 24 24');
    expect(rutasDe(mas)).toEqual(['M12 5v14M5 12h14']);

    const micro = iconoDe(botonPorEtiqueta(t('dictationStart')));
    expect(micro?.getAttribute('viewBox')).toBe('0 0 24 24');
    expect(rutasDe(micro)).toEqual(['M5.5 11.5a6.5 6.5 0 0013 0M12 18v3']);
    const rectangulo = micro?.querySelector('rect');
    expect([
      rectangulo?.getAttribute('x'),
      rectangulo?.getAttribute('y'),
      rectangulo?.getAttribute('width'),
      rectangulo?.getAttribute('height'),
      rectangulo?.getAttribute('rx'),
    ]).toEqual(['9', '3.5', '6', '11', '3']);
  });

  it('[W-RED-38] CONTROL n8n: el botón de enviar conserva su clase y su icono de hoy', () => {
    usarBackend('n8n');
    montar(<SendButton isSending={false} onClick={() => {}} />);

    const boton = botonPorEtiqueta(t('sendMessageAria'));
    expect(boton?.classList.contains('polo-enviar')).toBe(false);
    expect(boton?.className).toContain('bg-[rgba(0,229,204,0.15)]');
    expect(iconoDe(boton)?.getAttribute('viewBox')).toBe('0 0 14 14');
  });
});
