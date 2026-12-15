import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useChat, type UseChatResult } from './useChat';
import { uploadMediaFile } from '../lib/archivos';
import { rememberLocalPreview } from '../lib/archivosLectura';
import { uploadToCloudinary } from '../lib/cloudinary';
import { sendToN8n } from '../lib/messagesApi';
import { resetBackendConfig, resolveBackendConfig, setBackendConfig, setStreamingPreference } from '../lib/backendConfig';
import type { SelectedImage, SelectedMedia } from '../types';

vi.mock('../lib/archivos', () => ({ uploadMediaFile: vi.fn() }));
vi.mock('../lib/archivosLectura', () => ({ rememberLocalPreview: vi.fn() }));
vi.mock('../lib/cloudinary', () => ({ uploadToCloudinary: vi.fn() }));
vi.mock('../lib/messagesApi', async () => {
  const actual = await vi.importActual<typeof import('../lib/messagesApi')>('../lib/messagesApi');
  return { ...actual, sendToN8n: vi.fn() };
});

const POLO_URL = 'https://api.polaria.tech/webhook/mateo-support';
const REMOTE_CONV_ID = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';
const REMOTE_MESSAGE_ID = '0053d141-8a76-4ae5-9c12-01135a1b2c3d';
const KEY = 'media/u1/c1/6a3d0c3e-1f1e-4d3b-8f0a-0f6a5d9b7e02.mp4';

const IMAGE: SelectedImage = {
  data: 'data:image/png;base64,AAAA',
  name: 'evidencia.png',
  type: 'image/png',
};

const VIDEO: SelectedMedia = {
  file: new File([new Uint8Array(12)], 'clip.mp4', { type: 'video/mp4' }),
  tipo: 'video',
  contentType: 'video/mp4',
  name: 'clip.mp4',
  previewUrl: 'blob:http://localhost/preview-1',
};

let raiz: Root | null = null;
let host: HTMLDivElement | null = null;

beforeEach(() => {
  vi.resetAllMocks();
  setStreamingPreference(false);
  vi.stubGlobal('navigator', { onLine: true });
  vi.mocked(uploadToCloudinary).mockResolvedValue('https://cdn.example.com/img.png');
  vi.mocked(uploadMediaFile).mockResolvedValue(KEY);
  vi.mocked(sendToN8n).mockResolvedValue({ text: 'recibí el archivo', isError: false });
  host = document.createElement('div');
  document.body.appendChild(host);
  raiz = createRoot(host);
});

afterEach(() => {
  act(() => {
    raiz?.unmount();
  });
  host?.remove();
  raiz = null;
  host = null;
  resetBackendConfig();
  vi.unstubAllGlobals();
});

function usarPolo(): void {
  setBackendConfig(resolveBackendConfig({ backend: 'polo', messagesUrl: POLO_URL }, undefined));
}

function montarChat() {
  const addMessage = vi.fn();
  const replaceMessage = vi.fn();
  const ensureConversation = vi.fn(() => 'conv_local');
  const resolveConversationIdForN8n = vi.fn(async () => REMOTE_CONV_ID);
  const persistUserMessageForN8n = vi.fn(async () => REMOTE_MESSAGE_ID);
  let api: UseChatResult | null = null;

  function Probe() {
    api = useChat({
      ensureConversation,
      resolveConversationIdForN8n,
      persistUserMessageForN8n,
      addMessage,
      replaceMessage,
      setConversationTitle: vi.fn(),
    });
    return null;
  }

  act(() => {
    raiz!.render(<Probe />);
  });

  return { api: () => api!, addMessage, persistUserMessageForN8n };
}

