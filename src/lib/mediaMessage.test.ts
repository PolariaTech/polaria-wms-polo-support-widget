import { describe, expect, it } from 'vitest';
import { buildMediaMessage } from './mediaMessage';
import { buildImageMessage, buildTextMessage, withSpeakerClaims } from './messagesApi';
import cuerpos from '../test/cuerpos-widget.json';

function toBase64UrlJson(value: unknown): string {
  const bytes = new TextEncoder().encode(JSON.stringify(value));
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function widgetJwt(payload: Record<string, unknown>): string {
  return `${toBase64UrlJson({ alg: 'HS256' })}.${toBase64UrlJson(payload)}.sig`;
}

describe('buildMediaMessage con polo: cuerpos de video e imagen', () => {
  it('[W-MSG-01] arma el cuerpo de video igual al contrato de cuerpos', () => {
    const message = buildMediaMessage({
      tipo: 'video',
      key: cuerpos.video_polo.media_key,
      conversationId: 'c1',
      messageId: 'm4',
    });

    expect(message).toEqual(cuerpos.video_polo);
  });

  it('[W-MSG-04] arma el cuerpo de imagen sin image_url, message_url ni image_caption', () => {
    const message = buildMediaMessage({
      tipo: 'image',
      key: cuerpos.imagen_polo.media_key,
      conversationId: 'c1',
      messageId: 'm3',
      caption: 'mira',
    });

    expect(message).toEqual(cuerpos.imagen_polo);
    const keys = Object.keys(message);
    expect(keys).not.toContain('image_url');
    expect(keys).not.toContain('message_url');
    expect(keys).not.toContain('image_caption');
  });
});

describe('buildMediaMessage con polo: pies y recorte', () => {
  it('[W-MSG-06] un pie de solo espacios cuenta como ausente y uno con espacios se recorta', () => {
    const sinPie = buildMediaMessage({
      tipo: 'image',
      key: cuerpos.imagen_polo.media_key,
      conversationId: 'c1',
      messageId: 'm3',
      caption: '   ',
    });
    expect(sinPie).not.toHaveProperty('media_caption');
    expect(sinPie.message_text).toBe('');

    const conPie = buildMediaMessage({
      tipo: 'image',
      key: cuerpos.imagen_polo.media_key,
      conversationId: 'c1',
      messageId: 'm3',
      caption: '  hola  ',
    });
    expect(conPie.media_caption).toBe('hola');
    expect(conPie.message_text).toBe('hola');
  });

  it('un pie largo se conserva completo y un pie ausente no agrega media_caption', () => {
    const pieLargo = 'palabra '.repeat(200).trim();
    const conPieLargo = buildMediaMessage({
      tipo: 'video',
      key: cuerpos.video_polo.media_key,
      conversationId: 'c1',
      messageId: 'm4',
      caption: `  ${pieLargo}  `,
    });
    expect(conPieLargo.media_caption).toBe(pieLargo);
    expect(conPieLargo.message_text).toBe(pieLargo);

    const sinPie = buildMediaMessage({
      tipo: 'video',
      key: cuerpos.video_polo.media_key,
      conversationId: 'c1',
      messageId: 'm4',
    });
    expect(Object.keys(sinPie)).not.toContain('media_caption');
  });
});

describe('CONTROL cuerpos de n8n y texto', () => {
  it('[W-MSG-03] buildImageMessage y buildTextMessage siguen igual al contrato de n8n', () => {
    expect(
      buildImageMessage(
        'https://res.cloudinary.com/demo/image/upload/v1/a.jpg',
        'c1',
        'm2',
        'mira',
      ),
    ).toEqual(cuerpos.imagen_n8n);
    expect(buildTextMessage('hola', 'c1', 'm1')).toEqual(cuerpos.texto);
  });
});

describe('CONTROL withSpeakerClaims sobre un cuerpo de media', () => {
  it('[W-MSG-05] conserva los campos del mensaje y agrega los claims del JWT', () => {
    const jwt = widgetJwt({
      idUsuario: 'usr-1',
      idRol: 'operador_cuenta',
      rol: 'operador_cuenta',
    });
    const base = buildMediaMessage({
      tipo: 'video',
      key: 'media/u1/c1/x.mp4',
      conversationId: 'c1',
      messageId: 'm9',
    });

    const conClaims = withSpeakerClaims(base, jwt);

    expect(conClaims).toMatchObject(base);
    expect(conClaims).toMatchObject({
      id_usuario: 'usr-1',
      id_rol: 'operador_cuenta',
      rol: 'operador_cuenta',
    });
  });
});
