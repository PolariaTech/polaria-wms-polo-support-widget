import { describe, expect, it } from 'vitest';
import { sha256Hex } from './bodyHash';

describe('sha256Hex', () => {
  it('[W-HASH-01] calcula el SHA-256 hexadecimal en minúsculas del cuerpo', async () => {
    expect(await sha256Hex('')).toBe('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
    expect(await sha256Hex('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  });

  it('[W-HASH-01] usa UTF-8: el texto con ñ da 64 caracteres hex y es distinto del texto sin ñ', async () => {
    const conEne = await sha256Hex('añb');
    expect(conEne).toMatch(/^[0-9a-f]{64}$/);
    expect(conEne).not.toBe(await sha256Hex('anb'));
  });
});
