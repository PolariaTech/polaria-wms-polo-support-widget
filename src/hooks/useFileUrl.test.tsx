import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useFileUrl, type FileUrlLookup } from './useFileUrl';
import { resolveFileUrl } from '../lib/archivosLectura';

vi.mock('../lib/archivosLectura', () => ({
  resolveFileUrl: vi.fn(),
}));

let raiz: Root | null = null;
let host: HTMLDivElement | null = null;
let lookupActual: FileUrlLookup | null = null;

beforeEach(() => {
  host = document.createElement('div');
  document.body.appendChild(host);
  raiz = createRoot(host);
});

afterEach(() => {
  act(() => {
    raiz?.unmount();
  });
  raiz = null;
  host?.remove();
  host = null;
  lookupActual = null;
  vi.clearAllMocks();
});

function Harness({ content }: { content: string }) {
  lookupActual = useFileUrl(content).lookup;
  return null;
}

function montar(content: string): void {
  act(() => {
    raiz?.render(<Harness content={content} />);
  });
}

describe('useFileUrl con una clave que no se puede resolver', () => {
  it('si resolveFileUrl rechaza, el lookup queda en error y no se queda cargando', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.mocked(resolveFileUrl).mockRejectedValueOnce(new Error('red caída'));
    montar('media/foto.jpg');
    await act(async () => {
      await new Promise((resolver) => setTimeout(resolver, 0));
    });
    expect(lookupActual).toEqual({ estado: 'error' });
  });
});
