import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  resetBackendConfig,
  resolveBackendConfig,
  setBackendConfig,
  setStreamingPreference,
} from './backendConfig';
import { isStreamingAvailable } from './isStreamingAvailable';

const POLO_URL = 'https://api.polaria.tech/webhook/mateo-support';

function montarPolo(): void {
  setBackendConfig(resolveBackendConfig({ backend: 'polo', messagesUrl: POLO_URL }, undefined));
}

function montarN8n(): void {
  setBackendConfig(resolveBackendConfig({}, undefined));
}

afterEach(() => {
  resetBackendConfig();
  vi.unstubAllGlobals();
});

describe('isStreamingAvailable', () => {
  it('con backend n8n devuelve false', () => {
    montarN8n();
    expect(isStreamingAvailable()).toBe(false);
  });

  it('con polo y la preferencia de streaming desactivada devuelve false', () => {
    montarPolo();
    setStreamingPreference(false);
    expect(isStreamingAvailable()).toBe(false);
  });

  it('con polo por defecto devuelve true', () => {
    montarPolo();
    expect(isStreamingAvailable()).toBe(true);
  });

  it('con polo pero sin ReadableStream devuelve false', () => {
    montarPolo();
    vi.stubGlobal('ReadableStream', undefined);
    expect(isStreamingAvailable()).toBe(false);
  });

  it('tras resetBackendConfig la preferencia vuelve a true', () => {
    montarPolo();
    setStreamingPreference(false);
    resetBackendConfig();
    montarPolo();
    expect(isStreamingAvailable()).toBe(true);
  });
});
