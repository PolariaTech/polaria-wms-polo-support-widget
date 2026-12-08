import { afterEach, describe, expect, it } from 'vitest';
import { setLocale, t } from './index';

const TEXTOS_ES = {
  dictationStart: 'Dictar mensaje',
  dictationListening: 'Escuchando',
  dictationDone: 'Listo',
  dictationCancel: 'Cancelar dictado',
  dictationNoMic: 'No encontré un micrófono.',
  dictationNothing: 'No escuché nada. Inténtalo de nuevo.',
  dictationFailed: 'No pude dictar. Inténtalo de nuevo o escribe tu mensaje.',
};

const TEXTOS_EN = {
  dictationStart: 'Dictate message',
  dictationListening: 'Listening',
  dictationDone: 'Done',
  dictationCancel: 'Cancel dictation',
  dictationNoMic: "I couldn't find a microphone.",
  dictationNothing: 'I didn\'t hear anything. Try again.',
  dictationFailed: "I couldn't transcribe. Try again or type your message.",
};

afterEach(() => {
  setLocale('es');
});

describe('textos del dictado', () => {
  it('[W-DIC-24] los siete textos nuevos están en español', () => {
    setLocale('es');
    for (const [clave, texto] of Object.entries(TEXTOS_ES)) {
      expect(t(clave as keyof typeof TEXTOS_ES)).toBe(texto);
    }
  });

  it('[W-DIC-24] los siete textos nuevos están en inglés', () => {
    setLocale('en');
    for (const [clave, texto] of Object.entries(TEXTOS_EN)) {
      expect(t(clave as keyof typeof TEXTOS_EN)).toBe(texto);
    }
  });
});
