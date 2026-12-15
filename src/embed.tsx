/**
 * embed.ts — API pública para embeber Mateo Support en un host (Polaria WMS).
 *
 * Build lib (IIFE): `window.MateoWidget` / ES: named exports.
 * El host puede llamar `configureTokenFetcher` antes de `init`/`mount`, o
 * pasar `tokenFetcher` en las opciones.
 */
import { StrictMode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import widgetStyles from './index.css?inline';
import swalStyles from './swalTheme.css?inline';
import App from './App';
import { ErrorBoundary } from './components/ErrorBoundary';
import {
  configureTokenFetcher,
  isTokenFetcherConfigured,
  onAuthError,
  resetTokenManager,
  type TokenAuthError,
  type TokenFetcher,
} from './lib/authToken';
import { setEmbedRuntimeConfig, resetEmbedRuntimeConfig } from './lib/embedConfig';
import {
  esPolo,
  resetBackendConfig,
  resolveBackendConfig,
  setBackendConfig,
  setStreamingPreference,
} from './lib/backendConfig';
import { registrarFuentePolo } from './lib/fuentePolo';
import { closeChatFromHost } from './lib/widgetHostBridge';
import { setLocale, type Locale } from './i18n';

export type {
  TokenFetcher,
  TokenFetchResult,
  TokenAuthError,
} from './lib/authToken';
export { configureTokenFetcher, onAuthError, isTokenFetcherConfigured, resetTokenManager } from './lib/authToken';

function ensureHostSwalStyles(): void {
  if (typeof document === 'undefined') return;
  let estiloSwal = document.getElementById('mateo-swal-theme') as HTMLStyleElement | null;
  if (!estiloSwal) {
    estiloSwal = document.createElement('style');
    estiloSwal.id = 'mateo-swal-theme';
    document.head.appendChild(estiloSwal);
  }
  estiloSwal.textContent = swalStyles;
}

export interface InitMateoWidgetOptions {
  container: HTMLElement;
  /** Emisor de JWT widget (n8n). Opcional si ya se llamó `configureTokenFetcher`. */
  tokenFetcher?: TokenFetcher;
  locale?: Locale;
  onAuthError?: (err: TokenAuthError) => void;
  /** Base REST conversaciones, ej. `/api/mateo/conversaciones`. */
  conversationApiBase?: string;
  /**
   * Bearer para REST conversaciones (sesión WMS / Supabase).
   * Si se omite, se reutiliza el JWT del widget (solo válido si el API lo acepta).
   */
  conversationTokenFetcher?: TokenFetcher;
  /** Backend del chat: `n8n` (por defecto) o `polo`. Si se omite, rige `VITE_BACKEND`. */
  backend?: 'n8n' | 'polo';
  /** URL de la ruta de mensajes que procesa los mensajes. Si se omite, rige la URL de n8n del ambiente. */
  messagesUrl?: string;
  /** Alias de `messagesUrl` que ya declara el host del WMS (n8nWebhookUrl). */
  n8nWebhookUrl?: string;
  /** Si es `false`, el widget no usa streaming aunque el backend sea Polo. Por defecto `true`. */
  streaming?: boolean;
}

export interface MateoWidgetHandle {
  unmount: () => void;
  close: () => void;
}

interface MountInstance {
  root: Root;
  host: HTMLElement;
  shadowRoot: ShadowRoot;
  unsubscribeAuth?: () => void;
}

let active: MountInstance | null = null;

function mountReactIntoShadow(container: HTMLElement): MountInstance {
  ensureHostSwalStyles();

  // Reutilizar shadow si el host ya lo tiene (re-mount)
  const shadowRoot =
    container.shadowRoot ?? container.attachShadow({ mode: 'open' });

  shadowRoot.innerHTML = '';

  const styleEl = document.createElement('style');
  styleEl.textContent = widgetStyles;
  shadowRoot.appendChild(styleEl);

  const reactMount = document.createElement('div');
  shadowRoot.appendChild(reactMount);

  const root = createRoot(reactMount);
  root.render(
    <StrictMode>
      <ErrorBoundary>
        <App />
      </ErrorBoundary>
    </StrictMode>,
  );

  return { root, host: container, shadowRoot };
}

/**
 * Monta el widget en `container` (Shadow DOM + Tailwind inline, ADR-0001).
 */
export function initMateoWidget(options: InitMateoWidgetOptions): MateoWidgetHandle {
  if (options.tokenFetcher) {
    configureTokenFetcher(options.tokenFetcher);
  } else if (!isTokenFetcherConfigured()) {
    throw new Error(
      'initMateoWidget: pasa tokenFetcher o llama configureTokenFetcher() antes.',
    );
  }

  if (options.locale) {
    setLocale(options.locale);
  }

  setBackendConfig(
    resolveBackendConfig(
      { backend: options.backend, messagesUrl: options.messagesUrl, n8nWebhookUrl: options.n8nWebhookUrl },
      import.meta.env.VITE_BACKEND,
    ),
  );
  setStreamingPreference(options.streaming);

  if (esPolo()) {
    registrarFuentePolo();
  }

  setEmbedRuntimeConfig({
    conversationApiBase: options.conversationApiBase ?? null,
    conversationTokenFetcher: options.conversationTokenFetcher ?? null,
    locale: options.locale ?? null,
  });

  if (active) {
    active.unsubscribeAuth?.();
    active.root.unmount();
    active = null;
  }

  const instance = mountReactIntoShadow(options.container);

  const hostAuth = options.onAuthError;
  const unsubscribeAuth = hostAuth
    ? onAuthError((err) => {
        closeChatFromHost();
        hostAuth(err);
      })
    : undefined;

  active = { ...instance, unsubscribeAuth };

  return {
    unmount: () => unmountMateoWidget(),
    close: () => closeMateoWidget(),
  };
}

/** Alias compatible con hosts que hacen configureTokenFetcher + mount. */
export function mount(
  container: HTMLElement,
  options?: Omit<InitMateoWidgetOptions, 'container' | 'tokenFetcher'> & {
    tokenFetcher?: TokenFetcher;
  },
): MateoWidgetHandle {
  return initMateoWidget({
    container,
    ...options,
  });
}

export function unmountMateoWidget(_container?: HTMLElement): void {
  closeChatFromHost();
  resetTokenManager();
  resetBackendConfig();
  if (!active) return;
  active.unsubscribeAuth?.();
  active.root.unmount();
  active.shadowRoot.innerHTML = '';
  active = null;
  resetEmbedRuntimeConfig();
}

export function closeMateoWidget(): void {
  closeChatFromHost();
}

export const MateoWidget = {
  init: initMateoWidget,
  mount,
  unmount: unmountMateoWidget,
  close: closeMateoWidget,
  configureTokenFetcher,
  onAuthError,
  resetAuth: resetTokenManager,
};

declare global {
  interface Window {
    MateoWidget?: typeof MateoWidget;
  }
}

if (typeof window !== 'undefined') {
  window.MateoWidget = MateoWidget;
}
