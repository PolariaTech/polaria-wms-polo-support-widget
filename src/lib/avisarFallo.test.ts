import { afterEach, describe, expect, it, vi } from 'vitest';
import { avisarFallo } from './avisarFallo';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('avisarFallo', () => {
  it('el manejador escribe en console.warn el contexto con dos puntos y el motivo', () => {
    const espiaAviso = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const motivo = new Error('no hubo red');
    avisarFallo('[Prueba] no se pudo')(motivo);
    expect(espiaAviso).toHaveBeenCalledWith('[Prueba] no se pudo:', motivo);
  });
});
