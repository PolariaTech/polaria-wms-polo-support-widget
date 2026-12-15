import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useMediaSend } from './useMediaSend';
import { uploadMediaFile } from '../lib/archivos';
import { rememberLocalPreview } from '../lib/archivosLectura';
import { uploadToCloudinary } from '../lib/cloudinary';
import { sendToN8n } from '../lib/messagesApi';
import { t } from '../i18n';
import type { SelectedMedia } from '../types';

vi.mock('../lib/archivos', () => ({ uploadMediaFile: vi.fn() }));
vi.mock('../lib/archivosLectura', () => ({ rememberLocalPreview: vi.fn() }));
vi.mock('../lib/cloudinary', () => ({ uploadToCloudinary: vi.fn() }));
vi.mock('../lib/messagesApi', async () => {
  const actual = await vi.importActual<typeof import('../lib/messagesApi')>('../lib/messagesApi');
  return { ...actual, sendToN8n: vi.fn() };
});

const REMOTE_CONV_ID = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';
const REMOTE_MESSAGE_ID = '0053d141-8a76-4ae5-9c12-01135a1b2c3d';
const KEY = 'media/u1/c1/6a3d0c3e-1f1e-4d3b-8f0a-0f6a5d9b7e02.mp4';

const VIDEO: SelectedMedia = {
  file: new File([new Uint8Array(12)], 'clip.mp4', { type: 'video/mp4' }),
  tipo: 'video',
  contentType: 'video/mp4',
  name: 'clip.mp4',
  previewUrl: 'blob:http://localhost/preview-1',
};

const IMAGEN: SelectedMedia = {
  file: new File([new Uint8Array(12)], 'foto.png', { type: 'image/png' }),
  tipo: 'image',
  contentType: 'image/png',
  name: 'foto.png',
  previewUrl: 'blob:http://localhost/preview-1',
};

// Orden de las llamadas a los mocks; cada mock empuja su nombre aquí.
const orden: string[] = [];

let raiz: Root | null = null;
let host: HTMLDivElement | null = null;

beforeEach(() => {
  vi.resetAllMocks();
  orden.length = 0;
  vi.stubGlobal('navigator', { onLine: true });
  host = document.createElement('div');
  document.body.appendChild(host);
  raiz = createRoot(host);
  vi.mocked(uploadMediaFile).mockImplementation(async () => {
    orden.push('upload');
    return KEY;
  });
  vi.mocked(rememberLocalPreview).mockImplementation(() => {
    orden.push('preview');
  });
  vi.mocked(sendToN8n).mockImplementation(async () => {
    orden.push('send');
    return { text: 'recibí el video', isError: false };
  });
});

afterEach(() => {
  act(() => {
    raiz?.unmount();
  });
  host?.remove();
  raiz = null;
  host = null;
  vi.unstubAllGlobals();
});

function montarHook() {
  const addMessage = vi.fn((...args: unknown[]) => {
    orden.push(args[1] === 'user' ? 'addUser' : 'addAi');
  });
  const ensureConversation = vi.fn(() => 'conv_local');
  const resolveConversationIdForN8n = vi.fn(async () => {
    orden.push('resolve');
    return REMOTE_CONV_ID;
  });
  const persistUserMessageForN8n = vi.fn(async () => {
    orden.push('persist');
    return REMOTE_MESSAGE_ID;
  });
  let api: ReturnType<typeof useMediaSend> | null = null;

  function Probe() {
    api = useMediaSend({
      ensureConversation,
      resolveConversationIdForN8n,
      persistUserMessageForN8n,
      addMessage,
    });
    return null;
  }

  act(() => {
    raiz!.render(<Probe />);
  });

  return {
    api: () => api!,
    addMessage,
    ensureConversation,
    resolveConversationIdForN8n,
    persistUserMessageForN8n,
  };
}

type Montaje = ReturnType<typeof montarHook>;

function seleccionar(chat: Montaje, media: SelectedMedia): void {
  act(() => {
    chat.api().setSelectedMedia(media);
  });
}

async function enviar(chat: Montaje, texto: string): Promise<void> {
  await act(async () => {
    await chat.api().sendMedia(texto);
  });
}

