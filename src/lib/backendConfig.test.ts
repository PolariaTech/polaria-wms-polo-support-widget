import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  getBackendConfig,
  resetBackendConfig,
  resolveBackendConfig,
  setBackendConfig,
} from './backendConfig';
import { N8N_WEBHOOK_URL } from '../config';

const POLO_URL = 'https://api.polaria.tech/webhook/mateo-support';
const N8N_DEFAULT = { backend: 'n8n', messagesUrl: N8N_WEBHOOK_URL, archivosBase: null };
const WARN_BACKEND = '[Mateo] backend no reconocido; se usa n8n';
const WARN_URL = '[Mateo] messagesUrl no válida; se ignora';

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  resetBackendConfig();
  vi.restoreAllMocks();
});

describe('resolveBackendConfig y getBackendConfig — valores por defecto', () => {
  it('[W-CFG-01] sin opciones ni variable devuelve n8n, la URL por defecto y archivosBase null', () => {
    expect(resolveBackendConfig({}, undefined)).toEqual(N8N_DEFAULT);
  });

  it('[W-CFG-01] getBackendConfig sin set (tras resetBackendConfig) devuelve lo mismo', () => {
    resetBackendConfig();
    expect(getBackendConfig()).toEqual(N8N_DEFAULT);
  });

  it('una cadena vacía en la variable de ambiente cae a n8n sin avisar', () => {
    expect(resolveBackendConfig({}, '').backend).toBe('n8n');
    expect(vi.mocked(console.warn)).not.toHaveBeenCalled();
  });
});

describe('resolveBackendConfig — backend', () => {
  it('[W-CFG-02] backend polo con messagesUrl https devuelve archivosBase con el origen', () => {
    expect(resolveBackendConfig({ backend: 'polo', messagesUrl: POLO_URL }, undefined)).toEqual({
      backend: 'polo',
      messagesUrl: POLO_URL,
      archivosBase: 'https://api.polaria.tech',
    });
  });

  it('[W-CFG-03] la variable de ambiente polo se aplica si la opción no viene', () => {
    expect(resolveBackendConfig({}, 'polo').backend).toBe('polo');
  });

  it('[W-CFG-03] la opción n8n gana sobre la variable polo', () => {
    expect(resolveBackendConfig({ backend: 'n8n' }, 'polo').backend).toBe('n8n');
  });

  it('[W-CFG-04] un backend no reconocido cae a n8n y avisa una sola vez sin imprimir el valor', () => {
    expect(resolveBackendConfig({ backend: 'otro' }, undefined).backend).toBe('n8n');
    expect(vi.mocked(console.warn)).toHaveBeenCalledTimes(1);
    expect(vi.mocked(console.warn)).toHaveBeenCalledWith(WARN_BACKEND);
  });

  it('un backend en mayúsculas no es reconocido y cae a n8n', () => {
    expect(resolveBackendConfig({ backend: 'POLO', messagesUrl: POLO_URL }, undefined)).toEqual({
      backend: 'n8n',
      messagesUrl: POLO_URL,
      archivosBase: null,
    });
    expect(vi.mocked(console.warn)).toHaveBeenCalledWith(WARN_BACKEND);
  });
});

describe('resolveBackendConfig — messagesUrl', () => {
  it('[W-CFG-05] javascript: se ignora, usa la URL por defecto y avisa una vez', () => {
    const cfg = resolveBackendConfig({ messagesUrl: 'javascript:x' }, undefined);
    expect(cfg.messagesUrl).toBe(N8N_WEBHOOK_URL);
    expect(vi.mocked(console.warn)).toHaveBeenCalledTimes(1);
    expect(vi.mocked(console.warn)).toHaveBeenCalledWith(WARN_URL);
  });

  it('[W-CFG-05] http en un host que no es local se ignora, usa la URL por defecto y avisa una vez', () => {
    const cfg = resolveBackendConfig({ messagesUrl: 'http://evil.test/x' }, undefined);
    expect(cfg.messagesUrl).toBe(N8N_WEBHOOK_URL);
    expect(vi.mocked(console.warn)).toHaveBeenCalledTimes(1);
    expect(vi.mocked(console.warn)).toHaveBeenCalledWith(WARN_URL);
  });

  it('[W-CFG-05] http en localhost se usa tal cual y no avisa', () => {
    const local = 'http://localhost:3000/webhook/mateo-support';
    expect(resolveBackendConfig({ backend: 'polo', messagesUrl: local }, undefined).messagesUrl).toBe(
      local,
    );
    expect(vi.mocked(console.warn)).not.toHaveBeenCalled();
  });

  it('[W-CFG-05] una messagesUrl inválida usa el alias n8nWebhookUrl válido y avisa una vez', () => {
    const cfg = resolveBackendConfig(
      { messagesUrl: 'javascript:x', n8nWebhookUrl: POLO_URL },
      undefined,
    );
    expect(cfg.messagesUrl).toBe(POLO_URL);
    expect(vi.mocked(console.warn)).toHaveBeenCalledTimes(1);
    expect(vi.mocked(console.warn)).toHaveBeenCalledWith(WARN_URL);
  });

  it('[W-CFG-06] solo n8nWebhookUrl válida se usa', () => {
    expect(resolveBackendConfig({ n8nWebhookUrl: POLO_URL }, undefined).messagesUrl).toBe(POLO_URL);
  });

  it('[W-CFG-06] ambas válidas y distintas gana messagesUrl', () => {
    const otra = 'https://otro.polaria.tech/webhook/mateo-support';
    expect(
      resolveBackendConfig({ messagesUrl: POLO_URL, n8nWebhookUrl: otra }, undefined).messagesUrl,
    ).toBe(POLO_URL);
  });

  it('una URL larga con query se usa tal cual y archivosBase conserva solo el origen', () => {
    const larga = `${POLO_URL}?sesion=${'a'.repeat(500)}`;
    const cfg = resolveBackendConfig({ backend: 'polo', messagesUrl: larga }, undefined);
    expect(cfg.messagesUrl).toBe(larga);
    expect(cfg.archivosBase).toBe('https://api.polaria.tech');
  });
});

describe('setBackendConfig y getBackendConfig', () => {
  it('getBackendConfig devuelve lo que se fijó con setBackendConfig', () => {
    const cfg = resolveBackendConfig({ backend: 'polo', messagesUrl: POLO_URL }, undefined);
    setBackendConfig(cfg);
    expect(getBackendConfig()).toEqual(cfg);
  });
});
