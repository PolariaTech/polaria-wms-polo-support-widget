import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { __resetTokenManagerForTests } from './authToken';
import {
  resetEmbedRuntimeConfig,
  setEmbedRuntimeConfig,
} from './embedConfig';
import { RemoteConversationRepository } from './conversationApi';
import type { Conversation, Message } from '../types';
import { t } from '../i18n';

const ID_CONVERSACION = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';
const CLAVE_VIDEO = 'media/u1/c1/6a3d0c3e-1f1e-4d3b-8f0a-0f6a5d9b7e02.mp4';
const CLAVE_IMAGEN = 'media/u1/c1/0b9f5a32-8c1e-4a4e-9a38-5b5d2a6f1c01.png';
const FECHA_API = '2026-12-02T10:00:00.000Z';

function prepararEntorno(): void {
  beforeEach(() => {
    __resetTokenManagerForTests();
    resetEmbedRuntimeConfig();
    setEmbedRuntimeConfig({
      conversationTokenFetcher: async () => ({ token: 'dummy-wms-bearer', expiresIn: 3600 }),
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    __resetTokenManagerForTests();
    resetEmbedRuntimeConfig();
  });
}

function repositorio(): RemoteConversationRepository {
  return new RemoteConversationRepository('/api/mateo/conversaciones');
}

async function cuerpoAlGuardar(message: Message): Promise<Record<string, unknown>> {
  const fetchMock = vi.fn().mockResolvedValue({
    ok: true,
    json: async () => ({ idMensaje: 'msg-nuevo' }),
  });
  vi.stubGlobal('fetch', fetchMock);
  await repositorio().appendMessage(ID_CONVERSACION, message);
  const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
  return JSON.parse(init.body as string) as Record<string, unknown>;
}

async function detalleDesde(mensajes: Record<string, unknown>[]): Promise<Conversation> {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        idConversacion: ID_CONVERSACION,
        titulo: null,
        createdAt: FECHA_API,
        updatedAt: FECHA_API,
        mensajes,
      }),
    }),
  );
  return repositorio().getDetail(ID_CONVERSACION);
}

function mensajeApi(campos: Record<string, unknown>): Record<string, unknown> {
  return {
    idMensaje: 'msg-sin-id',
    rol: 'user',
    tipo: 'text',
    contenido: '',
    esError: false,
    createdAt: FECHA_API,
    ...campos,
  };
}

describe('RemoteConversationRepository — mensajes de media (W-HIS): guardar video', () => {
  prepararEntorno();

  it('[W-HIS-04] persiste un video con su clave en mediaKey y el pie en contenido', async () => {
    const body = await cuerpoAlGuardar({
      role: 'user',
      type: 'video',
      content: CLAVE_VIDEO,
      caption: ' pie del video ',
      timestamp: 1_000,
    });
    expect(body).toEqual({
      rol: 'user',
      tipo: 'video',
      contenido: 'pie del video',
      mediaKey: CLAVE_VIDEO,
      esError: false,
      createdAt: new Date(1000).toISOString(),
    });
    expect(body).not.toHaveProperty('urlImagen');
  });

  it('[W-HIS-04] persiste un video sin pie con contenido vacío', async () => {
    const body = await cuerpoAlGuardar({
      role: 'user',
      type: 'video',
      content: CLAVE_VIDEO,
      timestamp: 1_000,
    });
    expect(body.contenido).toBe('');
    expect(body.mediaKey).toBe(CLAVE_VIDEO);
  });
});

describe('RemoteConversationRepository — mensajes de media (W-HIS): guardar imagen y texto', () => {
  prepararEntorno();

  it('[W-HIS-05] persiste una imagen con clave como mediaKey y sin urlImagen', async () => {
    const body = await cuerpoAlGuardar({
      role: 'user',
      type: 'image',
      content: CLAVE_IMAGEN,
      caption: 'mira',
      timestamp: 1_000,
    });
    expect(body.tipo).toBe('image');
    expect(body.contenido).toBe('mira');
    expect(body.mediaKey).toBe(CLAVE_IMAGEN);
    expect(body).not.toHaveProperty('urlImagen');
  });

  it('[W-HIS-16] persiste una imagen con URL en urlImagen y sin mediaKey (CONTROL)', async () => {
    const body = await cuerpoAlGuardar({
      role: 'user',
      type: 'image',
      content: 'https://cdn.example.com/img.png',
      caption: 'pallet dañado',
      timestamp: 1_000,
    });
    expect(body.urlImagen).toBe('https://cdn.example.com/img.png');
    expect(body.contenido).toBe('pallet dañado');
    expect(body).not.toHaveProperty('mediaKey');
  });

  it('[W-HIS-17] persiste un texto sin mediaKey ni urlImagen (CONTROL)', async () => {
    const body = await cuerpoAlGuardar({
      role: 'user',
      type: 'text',
      content: 'hola',
      timestamp: 1_000,
    });
    expect(body).toEqual({
      rol: 'user',
      tipo: 'text',
      contenido: 'hola',
      esError: false,
      createdAt: new Date(1000).toISOString(),
    });
  });
});