function esperarErrorDeIa(chat: Montaje, texto: string): void {
  expect(chat.addMessage).toHaveBeenCalledTimes(1);
  expect(chat.addMessage).toHaveBeenCalledWith('conv_local', 'ai', 'text', texto, expect.any(Number), undefined, true);
}

describe('useMediaSend — envío de video e imagen', () => {
  it('[W-CHAT-01] video con texto vacío: resolve, subida, vista previa, mensaje de usuario, persistencia, envío y respuesta en ese orden', async () => {
    const chat = montarHook();
    seleccionar(chat, VIDEO);

    await enviar(chat, '');

    expect(orden).toEqual(['resolve', 'upload', 'preview', 'addUser', 'persist', 'send', 'addAi']);
    expect(uploadMediaFile).toHaveBeenCalledWith({ conversationId: REMOTE_CONV_ID, file: VIDEO.file, contentType: 'video/mp4', onProgress: expect.any(Function), signal: expect.any(AbortSignal) });
    expect(rememberLocalPreview).toHaveBeenCalledWith(KEY, VIDEO.previewUrl);
    expect(chat.addMessage).toHaveBeenCalledWith('conv_local', 'user', 'video', KEY, expect.any(Number), undefined, undefined, false);
    expect(chat.persistUserMessageForN8n).toHaveBeenCalledWith('conv_local', { role: 'user', type: 'video', content: KEY, caption: undefined, timestamp: expect.any(Number) });
    expect(sendToN8n).toHaveBeenCalledWith({ message_text: '', message_type: 'video', conversation_id: REMOTE_CONV_ID, message_id: REMOTE_MESSAGE_ID, media_key: KEY });
    expect(chat.addMessage).toHaveBeenLastCalledWith('conv_local', 'ai', 'text', 'recibí el video', expect.any(Number), undefined, false);
    expect(chat.api().selectedMedia).toBeNull();
    expect(chat.api().uploadProgress).toBeNull();
    expect(chat.api().isSending).toBe(false);
  });

  it('[W-CHAT-02] imagen con texto "mira": no sube a Cloudinary y el cuerpo usa media_key con media_caption', async () => {
    const chat = montarHook();
    seleccionar(chat, IMAGEN);

    await enviar(chat, 'mira');

    expect(uploadToCloudinary).not.toHaveBeenCalled();
    expect(sendToN8n).toHaveBeenCalledWith({ message_text: 'mira', message_type: 'image', conversation_id: REMOTE_CONV_ID, message_id: REMOTE_MESSAGE_ID, media_key: KEY, media_caption: 'mira' });
    expect(chat.addMessage).toHaveBeenCalledWith('conv_local', 'user', 'image', KEY, expect.any(Number), 'mira', undefined, false);
  });
});

describe('useMediaSend — errores de subida y de conexión', () => {
  it('[W-CHAT-03] si la subida falla: solo un mensaje de error de IA, sin mensaje de usuario ni envío, y la selección se conserva', async () => {
    vi.mocked(uploadMediaFile).mockRejectedValueOnce(new Error('upload-failed'));
    const chat = montarHook();
    seleccionar(chat, VIDEO);

    await enviar(chat, '');

    esperarErrorDeIa(chat, t('fileUploadFailed'));
    expect(chat.persistUserMessageForN8n).not.toHaveBeenCalled();
    expect(sendToN8n).not.toHaveBeenCalled();
    expect(chat.api().selectedMedia).toBe(VIDEO);
    expect(chat.api().isSending).toBe(false);
  });

  it('[W-CHAT-05] sin conexión: un solo mensaje de error offline, sin subida y con la selección conservada', async () => {
    vi.stubGlobal('navigator', { onLine: false });
    const chat = montarHook();
    seleccionar(chat, VIDEO);

    await enviar(chat, '');

    esperarErrorDeIa(chat, t('offlineError'));
    expect(uploadMediaFile).not.toHaveBeenCalled();
    expect(chat.api().selectedMedia).toBe(VIDEO);
  });

  it('[W-CHAT-10] si resolveConversationIdForN8n rechaza: un solo error de conexión de IA, sin subida y con la selección conservada', async () => {
    const aviso = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const chat = montarHook();
    seleccionar(chat, VIDEO);
    chat.resolveConversationIdForN8n.mockRejectedValueOnce(new Error('sin conversación'));

    await enviar(chat, '');

    expect(aviso).toHaveBeenCalled();
    esperarErrorDeIa(chat, t('connectionError'));
    expect(uploadMediaFile).not.toHaveBeenCalled();
    expect(chat.api().selectedMedia).toBe(VIDEO);
  });
});

