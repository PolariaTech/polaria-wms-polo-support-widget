import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  __resetTokenManagerForTests,
  configureTokenFetcher,
  getValidToken,
} from './lib/authToken';
import { initMateoWidget, mount, unmountMateoWidget } from './embed';
import { getBackendConfig } from './lib/backendConfig';

const POLO_URL = 'https://api.polaria.tech/webhook/mateo-support';
let container: HTMLElement;

function prepararContenedorBackend(): void {
  beforeEach(() => {
    __resetTokenManagerForTests();
    container = document.createElement('div');
    document.body.appendChild(container);
  });

  afterEach(() => {
    unmountMateoWidget();
    __resetTokenManagerForTests();
    container.remove();
    vi.restoreAllMocks();
  });
}

describe('initMateoWidget — POL-137 identificación segura', () => {
  let container: HTMLElement;

  beforeEach(() => {
    __resetTokenManagerForTests();
    container = document.createElement('div');
    document.body.appendChild(container);
  });

  afterEach(() => {
    unmountMateoWidget();
    __resetTokenManagerForTests();
    container.remove();
    vi.restoreAllMocks();
  });

  it('lanza error si no hay tokenFetcher ni configureTokenFetcher previo', () => {
    expect(() => initMateoWidget({ container })).toThrow(
      /tokenFetcher|configureTokenFetcher/,
    );
  });

  it('monta correctamente si antes se llamó configureTokenFetcher', () => {
    configureTokenFetcher(async () => ({ token: 'jwt-test', expiresIn: 300 }));

    const handle = initMateoWidget({ container });

    expect(handle).toMatchObject({
      unmount: expect.any(Function),
      close: expect.any(Function),
    });
    expect(container.shadowRoot).toBeTruthy();
  });

  it('monta correctamente si se pasa tokenFetcher en opciones', () => {
    const handle = initMateoWidget({
      container,
      tokenFetcher: async () => ({ token: 'jwt-options', expiresIn: 300 }),
    });

    expect(handle).toMatchObject({
      unmount: expect.any(Function),
      close: expect.any(Function),
    });
    expect(container.shadowRoot).toBeTruthy();
  });

  it('limpia el JWT en memoria al desmontar (cierre de sesión del host)', async () => {
    configureTokenFetcher(async () => ({ token: 'jwt-session', expiresIn: 300 }));
    initMateoWidget({ container });

    await expect(getValidToken()).resolves.toBe('jwt-session');

    unmountMateoWidget();

    await expect(getValidToken()).rejects.toMatchObject({
      name: 'TokenAuthError',
    });
  });
});

describe('initMateoWidget — backend en ejecución: configuración', () => {
  prepararContenedorBackend();

  it('[W-CFG-08] fija el backend polo y su messagesUrl al montar', () => {
    initMateoWidget({
      container,
      tokenFetcher: async () => ({ token: 'jwt-x', expiresIn: 300 }),
      backend: 'polo',
      messagesUrl: POLO_URL,
    });

    expect(getBackendConfig()).toEqual({
      backend: 'polo',
      messagesUrl: POLO_URL,
      archivosBase: 'https://api.polaria.tech',
    });
  });

  it('[W-CFG-09] sin backend ni messagesUrl queda n8n y sin archivosBase', () => {
    initMateoWidget({
      container,
      tokenFetcher: async () => ({ token: 'jwt-x', expiresIn: 300 }),
    });

    expect(getBackendConfig().backend).toBe('n8n');
    expect(getBackendConfig().archivosBase).toBeNull();
  });
});

describe('initMateoWidget — backend en ejecución: desmontaje y mount', () => {
  prepararContenedorBackend();

  it('[W-CFG-10] tras unmountMateoWidget vuelve a n8n aunque se hubiera montado con polo', () => {
    initMateoWidget({
      container,
      tokenFetcher: async () => ({ token: 'jwt-x', expiresIn: 300 }),
      backend: 'polo',
      messagesUrl: POLO_URL,
    });

    unmountMateoWidget();

    expect(getBackendConfig().backend).toBe('n8n');
    expect(getBackendConfig().archivosBase).toBeNull();
  });

  it('[W-CFG-11] la función mount también fija el backend polo', () => {
    mount(container, {
      tokenFetcher: async () => ({ token: 'jwt-x', expiresIn: 300 }),
      backend: 'polo',
      messagesUrl: POLO_URL,
    });

    expect(getBackendConfig().backend).toBe('polo');
  });
});
