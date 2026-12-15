/**
 * backendConfig.ts — Backend y URL de la ruta de mensajes en ejecución del widget.
 *
 * Por defecto todo queda como antes: backend `n8n` y la URL `N8N_WEBHOOK_URL`
 * de config.ts. El host puede fijar `backend` y `messagesUrl` al montar el
 * widget (ver embed.tsx); `archivosBase` es el origen de la URL cuando el
 * backend es `polo`.
 */
import { N8N_WEBHOOK_URL } from '../config';

export type Backend = 'n8n' | 'polo';

export interface BackendConfig {
  backend: Backend;
  messagesUrl: string;
  archivosBase: string | null;
}

export interface BackendOptions {
  backend?: string;
  messagesUrl?: string;
  n8nWebhookUrl?: string;
}

let current: BackendConfig | null = null;
let streamingPreference = true;

function resolveBackendName(value: string | undefined): Backend {
  if (value === undefined || value === '') return 'n8n';
  if (value === 'n8n' || value === 'polo') return value;
  console.warn('[Mateo] backend no reconocido; se usa n8n');
  return 'n8n';
}

export function isSafeBackendUrl(candidate: string): boolean {
  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return false;
  }
  if (parsed.protocol === 'https:') return true;
  return parsed.protocol === 'http:' && (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1');
}

function pickMessagesUrl(candidates: (string | undefined)[]): string {
  for (const candidate of candidates) {
    if (!candidate) continue;
    if (isSafeBackendUrl(candidate)) return candidate;
    console.warn('[Mateo] messagesUrl no válida; se ignora');
  }
  return N8N_WEBHOOK_URL;
}

export function resolveBackendConfig(options: BackendOptions, envBackend: string | undefined): BackendConfig {
  const backend = resolveBackendName(options.backend ?? envBackend);
  const messagesUrl = pickMessagesUrl([options.messagesUrl, options.n8nWebhookUrl]);
  const archivosBase = backend === 'polo' ? new URL(messagesUrl).origin : null;
  return { backend, messagesUrl, archivosBase };
}

export function getBackendConfig(): BackendConfig {
  return current ?? resolveBackendConfig({}, import.meta.env.VITE_BACKEND);
}

/** `true` cuando el widget habla con la API de Polo (rediseño visual solo en este modo). */
export function esPolo(): boolean {
  return getBackendConfig().backend === 'polo';
}

export function setBackendConfig(next: BackendConfig): void {
  current = next;
}

export function resetBackendConfig(): void {
  current = null;
  streamingPreference = true;
}

/** Preferencia del host: `false` desactiva el streaming; cualquier otro valor lo deja activo. */
export function setStreamingPreference(value: boolean | undefined): void {
  streamingPreference = value !== false;
}

export function getStreamingPreference(): boolean {
  return streamingPreference;
}
