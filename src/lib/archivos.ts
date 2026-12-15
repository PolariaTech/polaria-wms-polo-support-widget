/**
 * archivos.ts — Subida de imagen y video a S3 con firma de la API de Polo.
 *
 * La API firma la subida (POST /files/sign-upload) y el navegador envía el archivo
 * directo a S3 con un formulario POST. Los errores salen siempre como
 * `upload-failed` para no mostrar al usuario textos crudos del servidor.
 */
import { postJsonToApi } from './apiPost';
import { isSafeBackendUrl } from './backendConfig';

export interface UploadSignature {
  key: string;
  url: string;
  fields: Record<string, string>;
  expiresIn: number;
}

const DEFAULT_EXPIRES_IN_SECONDS = 300;

function uploadFailed(): Error {
  return new Error('upload-failed');
}

function abortError(): DOMException {
  return new DOMException('Subida cancelada', 'AbortError');
}

function isStringRecord(value: unknown): value is Record<string, string> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  return Object.values(value).every((item) => typeof item === 'string');
}

/** Valida la respuesta de la API antes de usarla: cualquier cosa fuera de forma es `upload-failed`. */
function parseSignature(data: unknown): UploadSignature {
  if (typeof data !== 'object' || data === null) throw uploadFailed();
  const raw = data as Record<string, unknown>;
  const { key, url, fields } = raw;
  const expiresIn = raw.expires_in === undefined ? DEFAULT_EXPIRES_IN_SECONDS : raw.expires_in;
  if (typeof key !== 'string' || key === '') throw uploadFailed();
  if (typeof url !== 'string' || !isSafeBackendUrl(url)) throw uploadFailed();
  if (!isStringRecord(fields)) throw uploadFailed();
  if (typeof expiresIn !== 'number') throw uploadFailed();
  return { key, url, fields, expiresIn };
}

export async function requestSignature(args: {
  conversationId: string;
  contentType: string;
  sizeBytes: number;
}): Promise<UploadSignature> {
  let res: Response;
  try {
    res = await postJsonToApi('/files/sign-upload', {
      conversation_id: args.conversationId,
      content_type: args.contentType,
      size_bytes: args.sizeBytes,
    });
  } catch {
    throw uploadFailed();
  }
  if (!res.ok) throw uploadFailed();
  let data: unknown;
  try {
    data = await res.json();
  } catch {
    throw uploadFailed();
  }
  return parseSignature(data);
}

function buildForm(signature: UploadSignature, file: Blob): FormData {
  const formData = new FormData();
  for (const [name, value] of Object.entries(signature.fields)) formData.append(name, value);
  formData.append('file', file);
  return formData;
}

export function uploadToStorage(args: {
  signature: UploadSignature;
  file: Blob;
  onProgress?: (fraction: number) => void;
  signal?: AbortSignal;
}): Promise<void> {
  const { signature, file, onProgress, signal } = args;
  return new Promise<void>((resolve, reject) => {
    if (signal?.aborted) {
      reject(abortError());
      return;
    }
    const xhr = new XMLHttpRequest();
    const alAbortar = (): void => xhr.abort();
    const terminar = (): void => signal?.removeEventListener('abort', alAbortar);

    xhr.open('POST', signature.url);
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress?.(event.loaded / event.total);
    };
    xhr.onload = () => {
      terminar();
      if (xhr.status >= 200 && xhr.status < 300) resolve();
      else reject(uploadFailed());
    };
    xhr.onerror = () => {
      terminar();
      reject(uploadFailed());
    };
    xhr.ontimeout = () => {
      terminar();
      reject(uploadFailed());
    };
    xhr.onabort = () => {
      terminar();
      reject(abortError());
    };
    signal?.addEventListener('abort', alAbortar, { once: true });
    xhr.send(buildForm(signature, file));
  });
}

export async function uploadMediaFile(args: {
  file: Blob;
  contentType: string;
  conversationId: string;
  onProgress?: (fraction: number) => void;
  signal?: AbortSignal;
}): Promise<string> {
  args.signal?.throwIfAborted();
  const signature = await requestSignature({
    conversationId: args.conversationId,
    contentType: args.contentType,
    sizeBytes: args.file.size,
  });
  await uploadToStorage({ signature, file: args.file, onProgress: args.onProgress, signal: args.signal });
  return signature.key;
}
