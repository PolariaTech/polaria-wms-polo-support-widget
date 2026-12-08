import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useMediaPicker } from './useMediaPicker';
import { showMediaRejection } from '../lib/alerts';
import { pickMediaFile } from '../lib/selectedMedia';
import type { SelectedMedia } from '../types';

vi.mock('../lib/alerts', () => ({
  confirmDestructiveAction: vi.fn(),
  showMediaRejection: vi.fn(),
}));

vi.mock('../lib/selectedMedia', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../lib/selectedMedia')>()),
  pickMediaFile: vi.fn(),
}));

type Picker = ReturnType<typeof useMediaPicker>;

let raiz: Root | null = null;
let host: HTMLDivElement | null = null;
let picker: Picker | null = null;

beforeEach(() => {
  picker = null;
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
  vi.clearAllMocks();
});

function Harness({ selected, onSelected }: { selected: SelectedMedia | null; onSelected: (media: SelectedMedia) => void }) {
  picker = useMediaPicker({ selected, onSelected, isSending: false });
  return null;
}

function montar(onSelected: (media: SelectedMedia) => void): void {
  act(() => {
    raiz?.render(<Harness selected={null} onSelected={onSelected} />);
  });
}

describe('selección de archivo con error al leerlo', () => {
  it('[W-SEL-11] si leer el archivo falla, avisa con el motivo, conserva la selección y pickFile no rechaza', async () => {
    vi.mocked(pickMediaFile).mockRejectedValue(new Error('lectura fallida'));
    const onSelected = vi.fn();
    montar(onSelected);
    const archivo = new File([new Uint8Array(10)], 'nota.pdf', { type: 'application/pdf' });
    let rechazo: unknown = null;
    await act(async () => {
      await picker?.pickFile(archivo).catch((motivo: unknown) => {
        rechazo = motivo;
      });
    });
    expect(rechazo).toBeNull();
    expect(showMediaRejection).toHaveBeenCalledWith({
      reason: 'mismatch',
      fileName: 'nota.pdf',
      sizeBytes: 10,
      maxBytes: null,
    });
    expect(onSelected).not.toHaveBeenCalled();
  });
});
