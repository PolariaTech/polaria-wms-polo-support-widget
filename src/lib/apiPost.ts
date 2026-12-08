/**
 * apiPost.ts — POST JSON autenticado a la API de Polo. Si el servidor responde
 * 401 o 403, pide un token nuevo y repite una sola vez con el mismo cuerpo.
 */
import { getBackendConfig } from './backendConfig';
import { getValidToken, forceRefresh } from './authToken';
import { sha256Hex } from './bodyHash';
import { fetchWithTimeout } from './http';

function buildHeaders(token: string, hash: string): Record<string, string> {
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
    'x-amz-content-sha256': hash,
  };
}

export async function postJsonToApi(path: string, body: unknown): Promise<Response> {
  const { archivosBase } = getBackendConfig();
  if (archivosBase === null) throw new Error('api-sin-backend-polo');

  const bodyText = JSON.stringify(body);
  const hash = await sha256Hex(bodyText);
  const token = await getValidToken();
  const url = `${archivosBase}${path}`;
  const init = (currentToken: string): RequestInit => ({
    method: 'POST',
    headers: buildHeaders(currentToken, hash),
    body: bodyText,
  });

  const res = await fetchWithTimeout(url, init(token));
  if (res.status !== 401 && res.status !== 403) return res;

  const nuevoToken = await forceRefresh();
  return fetchWithTimeout(url, init(nuevoToken));
}
