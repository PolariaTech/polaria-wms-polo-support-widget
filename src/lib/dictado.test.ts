import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { crearReconocimiento, hayDictado } from './dictado';
import { instalarFakeSpeech, quitarFakeSpeech } from '../test/fakeSpeechRecognition';

function marcarBrave(): void {
  Object.defineProperty(navigator, 'brave', { value: {}, configurable: true });
}

afterEach(() => {
  quitarFakeSpeech();
  delete (navigator as { brave?: unknown }).brave;
});

describe('detección de la API de dictado', () => {
  beforeEach(() => {
    quitarFakeSpeech();
  });

  it('[W-DIC-01] sin ninguna API: hayDictado es false y crearReconocimiento devuelve null', () => {
    expect(hayDictado()).toBe(false);
    expect(crearReconocimiento('es-CO')).toBeNull();
  });

  it('[W-DIC-02] con la API pero con navigator.brave: false y null', () => {
    instalarFakeSpeech('SpeechRecognition', true);
    marcarBrave();
    expect(hayDictado()).toBe(false);
    expect(crearReconocimiento('es-CO')).toBeNull();
  });
});

describe('creación del reconocimiento', () => {
  beforeEach(() => {
    quitarFakeSpeech();
  });

  it('[W-DIC-03] con solo webkitSpeechRecognition crea uno con las propiedades exactas', () => {
    instalarFakeSpeech('webkitSpeechRecognition', false);
    expect(hayDictado()).toBe(true);
    const reconocimiento = crearReconocimiento('es-CO');
    expect(reconocimiento?.lang).toBe('es-CO');
    expect(reconocimiento?.continuous).toBe(true);
    expect(reconocimiento?.interimResults).toBe(true);
    expect(reconocimiento && 'unspokenPunctuation' in reconocimiento).toBe(false);
    expect(reconocimiento && 'processLocally' in reconocimiento).toBe(false);
  });

  it('[W-DIC-03] si la API trae unspokenPunctuation, la deja en true', () => {
    instalarFakeSpeech('webkitSpeechRecognition', true);
    const reconocimiento = crearReconocimiento('en-US');
    expect(reconocimiento?.lang).toBe('en-US');
    expect(reconocimiento?.unspokenPunctuation).toBe(true);
    expect(reconocimiento && 'processLocally' in reconocimiento).toBe(false);
  });
});