describe('useMediaSend — cancelación, concurrencia y progreso: cancelación', () => {
  it('[W-CHAT-04] cancelar la subida: sin mensajes ni envío, selección conservada y señal abortada', async () => {
    vi.mocked(uploadMediaFile).mockImplementationOnce((argumentos) => new Promise<string>((_resolveUpload, rejectUpload) => {
      argumentos.signal?.addEventListener('abort', () => rejectUpload(new DOMException('x', 'AbortError')));
    }));
    const chat = montarHook();
    seleccionar(chat, VIDEO);
    const envio: { promesa?: Promise<void> } = {};

    act(() => {
      envio.promesa = chat.api().sendMedia('');
    });
    await vi.waitFor(() => {
      expect(uploadMediaFile).toHaveBeenCalledTimes(1);
    });
    act(() => {
      chat.api().cancelUpload();
    });
    await act(async () => {
      await envio.promesa;
    });

    expect(vi.mocked(uploadMediaFile).mock.calls[0]?.[0]?.signal?.aborted).toBe(true);
    expect(chat.addMessage).not.toHaveBeenCalled();
    expect(sendToN8n).not.toHaveBeenCalled();
    expect(chat.api().selectedMedia).toBe(VIDEO);
    expect(chat.api().isSending).toBe(false);
    expect(chat.api().uploadProgress).toBeNull();
  });
});

describe('useMediaSend — cancelación, concurrencia y progreso: concurrencia', () => {
  it('[W-CHAT-09] dos envíos seguidos con la subida pendiente: una sola subida y un solo envío al webhook', async () => {
    const pendiente: { liberar?: (key: string) => void } = {};
    vi.mocked(uploadMediaFile).mockImplementationOnce(() => new Promise<string>((resolveUpload) => { pendiente.liberar = resolveUpload; }));
    const chat = montarHook();
    seleccionar(chat, VIDEO);
    const envios: Promise<void>[] = [];

    act(() => {
      envios.push(chat.api().sendMedia(''));
      envios.push(chat.api().sendMedia(''));
    });
    await vi.waitFor(() => {
      expect(pendiente.liberar).toBeDefined();
    });
    expect(uploadMediaFile).toHaveBeenCalledTimes(1);

    await act(async () => {
      pendiente.liberar?.(KEY);
      await Promise.all(envios);
    });

    expect(sendToN8n).toHaveBeenCalledTimes(1);
  });
});

describe('useMediaSend — cancelación, concurrencia y progreso: progreso y control sin selección', () => {
  it('[W-CHAT-11] progreso: uploadProgress vale la fracción mientras sube y null al terminar', async () => {
    const pendiente: { progreso?: (fraccion: number) => void; liberar?: (key: string) => void } = {};
    vi.mocked(uploadMediaFile).mockImplementationOnce((argumentos) => new Promise<string>((resolveUpload) => {
      pendiente.progreso = argumentos.onProgress;
      pendiente.liberar = resolveUpload;
    }));
    const chat = montarHook();
    seleccionar(chat, VIDEO);
    const envio: { promesa?: Promise<void> } = {};

    act(() => {
      envio.promesa = chat.api().sendMedia('');
    });
    await vi.waitFor(() => {
      expect(pendiente.progreso).toBeDefined();
    });
    act(() => {
      pendiente.progreso?.(0.5);
    });
    expect(chat.api().uploadProgress).toBe(0.5);

    await act(async () => {
      pendiente.liberar?.(KEY);
      await envio.promesa;
    });

    expect(chat.api().uploadProgress).toBeNull();
  });

  it('[W-CHAT-12] CONTROL sin selección, sendMedia("hola") no hace nada', async () => {
    const chat = montarHook();

    await enviar(chat, 'hola');

    expect(chat.ensureConversation).not.toHaveBeenCalled();
    expect(chat.resolveConversationIdForN8n).not.toHaveBeenCalled();
    expect(uploadMediaFile).not.toHaveBeenCalled();
    expect(sendToN8n).not.toHaveBeenCalled();
    expect(chat.addMessage).not.toHaveBeenCalled();
  });
});
