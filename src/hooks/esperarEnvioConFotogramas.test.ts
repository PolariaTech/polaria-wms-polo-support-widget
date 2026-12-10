import { describe, expect, it } from 'vitest';
import { esperarEnvioConFotogramas } from './esperarEnvioConFotogramas';

describe('esperarEnvioConFotogramas', () => {
  it('resuelve cuando el envío termina y ejecuta los fotogramas pendientes', async () => {
    const fotogramas = new Map<number, FrameRequestCallback>();
    let llamadas = 0;
    fotogramas.set(1, () => {
      llamadas += 1;
    });
    const envio = new Promise<void>((resolve) => setTimeout(resolve, 5));

    await esperarEnvioConFotogramas(fotogramas, envio);

    expect(llamadas).toBe(1);
    expect(fotogramas.size).toBe(0);
  });

  it('relanza el error real del envío en vez de agotar las vueltas', async () => {
    const envio = Promise.reject(new Error('fallo de red simulado'));

    await expect(esperarEnvioConFotogramas(new Map(), envio)).rejects.toThrow('fallo de red simulado');
  }, 15000);

  it('lanza el error de vueltas agotadas si el envío nunca termina', async () => {
    const envio = new Promise<void>(() => undefined);

    await expect(esperarEnvioConFotogramas(new Map(), envio)).rejects.toThrow('el envío no terminó');
  }, 15000);
});
