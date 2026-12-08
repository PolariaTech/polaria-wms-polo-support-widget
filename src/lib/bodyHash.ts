/**
 * bodyHash.ts — Huella SHA-256 (hex en minúsculas) del cuerpo exacto de una
 * petición. Se envía en la cabecera `x-amz-content-sha256` que la API de Polo
 * espera para firmar la subida de archivos.
 */

export async function sha256Hex(body: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(body));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}
