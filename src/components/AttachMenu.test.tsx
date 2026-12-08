import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AttachMenu } from './AttachMenu';
import { setLocale } from '../i18n';

let raiz: Root | null = null;
let host: HTMLDivElement | null = null;
let destino: HTMLElement = document.body;
let onFile = vi.fn(() => Promise.resolve());

beforeEach(() => {
  setLocale('es');
  onFile = vi.fn(() => Promise.resolve());
  host = document.createElement('div');
  document.body.appendChild(host);
  destino = host;
});

afterEach(() => {
  act(() => {
    raiz?.unmount();
  });
  raiz = null;
  host?.remove();
  host = null;
  vi.restoreAllMocks();
});

function montar(disabled = false): void {
  raiz = createRoot(destino);
  act(() => {
    raiz?.render(<AttachMenu disabled={disabled} onFile={onFile} />);
  });
}

function boton(): HTMLButtonElement {
  return destino.querySelector('button[aria-haspopup="menu"]') as HTMLButtonElement;
}

function menu(): HTMLElement | null {
  return destino.querySelector('[role="menu"]');
}

function opciones(): HTMLButtonElement[] {
  return Array.from(destino.querySelectorAll<HTMLButtonElement>('[role="menuitem"]'));
}

function entrada(): HTMLInputElement {
  return destino.querySelector('input[type="file"]') as HTMLInputElement;
}

function clic(elemento: Element): void {
  act(() => {
    (elemento as HTMLElement).click();
  });
}

function abrir(): void {
  clic(boton());
}

function tecla(nombre: string, objetivo: Element | null = document.activeElement): void {
  act(() => {
    objetivo?.dispatchEvent(new KeyboardEvent('keydown', { key: nombre, bubbles: true }));
  });
}

function presionar(objetivo: Element): void {
  act(() => {
    objetivo.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, composed: true }));
  });
}

describe('AttachMenu: apertura', () => {
  it('[W-MENU-01] cerrado: aria-expanded es false y no hay role=menu', () => {
    montar();
    expect(boton().getAttribute('aria-label')).toBe('Adjuntar archivo');
    expect(boton().getAttribute('aria-expanded')).toBe('false');
    expect(menu()).toBeNull();
  });

  it('[W-MENU-02] un clic abre dos opciones y pone el foco en la primera', () => {
    montar();
    abrir();
    expect(boton().getAttribute('aria-expanded')).toBe('true');
    expect(opciones().map((opcion) => opcion.textContent)).toEqual(['Imagen', 'Video']);
    expect(document.activeElement).toBe(opciones()[0]);
  });

  it('[W-RED-01] el menú «+» tiene exactamente dos menuitem: Imagen y Video', () => {
    montar();
    abrir();
    expect(opciones()).toHaveLength(2);
    expect(opciones().map((opcion) => opcion.textContent)).toEqual(['Imagen', 'Video']);
  });

  it('[W-MENU-08] con disabled el botón está deshabilitado y no abre', () => {
    montar(true);
    expect(boton().disabled).toBe(true);
    clic(boton());
    expect(boton().getAttribute('aria-expanded')).toBe('false');
    expect(menu()).toBeNull();
  });
});

describe('AttachMenu: teclado', () => {
  it('[W-MENU-03] ArrowDown y ArrowUp mueven el foco con vuelta', () => {
    montar();
    abrir();
    tecla('ArrowDown');
    expect(document.activeElement?.textContent).toBe('Video');
    tecla('ArrowDown');
    expect(document.activeElement?.textContent).toBe('Imagen');
    tecla('ArrowUp');
    expect(document.activeElement?.textContent).toBe('Video');
  });

  it('[W-MENU-04] Escape cierra, devuelve el foco al «+» y no llega a document', () => {
    montar();
    abrir();
    const alDocumento = vi.fn();
    document.addEventListener('keydown', alDocumento);
    tecla('Escape');
    document.removeEventListener('keydown', alDocumento);
    expect(menu()).toBeNull();
    expect(document.activeElement).toBe(boton());
    expect(alDocumento).not.toHaveBeenCalled();
  });

  it('[W-MENU-09] Tab cierra el menú', () => {
    montar();
    abrir();
    tecla('Tab');
    expect(menu()).toBeNull();
    expect(boton().getAttribute('aria-expanded')).toBe('false');
  });
});

describe('AttachMenu: clic fuera', () => {
  it('[W-MENU-05] un mousedown fuera cierra y uno dentro no', () => {
    montar();
    abrir();
    expect(opciones()).toHaveLength(2);
    presionar(document.body);
    expect(menu()).toBeNull();

    abrir();
    expect(opciones()).toHaveLength(2);
    presionar(opciones()[0] as HTMLElement);
    expect(menu()).not.toBeNull();
  });

  it('[W-MENU-10] dentro de un shadowRoot, un mousedown sobre una opción no cierra', () => {
    const sombra = host?.attachShadow({ mode: 'open' });
    const interior = document.createElement('div');
    sombra?.appendChild(interior);
    destino = interior;
    montar();
    abrir();
    expect(opciones()).toHaveLength(2);
    // El navegador redirige `target` al host del shadow root al llegar a document;
    // se simula en la captura para que solo composedPath() vea el contenedor.
    const redirigirAlHost = (evento: Event) => {
      Object.defineProperty(evento, 'target', { configurable: true, value: host });
    };
    document.addEventListener('mousedown', redirigirAlHost, true);
    presionar(opciones()[0] as HTMLElement);
    document.removeEventListener('mousedown', redirigirAlHost, true);
    expect(menu()).not.toBeNull();
  });
});

describe('AttachMenu: opciones y archivo', () => {
  it('[W-MENU-06] cada opción pone su accept, llama input.click y cierra', () => {
    const clicEntrada = vi.spyOn(HTMLInputElement.prototype, 'click').mockImplementation(() => undefined);
    montar();
    const casos: [string, string][] = [
      ['Imagen', 'image/jpeg,image/png,image/webp'],
      ['Video', 'video/mp4,video/quicktime'],
    ];
    casos.forEach(([etiqueta, accept], indice) => {
      abrir();
      expect(opciones()).toHaveLength(2);
      clic(opciones().find((opcion) => opcion.textContent === etiqueta) as HTMLElement);
      expect(entrada().accept).toBe(accept);
      expect(clicEntrada).toHaveBeenCalledTimes(indice + 1);
      expect(menu()).toBeNull();
      expect(document.activeElement).toBe(boton());
    });
  });

  it('[W-MENU-07] el change del input llama onFile con el archivo y vacía el input', () => {
    montar();
    const archivo = new File(['x'], 'foto.jpg', { type: 'image/jpeg' });
    Object.defineProperty(entrada(), 'files', { value: [archivo], configurable: true });
    act(() => {
      entrada().dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(onFile).toHaveBeenCalledWith(archivo);
    expect(entrada().value).toBe('');
  });
});
