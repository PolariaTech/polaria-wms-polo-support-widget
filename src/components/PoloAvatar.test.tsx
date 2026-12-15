import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import isotipoInline from '../assets/isotipo-71.svg?inline';
import { ChatButton } from './ChatButton';
import { MessageBubble } from './MessageBubble';
import { TypingIndicator } from './TypingIndicator';
import { resetBackendConfig, resolveBackendConfig, setBackendConfig } from '../lib/backendConfig';
import { setLocale } from '../i18n';
import type { Message } from '../types';

const RUTA_ASSETS = join(process.cwd(), 'src', 'assets');
const HUELLA_ISOTIPO = '49403f6b84687f374aa7d37efd004a11941f2125ef501aee254095a55c766877';
const HUELLA_CALMA = 'a6bdfef5aee747937504a6a0f00a832068625ca2e1960c194acc9942474b5c7f';

function huella(nombre: string): string {
  return createHash('sha256').update(readFileSync(join(RUTA_ASSETS, nombre))).digest('hex');
}

const MENSAJE_IA: Message = { role: 'ai', type: 'text', content: 'Hola, en qué te ayudo.', timestamp: 1 };

let raiz: Root | null = null;
let host: HTMLDivElement | null = null;

beforeEach(() => {
  setLocale('es');
  setBackendConfig(resolveBackendConfig({ backend: 'polo', messagesUrl: 'https://api.polaria.tech/webhook/mateo-support' }, undefined));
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
});

function imagenesIsotipo(): HTMLImageElement[] {
  return Array.from(host?.querySelectorAll('img') ?? []).filter((img) => img.getAttribute('src') === isotipoInline);
}

describe('ilustraciones de Polo', () => {
  it('[W-RED-09] las copias de src/assets tienen la huella sha256 de los originales de maquetas', () => {
    expect(huella('isotipo-71.svg')).toBe(HUELLA_ISOTIPO);
    expect(huella('calma.svg')).toBe(HUELLA_CALMA);
    expect(HUELLA_ISOTIPO.startsWith('49403f6b')).toBe(true);
    expect(HUELLA_CALMA.startsWith('a6bdfef5')).toBe(true);
  });
});

describe('avatares de Polo con backend polo', () => {
  it('[W-RED-12] el botón flotante, el avatar del mensaje y el de la espera usan el isotipo', () => {
    act(() => {
      raiz?.render(<ChatButton onClick={vi.fn()} />);
    });
    expect(imagenesIsotipo()).toHaveLength(1);

    act(() => {
      raiz?.render(<MessageBubble message={MENSAJE_IA} />);
    });
    expect(imagenesIsotipo()).toHaveLength(1);

    act(() => {
      raiz?.render(<TypingIndicator />);
    });
    expect(imagenesIsotipo()).toHaveLength(1);
  });
});