describe('RemoteConversationRepository — mensajes de media (W-HIS): leer video', () => {
  prepararEntorno();

  it('[W-HIS-01] lee un video con mediaKey como type video y sin pie si contenido está vacío', async () => {
    const detail = await detalleDesde([
      mensajeApi({ idMensaje: 'm-video', tipo: 'video', mediaKey: CLAVE_VIDEO }),
    ]);
    expect(detail.messages[0]).toMatchObject({
      id: 'm-video',
      role: 'user',
      type: 'video',
      content: CLAVE_VIDEO,
    });
    expect(detail.messages[0]?.caption).toBeUndefined();
  });

  it('[W-HIS-01] lee un video con contenido como pie', async () => {
    const detail = await detalleDesde([
      mensajeApi({ idMensaje: 'm-video', tipo: 'video', contenido: 'mira', mediaKey: CLAVE_VIDEO }),
    ]);
    expect(detail.messages[0]?.caption).toBe('mira');
  });

  it('[W-RED-04] mapMensaje convierte un mensaje de audio en texto de archivo no disponible, sin pie', async () => {
    const detail = await detalleDesde([
      mensajeApi({ idMensaje: 'm-audio', tipo: 'audio', contenido: 'nota', mediaKey: 'media/x' }),
    ]);
    expect(detail.messages[0]).toMatchObject({
      id: 'm-audio',
      type: 'text',
      content: t('fileUnavailable'),
    });
    expect(detail.messages[0]?.caption).toBeUndefined();
  });
});

describe('RemoteConversationRepository — mensajes de media (W-HIS): leer imagen', () => {
  prepararEntorno();

  it('[W-HIS-02] lee una imagen con urlImagen y pie como antes (CONTROL)', async () => {
    const detail = await detalleDesde([
      mensajeApi({
        idMensaje: 'm-img',
        tipo: 'image',
        contenido: 'pie',
        urlImagen: 'https://cdn.example.com/img.png',
      }),
    ]);
    expect(detail.messages[0]).toMatchObject({
      type: 'image',
      content: 'https://cdn.example.com/img.png',
      caption: 'pie',
    });
  });

  it('[W-HIS-03] lee una imagen con mediaKey y sin urlImagen como clave', async () => {
    const detail = await detalleDesde([
      mensajeApi({ idMensaje: 'm-img', tipo: 'image', mediaKey: CLAVE_IMAGEN }),
    ]);
    expect(detail.messages[0]?.type).toBe('image');
    expect(detail.messages[0]?.content).toBe(CLAVE_IMAGEN);
  });

  it('[W-HIS-03] si una imagen trae urlImagen y mediaKey, gana la clave', async () => {
    const detail = await detalleDesde([
      mensajeApi({
        idMensaje: 'm-img',
        tipo: 'image',
        urlImagen: 'https://cdn.example.com/img.png',
        mediaKey: CLAVE_IMAGEN,
      }),
    ]);
    expect(detail.messages[0]?.content).toBe(CLAVE_IMAGEN);
  });
});

describe('RemoteConversationRepository — mensajes de media (W-HIS): orden', () => {
  prepararEntorno();

  it('[W-HIS-10] mantiene el orden y los tipos de una conversación con media', async () => {
    const detail = await detalleDesde([
      mensajeApi({ idMensaje: 'm1', rol: 'user', tipo: 'text', contenido: 'hola' }),
      mensajeApi({ idMensaje: 'm2', rol: 'user', tipo: 'video', mediaKey: CLAVE_VIDEO }),
      mensajeApi({ idMensaje: 'm3', rol: 'ai', tipo: 'text', contenido: 'respuesta de la IA' }),
      mensajeApi({ idMensaje: 'm4', rol: 'user', tipo: 'video', contenido: 'nota', mediaKey: CLAVE_VIDEO }),
      mensajeApi({ idMensaje: 'm5', rol: 'user', tipo: 'image', mediaKey: CLAVE_IMAGEN }),
    ]);
    expect(detail.messages).toHaveLength(5);
    expect(detail.messages.map((mensaje) => ({ type: mensaje.type, content: mensaje.content }))).toEqual([
      { type: 'text', content: 'hola' },
      { type: 'video', content: CLAVE_VIDEO },
      { type: 'text', content: 'respuesta de la IA' },
      { type: 'video', content: CLAVE_VIDEO },
      { type: 'image', content: CLAVE_IMAGEN },
    ]);
    expect(detail.messages[3]?.caption).toBe('nota');
  });
});
