import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { __resetTokenManagerForTests } from './lib/authToken';
import { initMateoWidget, unmountMateoWidget } from './embed';
import { isStreamingAvailable } from './lib/isStreamingAvailable';

const POLO_URL = 'https://api.polaria.tech/webhook/mateo-support';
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
});

describe('initMateoWidget — preferencia de streaming', () => {
  it('con streaming false el widget no usa streaming aunque el backend sea polo', () => {
    const handle = initMateoWidget({
      container,
      tokenFetcher: async () => ({ token: 'jwt-x', expiresIn: 300 }),
      backend: 'polo',
      messagesUrl: POLO_URL,
      streaming: false,
    });
    expect(isStreamingAvailable()).toBe(false);
    handle.unmount();
  });

  it('sin la opción streaming el widget usa streaming con backend polo', () => {
    const handle = initMateoWidget({
      container,
      tokenFetcher: async () => ({ token: 'jwt-x', expiresIn: 300 }),
      backend: 'polo',
      messagesUrl: POLO_URL,
    });
    expect(isStreamingAvailable()).toBe(true);
    handle.unmount();
  });
});
