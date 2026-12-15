import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App';
import { CONVERSATIONS_STORAGE_KEY } from '../lib/storage';
import { resetBackendConfig, resolveBackendConfig, setBackendConfig } from '../lib/backendConfig';
import { setLocale } from '../i18n';

const BORRADOR = 'borrador de prueba';
const CONVERSACION = 'Consulta de prueba';
const OTRA_CONVERSACION = 'Otra consulta de prueba';
const FOTO_PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);

interface SubidaPendiente {
  resolver: (clave: string) => void;
  rechazar: (error: Error) => void;
}

const { subirArchivo, enviarAlWebhook } = vi.hoisted(() => ({
  subirArchivo: vi.fn<() => Promise<string>>(),
  enviarAlWebhook: vi.fn(),
}));

vi.mock('../lib/archivos', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../lib/archivos')>()),
  uploadMediaFile: subirArchivo,
}));

vi.mock('../lib/messagesApi', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../lib/messagesApi')>()),
  sendToN8n: enviarAlWebhook,
}));

let raiz: Root | null = null;
let host: HTMLDivElement | null = null;
let subida: SubidaPendiente | null = null;

beforeEach(() => {
  setLocale('es');
  setBackendConfig(resolveBackendConfig({ backend: 'polo' }, undefined));
  subirArchivo.mockReset();
  enviarAlWebhook.mockReset();
  // La respuesta llega con retardo, como la red: si llegara en el mismo tick que la subida, React pintaría ambos cambios juntos.
  enviarAlWebhook.mockImplementation(() => esperar(20).then(() => ({ text: 'respuesta', isError: false })));
  subida = null;
  Object.defineProperty(URL, 'createObjectURL', { value: () => 'blob:prueba/foto', configurable: true, writable: true });
  Object.defineProperty(URL, 'revokeObjectURL', { value: () => undefined, configurable: true, writable: true });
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
  localStorage.clear();
  resetBackendConfig();
});

function esperar(milisegundos: number): Promise<void> {
  return new Promise((resolver) => setTimeout(resolver, milisegundos));
}

/** Deja correr los timers y las promesas pendientes (la ventana tarda 450 ms en desmontarse). */
async function avanzar(milisegundos: number): Promise<void> {
  await act(async () => {
    await esperar(milisegundos);
  });
}

function montarApp(): void {
  act(() => {
    raiz?.render(<App />);
  });
}

function sembrarConversaciones(titulos: string[]): void {
  const conversaciones = titulos.map((titulo, indice) => ({ id: `conv-${indice + 1}`, title: titulo, createdAt: 1, updatedAt: 1, messages: [] }));
  localStorage.setItem(CONVERSATIONS_STORAGE_KEY, JSON.stringify(conversaciones));
}

function botonPorEtiqueta(etiqueta: string): HTMLButtonElement | undefined {
  return Array.from(document.querySelectorAll<HTMLButtonElement>('button')).find((boton) => boton.getAttribute('aria-label') === etiqueta);
}

function botonDeTexto(texto: string): HTMLButtonElement | undefined {
  return Array.from(document.querySelectorAll<HTMLButtonElement>('button')).find((boton) => boton.textContent?.trim() === texto);
}

function campo(): HTMLTextAreaElement | null {
  return document.querySelector<HTMLTextAreaElement>('textarea');
}

/** Texto del campo; undefined si el campo no está en pantalla. */
function valorDelCampo(): string | undefined {
  return campo()?.value;
}

function abrirChat(): void {
  act(() => {
    document.querySelector<HTMLButtonElement>('#chat-button')?.click();
  });
}

