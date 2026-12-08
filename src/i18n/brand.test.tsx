import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';
import { MessagesArea } from '../components/MessagesArea';
import { resetBackendConfig, resolveBackendConfig, setBackendConfig } from '../lib/backendConfig';
import { setLocale, t } from './index';

function usarPolo(): void {
  setBackendConfig(resolveBackendConfig({ backend: 'polo' }, undefined));
}

function usarN8n(): void {
  setBackendConfig(resolveBackendConfig({ backend: 'n8n' }, undefined));
}

let raiz: Root | null = null;
let host: HTMLDivElement | null = null;

afterEach(() => {
  act(() => {
    raiz?.unmount();
  });
  host?.remove();
  raiz = null;
  host = null;
  resetBackendConfig();
  setLocale('es');
});

describe('marca según el backend', () => {
  it('[W-I18N-01] con polo, en español, greeting y typingSrText usan Polo', () => {
    usarPolo();
    setLocale('es');
    expect(t('greeting')).toBe('Hola, soy Polo. ¿En qué te puedo ayudar hoy?');
    expect(t('typingSrText')).toBe('Polo está escribiendo…');
  });

  it('[W-I18N-01] con polo, en inglés, greeting y typingSrText usan Polo', () => {
    usarPolo();
    setLocale('en');
    expect(t('greeting')).toBe("Hi, I'm Polo. How can I help you today?");
    expect(t('typingSrText')).toBe('Polo is typing…');
  });

  it('CONTROL con n8n, en español, greeting y typingSrText usan Mateo', () => {
    usarN8n();
    setLocale('es');
    expect(t('greeting')).toBe('Hola, soy Mateo. ¿En qué te puedo ayudar hoy?');
    expect(t('typingSrText')).toBe('Mateo está escribiendo…');
  });

  it('[W-I18N-03] headerTitle es Polo Support con polo y Mateo Support con n8n', () => {
    usarPolo();
    expect(t('headerTitle')).toBe('Polo Support');
    usarN8n();
    expect(t('headerTitle')).toBe('Mateo Support');
  });

  it('[W-I18N-04] el saludo que pinta MessagesArea dice Polo con polo', () => {
    usarPolo();
    setLocale('es');
    host = document.createElement('div');
    document.body.appendChild(host);
    raiz = createRoot(host);
    act(() => {
      raiz?.render(<MessagesArea messages={[]} isSending={false} onImageClick={() => {}} />);
    });
    expect(host.textContent).toContain('Hola, soy Polo');
  });
});

describe('textos con variables', () => {
  it('[W-I18N-05] interpola fileName, sizeMB y maxMB en español', () => {
    setLocale('es');
    const vars = { fileName: 'clip.mp4', sizeMB: 301, maxMB: 300 };
    expect(t('fileTooLarge', vars)).toBe('«clip.mp4» pesa 301 MB. El máximo para este tipo es 300 MB.');
    expect(t('fileTooLong', { fileName: 'clip.mp4' })).toBe('«clip.mp4» supera el máximo de 3 minutos.');
    expect(t('uploadProgressAria', { fileName: 'clip.mp4' })).toBe('Subiendo clip.mp4');
  });

  it('[W-RED-05] fileTypeNotAllowed pide imágenes y videos, sin audio, en es y en', () => {
    setLocale('es');
    expect(t('fileTypeNotAllowed', { fileName: 'a.pdf' })).toBe('No puedo recibir «a.pdf». Acepto imágenes y videos MP4 o MOV.');
    setLocale('en');
    expect(t('fileTypeNotAllowed', { fileName: 'a.pdf' })).toBe('I can\'t accept "a.pdf". I take images and MP4 or MOV videos.');
    setLocale('es');
  });
});
