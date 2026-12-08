import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

interface FuenteCreada {
  nombre: string;
  origen: unknown;
  opciones: unknown;
}

const creadas: FuenteCreada[] = [];
const agregar = vi.fn();
let fallar = false;

class FontFaceEspia {
  constructor(nombre: string, origen: unknown, opciones: unknown) {
    if (fallar) throw new Error('FontFace no disponible');
    creadas.push({ nombre, origen, opciones });
  }
}

let registrar: () => Promise<void>;

beforeEach(async () => {
  vi.resetModules();
  creadas.length = 0;
  agregar.mockClear();
  fallar = false;
  vi.stubGlobal('FontFace', FontFaceEspia);
  Object.defineProperty(document, 'fonts', { value: { add: agregar }, configurable: true });
  ({ registrarFuentePolo: registrar } = await import('./fuentePolo'));
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  Reflect.deleteProperty(document, 'fonts');
});

describe('registrarFuentePolo', () => {
  it('[W-RED-06] dos llamadas registran una sola fuente «Polo Inter» con pesos 100 a 900', async () => {
    await registrar();
    await registrar();

    expect(creadas).toHaveLength(1);
    expect(creadas[0]).toMatchObject({ nombre: 'Polo Inter', opciones: { weight: '100 900' } });
    expect(agregar).toHaveBeenCalledTimes(1);
  });

  it('los bytes registrados son un WOFF2 real (cabecera wOF2)', async () => {
    await registrar();

    const origen = creadas[0]?.origen;
    expect(origen).toBeInstanceOf(ArrayBuffer);
    expect(new TextDecoder().decode((origen as ArrayBuffer).slice(0, 4))).toBe('wOF2');
  });

  it('[W-RED-07] si FontFace lanza, la promesa resuelve y se avisa con console.warn', async () => {
    fallar = true;
    const aviso = vi.spyOn(console, 'warn').mockImplementation(() => {});

    await expect(registrar()).resolves.toBeUndefined();
    expect(aviso).toHaveBeenCalledTimes(1);
  });

  it('tras un fallo, la siguiente llamada vuelve a intentar el registro', async () => {
    fallar = true;
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    await registrar();

    fallar = false;
    await registrar();

    expect(creadas).toHaveLength(1);
  });
});