function escribir(texto: string): void {
  const areaDeTexto = campo() as HTMLTextAreaElement;
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')?.set?.call(areaDeTexto, texto);
    areaDeTexto.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

function pulsarEnter(): void {
  act(() => {
    campo()?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  });
}

function pulsarEscape(): void {
  act(() => {
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  });
}

function minimizar(): void {
  act(() => {
    botonPorEtiqueta('Minimizar chat')?.click();
  });
}

async function minimizarYReabrir(): Promise<void> {
  minimizar();
  await avanzar(500);
  abrirChat();
}

function abrirHistorial(): void {
  act(() => {
    botonPorEtiqueta('Historial de conversaciones')?.click();
  });
}

/** Elige una fila del historial por su título: las filas no tienen aria-label; los botones de borrar sí. */
function elegirConversacion(titulo: string): void {
  act(() => {
    Array.from(document.querySelectorAll<HTMLButtonElement>('button'))
      .find((boton) => boton.getAttribute('aria-label') === null && boton.textContent?.includes(titulo))
      ?.click();
  });
}

function nuevaConversacion(): void {
  act(() => {
    botonDeTexto('Nueva conversación')?.click();
  });
}

/** Elige una foto PNG mínima por el selector del menú «+»; el campo de polo la valida y la deja seleccionada. */
async function elegirFoto(): Promise<void> {
  const entrada = document.querySelector<HTMLInputElement>('input[type="file"]') as HTMLInputElement;
  const foto = new File([FOTO_PNG], 'foto.png', { type: 'image/png' });
  Object.defineProperty(entrada, 'files', { value: [foto], configurable: true });
  await act(async () => {
    entrada.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await avanzar(20);
}

/** Tiene ficha de archivo si el chip muestra su botón «Quitar archivo». */
function hayFichaDeArchivo(): boolean {
  return botonPorEtiqueta('Quitar archivo') !== undefined;
}

function dejarSubidaPendiente(): void {
  subirArchivo.mockImplementation(() => new Promise<string>((resolver, rechazar) => {
    subida = { resolver, rechazar };
  }));
}

async function resolverSubida(): Promise<void> {
  subida?.resolver('media/clave-de-prueba');
  await esperar(50);
}

async function rechazarSubida(): Promise<void> {
  await act(async () => {
    subida?.rechazar(new Error('fallo de prueba'));
    await esperar(50);
  });
}

describe('borrador de polo que se conserva al minimizar o al abrir el historial', () => {
  it('[W-BOR-01] escribir, minimizar y reabrir: el campo tiene el texto', async () => {
    montarApp();
    abrirChat();
    escribir(BORRADOR);
    await minimizarYReabrir();
    expect(valorDelCampo()).toBe(BORRADOR);
  });

  it('[W-BOR-02] escribir, Escape y reabrir: el campo tiene el texto', async () => {
    montarApp();
    abrirChat();
    escribir(BORRADOR);
    pulsarEscape();
    await avanzar(500);
    abrirChat();
    expect(valorDelCampo()).toBe(BORRADOR);
  });

  it('[W-BOR-03] escribir, abrir el historial compacto y volver: el campo tiene el texto', () => {
    montarApp();
    abrirChat();
    escribir(BORRADOR);
    abrirHistorial();
    abrirHistorial();
    expect(valorDelCampo()).toBe(BORRADOR);
  });

  it('[W-BOR-09] con la conversación ya activa, elegir la misma en el historial conserva el texto', () => {
    sembrarConversaciones([CONVERSACION]);
    montarApp();
    abrirChat();
    abrirHistorial();
    elegirConversacion(CONVERSACION);
    escribir(BORRADOR);
    abrirHistorial();
    elegirConversacion(CONVERSACION);
    expect(valorDelCampo()).toBe(BORRADOR);
  });
});

describe('borrador de polo que se borra al cerrar, al enviar o al cambiar de conversación', () => {
  it('[W-BOR-04] CONTROL: escribir, cerrar con la X y reabrir: el campo está vacío', async () => {
    montarApp();
    abrirChat();
    escribir(BORRADOR);
    act(() => {
      botonPorEtiqueta('Cerrar chat')?.click();
    });
    await avanzar(500);
    abrirChat();
    expect(valorDelCampo()).toBe('');
  });

  it('[W-BOR-05] CONTROL: escribir, enviar con Enter, minimizar y reabrir: el campo está vacío', async () => {
    montarApp();
    abrirChat();
    escribir(BORRADOR);
    pulsarEnter();
    await avanzar(50);
    await minimizarYReabrir();
    expect(valorDelCampo()).toBe('');
  });

  it('[W-BOR-06] CONTROL: escribir, abrir el historial, Nueva conversación, minimizar y reabrir: vacío', async () => {
    montarApp();
    abrirChat();
    escribir(BORRADOR);
    abrirHistorial();
    nuevaConversacion();
    await minimizarYReabrir();
    expect(valorDelCampo()).toBe('');
  });

  it('[W-BOR-10] CONTROL: escribir, abrir el historial y elegir OTRA conversación: el campo está vacío', () => {
    sembrarConversaciones([CONVERSACION, OTRA_CONVERSACION]);
    montarApp();
    abrirChat();
    abrirHistorial();
    elegirConversacion(CONVERSACION);
    escribir(BORRADOR);
    abrirHistorial();
    elegirConversacion(OTRA_CONVERSACION);
    expect(valorDelCampo()).toBe('');
  });
});

describe('borrador de polo con archivo: el texto sigue al archivo hasta que sale', () => {
  it('[W-BOR-07] CONTROL: archivo con texto enviado mientras se minimiza, al reabrir el campo está vacío y sin ficha', async () => {
    montarApp();
    abrirChat();
    await elegirFoto();
    escribir(BORRADOR);
    dejarSubidaPendiente();
    pulsarEnter();
    await avanzar(20);
    minimizar();
    await avanzar(500);
    await resolverSubida();
    abrirChat();
    expect(valorDelCampo()).toBe('');
    expect(hayFichaDeArchivo()).toBe(false);
  });

  it('[W-BOR-08] CONTROL: la subida se rechaza mientras está minimizado, al reabrir siguen el texto y la ficha', async () => {
    montarApp();
    abrirChat();
    await elegirFoto();
    escribir(BORRADOR);
    dejarSubidaPendiente();
    pulsarEnter();
    await avanzar(20);
    minimizar();
    await avanzar(500);
    await rechazarSubida();
    abrirChat();
    expect(valorDelCampo()).toBe(BORRADOR);
    expect(hayFichaDeArchivo()).toBe(true);
  });

  it('[W-BOR-11] CONTROL n8n: escribir, minimizar y reabrir: el campo está vacío', async () => {
    setBackendConfig(resolveBackendConfig({ backend: 'n8n' }, undefined));
    montarApp();
    abrirChat();
    escribir(BORRADOR);
    await minimizarYReabrir();
    expect(valorDelCampo()).toBe('');
  });
});
