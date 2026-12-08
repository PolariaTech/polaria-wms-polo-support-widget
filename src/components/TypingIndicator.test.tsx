import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TypingIndicator } from './TypingIndicator';
import { MessagesArea } from './MessagesArea';
import { InputFooter, type FooterMedia } from './InputFooter';
import { resetBackendConfig, resolveBackendConfig, setBackendConfig } from '../lib/backendConfig';
import { setLocale } from '../i18n';
import type { SelectedMedia } from '../types';
import poloWorkingSvg from '../assets/polo-working-planta.svg?inline';

let raiz: Root | null = null;
let host: HTMLDivElement | null = null;

beforeEach(() => {
  setLocale('es');
  vi.useFakeTimers();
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
  vi.useRealTimers();
  resetBackendConfig();
});

function usarBackend(nombre: 'n8n' | 'polo'): void {
  setBackendConfig(resolveBackendConfig({ backend: nombre }, undefined));
}

function avanzar(ms: number): void {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

function puntos(): number {
  return host?.querySelectorAll('.animate-bounce').length ?? 0;
}

/** La animación de trabajo se reconoce por su `src`: el avatar de Polo también es una imagen decorativa. */
function animacionPolo(): Element | null {
  const imagenes = Array.from(host?.querySelectorAll('img') ?? []);
  return imagenes.find((imagen) => imagen.getAttribute('src') === poloWorkingSvg) ?? null;
}

/** La burbuja de espera es el padre del texto `sr-only` del indicador. */
function burbujaDeEspera(): Element | null {
  return host?.querySelector('.sr-only')?.parentElement ?? null;
}

function montarIndicador(): void {
  act(() => {
    raiz?.render(<TypingIndicator />);
  });
}

function montarArea(isSending: boolean, isUploading?: boolean, esperaLarga?: boolean): void {
  act(() => {
    raiz?.render(
      <MessagesArea
        messages={[]}
        isSending={isSending}
        isUploading={isUploading}
        esperaLarga={esperaLarga}
        onImageClick={vi.fn()}
      />,
    );
  });
}

function fotoDeEjemplo(): SelectedMedia {
  return {
    file: new File([new Uint8Array(2048)], 'foto.jpg', { type: 'image/jpeg' }),
    tipo: 'image',
    contentType: 'image/jpeg',
    name: 'foto.jpg',
    previewUrl: 'blob:prueba/foto',
  };
}

function montarPie(isSending: boolean): void {
  const media: FooterMedia = { selected: fotoDeEjemplo(), progress: null, onSelected: vi.fn(), onRemoved: vi.fn(), onCancel: vi.fn() };
  act(() => {
    raiz?.render(
      <InputFooter
        selectedImage={null}
        onImageSelected={vi.fn()}
        onImageRemoved={vi.fn()}
        onPreviewClick={vi.fn()}
        onSend={vi.fn()}
        isSending={isSending}
        media={media}
        draftRef={{ current: '' }}
      />,
    );
  });
}

describe('indicador de espera en polo', () => {
  it('[W-UI-12] con polo, el indicador sigue con sus puntos a 3000 ms y no pinta la animación de Polo (la tarjeta la decide ChatModal)', () => {
    usarBackend('polo');
    montarIndicador();
    expect(puntos()).toBe(3);
    avanzar(3000);
    expect(puntos()).toBe(3);
    expect(animacionPolo()).toBeNull();
    expect(host?.textContent).not.toContain('Polo is working...');
  });

  it('[W-UI-12] con MessagesArea, al pasar isSending a false los puntos desaparecen; con la espera larga no hay puntos', () => {
    usarBackend('polo');
    montarArea(true);
    expect(puntos()).toBe(3);
    montarArea(true, false, true);
    expect(puntos()).toBe(0);
    expect(animacionPolo()).toBeNull();
    montarArea(false);
    expect(puntos()).toBe(0);
  });

  it('[W-UI-12b] con MessagesArea, isSending e isUploading no pintan puntos, con espera larga o sin ella', () => {
    usarBackend('polo');
    montarArea(true, true);
    expect(puntos()).toBe(0);
    montarArea(true, true, true);
    expect(puntos()).toBe(0);
    expect(animacionPolo()).toBeNull();
  });

  it('[W-UI-14] con polo, el chip del archivo no se pinta mientras sube; antes de enviar, sí', () => {
    usarBackend('polo');
    montarPie(true);
    expect(host?.querySelector('img[alt="Vista previa de la imagen adjunta"]')).toBeNull();
    expect(host?.textContent).not.toContain('foto.jpg');
    montarPie(false);
    expect(host?.querySelector('img[alt="Vista previa de la imagen adjunta"]')).not.toBeNull();
    expect(host?.textContent).toContain('foto.jpg');
  });
});

describe('control con n8n', () => {
  it('[W-UI-13] CONTROL: con n8n, tras 30000 ms solo quedan los puntos', () => {
    usarBackend('n8n');
    montarIndicador();
    avanzar(30000);
    expect(puntos()).toBe(3);
    expect(animacionPolo()).toBeNull();
  });
});

describe('burbuja de espera con el estilo Velo', () => {
  it('con polo la burbuja de espera tiene la clase Velo', () => {
    usarBackend('polo');
    montarIndicador();
    expect(burbujaDeEspera()?.classList.contains('polo-burbuja')).toBe(true);
  });

  it('CONTROL: con n8n la burbuja de espera no tiene la clase Velo', () => {
    usarBackend('n8n');
    montarIndicador();
    expect(burbujaDeEspera()).not.toBeNull();
    expect(burbujaDeEspera()?.classList.contains('polo-burbuja')).toBe(false);
  });
});
