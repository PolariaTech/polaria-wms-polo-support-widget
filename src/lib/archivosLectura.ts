/**
 * archivosLectura.ts — Resuelve la URL de lectura de un archivo guardado en S3.
 *
 * Orden: vista previa local (blob del archivo recién adjuntado), caché de la
 * URL firmada (vigente 240 s, menos que la firma de S3), y si no hay nada, una
 * petición a la API. Dos llamadas simultáneas con la misma clave comparten la
 * misma petición. Nunca lanza: los fallos salen como `estado: 'error'`.
 */
import { postJsonToApi } from './apiPost';
import { isSafeWebhookUrl } from './backendConfig';

export type FileLookup = { estado: 'listo'; url: string } | { estado: 'vencido' } | { estado: 'error' };

const CACHE_TTL_MS = 240_000;

const localPreviews = new Map<string, string>();
const urlCache = new Map<string, { url: string; expiresAt: number }>();
const inFlight = new Map<string, Promise<FileLookup>>();

export function rememberLocalPreview(key: string, localUrl: string): void {
  localPreviews.set(key, localUrl);
}

export function __resetFileCacheForTests(): void {
  localPreviews.clear();
  urlCache.clear();
  inFlight.clear();
}

function urlFromBody(data: unknown): unknown {
  if (typeof data !== 'object' || data === null) return undefined;
  return (data as Record<string, unknown>).url;
}

async function fetchFileUrl(key: string): Promise<FileLookup> {
  try {
    const res = await postJsonToApi('/archivos/lectura', { key });
    if (res.status === 404) return { estado: 'vencido' };
    if (res.status !== 200) return { estado: 'error' };
    const url = urlFromBody((await res.json()) as unknown);
    if (typeof url !== 'string' || !isSafeWebhookUrl(url)) return { estado: 'error' };
    urlCache.set(key, { url, expiresAt: Date.now() + CACHE_TTL_MS });
    return { estado: 'listo', url };
  } catch {
    return { estado: 'error' };
  }
}

export async function resolveFileUrl(key: string): Promise<FileLookup> {
  const preview = localPreviews.get(key);
  if (preview !== undefined) return { estado: 'listo', url: preview };

  const cached = urlCache.get(key);
  if (cached !== undefined && Date.now() < cached.expiresAt) return { estado: 'listo', url: cached.url };

  const pending = inFlight.get(key);
  if (pending !== undefined) return pending;

  const request = fetchFileUrl(key).finally(() => inFlight.delete(key));
  inFlight.set(key, request);
  return request;
}
