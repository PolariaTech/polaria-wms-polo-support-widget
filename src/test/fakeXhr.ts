/**
 * fakeXhr.ts — Doble de XMLHttpRequest para pruebas. Registra lo que recibe y
 * deja disparar los eventos a mano. Solo lo usan las pruebas; no lo importa
 * ningún módulo de producción.
 */

type EventoDeProgreso = { lengthComputable: boolean; loaded: number; total: number };

export class FakeXhr {
  static instances: FakeXhr[] = [];

  method = '';
  url = '';
  body: FormData | null = null;
  headers: Record<string, string> = {};
  status = 0;
  abortado = false;
  upload: { onprogress: ((event: EventoDeProgreso) => void) | null } = { onprogress: null };
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  ontimeout: (() => void) | null = null;
  onabort: (() => void) | null = null;

  constructor() {
    FakeXhr.instances.push(this);
  }

  open(method: string, url: string): void {
    this.method = method;
    this.url = url;
  }

  send(body: FormData): void {
    this.body = body;
  }

  setRequestHeader(name: string, value: string): void {
    this.headers[name] = value;
  }

  abort(): void {
    this.abortado = true;
    this.onabort?.();
  }

  emitProgress(loaded: number, total: number, lengthComputable = true): void {
    this.upload.onprogress?.({ lengthComputable, loaded, total });
  }

  finish(status: number): void {
    this.status = status;
    this.onload?.();
  }
}
