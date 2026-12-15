import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const POLO_URL = 'https://api.polaria.tech/webhook/mateo-support';
const creadas: string[] = [];

class FontFaceEspia {
  constructor(nombre: string) {
    creadas.push(nombre);
  }
}

let embed: typeof import('./embed');
let container: HTMLElement;

beforeEach(async () => {
  vi.resetModules();
  creadas.length = 0;
  vi.stubGlobal('FontFace', FontFaceEspia);
  Object.defineProperty(document, 'fonts', { value: { add: vi.fn() }, configurable: true });
  embed = await import('./embed');
  container = document.createElement('div');
  document.body.appendChild(container);
});

afterEach(() => {
  embed.unmountMateoWidget();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(document, 'fonts');
  container.remove();
});

function montar(backend: 'polo' | 'n8n'): void {
  embed.initMateoWidget({
    container,
    tokenFetcher: async () => ({ token: 'dummy-jwt-fuente', expiresIn: 300 }),
    backend,
    messagesUrl: backend === 'polo' ? POLO_URL : undefined,
  });
}

describe('initMateoWidget — fuente de Polo', () => {
  it('[W-RED-08] con backend polo registra la fuente al montar', () => {
    montar('polo');

    expect(creadas).toEqual(['Polo Inter']);
  });

  it('con backend n8n no registra la fuente', () => {
    montar('n8n');

    expect(creadas).toEqual([]);
  });
});