describe('useChat — control del flujo de imagen y texto sin cambios', () => {
  it('[W-CHAT-06] CONTROL con n8n, la imagen sigue por Cloudinary y no por uploadMediaFile', async () => {
    const chat = montarChat();
    act(() => {
      chat.api().setSelectedImage(IMAGE);
    });

    await act(async () => {
      await chat.api().sendMessage('hola');
    });

    expect(uploadToCloudinary).toHaveBeenCalledTimes(1);
    expect(uploadMediaFile).not.toHaveBeenCalled();
  });

  it('[W-CHAT-08] CONTROL con polo y solo texto, el cuerpo es el de hoy sin media_key ni subida', async () => {
    usarPolo();
    const chat = montarChat();

    await act(async () => {
      await chat.api().sendMessage('hola');
    });

    expect(sendToN8n).toHaveBeenCalledWith({
      message_text: 'hola',
      message_type: 'text',
      conversation_id: REMOTE_CONV_ID,
      message_id: REMOTE_MESSAGE_ID,
    });
    expect(uploadMediaFile).not.toHaveBeenCalled();
    expect(uploadToCloudinary).not.toHaveBeenCalled();
  });

  it('[W-CHAT-14] CONTROL con n8n y una selección de media presente, el texto se envía como hoy', async () => {
    const chat = montarChat();
    act(() => {
      chat.api().setSelectedMedia(VIDEO);
    });

    await act(async () => {
      await chat.api().sendMessage('hola');
    });

    expect(sendToN8n).toHaveBeenCalledWith({
      message_text: 'hola',
      message_type: 'text',
      conversation_id: REMOTE_CONV_ID,
      message_id: REMOTE_MESSAGE_ID,
    });
    expect(uploadMediaFile).not.toHaveBeenCalled();
  });
});

describe('useChat — envío de video con backend polo: flujo de media', () => {
  it('[W-CHAT-07] con polo, un video sin texto usa el flujo de media y la respuesta de la IA se agrega con isError false', async () => {
    usarPolo();
    vi.mocked(sendToN8n).mockResolvedValue({ text: 'No pude ver el video.', isError: false });
    const chat = montarChat();
    act(() => {
      chat.api().setSelectedMedia(VIDEO);
    });

    await act(async () => {
      await chat.api().sendMessage('');
    });

    expect(uploadMediaFile).toHaveBeenCalledTimes(1);
    expect(rememberLocalPreview).toHaveBeenCalledWith(KEY, VIDEO.previewUrl);
    expect(sendToN8n).toHaveBeenCalledTimes(1);
    expect(vi.mocked(sendToN8n).mock.calls[0]?.[0]).toMatchObject({ message_type: 'video', media_key: KEY });
    expect(uploadToCloudinary).not.toHaveBeenCalled();
    expect(chat.addMessage).toHaveBeenLastCalledWith(
      'conv_local',
      'ai',
      'text',
      'No pude ver el video.',
      expect.any(Number),
      undefined,
      false,
    );
  });
});

describe('useChat — envío de video con backend polo: estado de envío', () => {
  it('[W-CHAT-13] useChat expone la selección, el progreso y cancelUpload; isSending es true mientras la subida de media está pendiente', async () => {
    usarPolo();
    const pendiente: { liberar?: (key: string) => void } = {};
    vi.mocked(uploadMediaFile).mockImplementationOnce(
      () =>
        new Promise<string>((resolveUpload) => {
          pendiente.liberar = resolveUpload;
        }),
    );
    const chat = montarChat();
    expect(chat.api().selectedMedia).toBeNull();
    expect(chat.api().uploadProgress).toBeNull();
    expect(typeof chat.api().cancelUpload).toBe('function');
    act(() => {
      chat.api().setSelectedMedia(VIDEO);
    });
    const envio: { promesa?: Promise<void> } = {};

    act(() => {
      envio.promesa = chat.api().sendMessage('');
    });
    await vi.waitFor(() => {
      expect(pendiente.liberar).toBeDefined();
    });
    expect(chat.api().isSending).toBe(true);

    await act(async () => {
      pendiente.liberar?.(KEY);
      await envio.promesa;
    });

    expect(chat.api().isSending).toBe(false);
  });
});
