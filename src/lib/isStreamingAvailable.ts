import { getBackendConfig, getStreamingPreference } from './backendConfig';

/** `true` si el widget puede pedir la respuesta en streaming: backend polo, preferencia activa y APIs del navegador. */
export function isStreamingAvailable(): boolean {
  return (
    getBackendConfig().backend === 'polo' &&
    getStreamingPreference() &&
    typeof ReadableStream !== 'undefined' &&
    typeof TextDecoder !== 'undefined'
  );
}
