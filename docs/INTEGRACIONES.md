# Integraciones externas — Mateo Support Widget

> Audiencia: cualquiera que necesite entender o probar cómo el widget habla con n8n, la API de Polo, S3, Cloudinary o el API WMS. Este widget no expone OpenAPI propia — consume las APIs de abajo.

## 1. Webhook de n8n (Mateo)

### Qué es

El widget envía cada mensaje del usuario al workflow de n8n del canal web con un **body plano** (ya no imita el envelope de WhatsApp Business). La autenticación va en `Authorization: Bearer <jwt>` (POL-72). n8n debe validar ese JWT (POL-71) antes de procesar.

| Campo | Valor |
|---|---|
| Endpoint | `VITE_N8N_WEBHOOK_URL` (ver `docs/VARIABLES_DE_ENTORNO.md`) |
| Método | `POST` |
| Autenticación | `Authorization: Bearer <jwt>` — JWT emitido por `POST /auth/mateo/widget-token` (POL-73). n8n valida secreto + `iss`/`aud`/`kid` (POL-71). |
| Content-Type | `application/json` |
| Timeout del cliente | 120000 ms (`FETCH_TIMEOUT_MS` en `config.ts`) |

### Request — mensaje de texto

```json
{
  "message_text": "¿Cómo descongelo la cámara 2?",
  "message_type": "text",
  "conversation_id": "897dcdc5-308a-40af-ba99-3359e4b3131a",
  "message_id": "0053d141-8a76-4ae5-9c12-01135a1b2c3d"
}
```

### Request — mensaje de imagen

```json
{
  "message_text": "Hola mateo, no me funciona el chat",
  "message_type": "image",
  "conversation_id": "897dcdc5-308a-40af-ba99-3359e4b3131a",
  "message_id": "008bab9c-4f21-4b88-a901-0d2e3f4a5b6c",
  "image_url": "https://res.cloudinary.com/.../abc123.jpg",
  "message_url": "https://res.cloudinary.com/.../abc123.jpg",
  "image_caption": "Hola mateo, no me funciona el chat"
}
```

`conversation_id` es el **UUID** de `mateo_support.widget_conversacion.id_conversacion` (en embed). n8n debe usarlo como session key de Simple Memory (no el `id_usuario`). El widget espera el create remoto antes de POST a n8n para no enviar el id temporal `conv_*`. Va **solo en el body** (no en el JWT).

`message_id` es el **UUID** de `mateo_support.widget_mensaje.id_mensaje` (POL-291). El widget persiste el mensaje de usuario en la API, toma el `idMensaje` de la respuesta y lo envía en el body. En reintentos (p. ej. refresh JWT ante 401) se reutiliza el mismo valor para deduplicar en n8n. Va **solo en el body**.

`image_url` es la `secure_url` de Cloudinary. Ya **no** va en `message_text`. En DB se guarda en `widget_mensaje.url_imagen`; el pie va en `contenido` y también en `image_caption` / `message_text` del body (compat POL-245). `message_url` es el mismo valor (alias para workflows n8n).

`phone_number` viene del claim JWT del widget (`usuario.telefono` en WMS) y también se reenvía en el body.

### Respuesta esperada — 200 OK

El widget acepta JSON:

```json
{ "output": "Para descongelar la cámara 2..." }
```

También `{ "reply": "..." }` o `{ "text": "..." }` (en ese orden). Si el body no es JSON, usa el texto plano.

### Errores

| Situación | Qué ve el usuario | `isError` |
|---|---|---|
| No hay token / fetcher falló / 401 tras refresh | `webhookAuthError` (cierra chat vía `onAuthError`) | `true` |
| HTTP no-2xx (distinto de auth) | `webhookConnectionError` | `true` |
| Timeout / red | `webhookConnectionError` | `true` |
| 200 sin `output`/`reply`/`text` string | `webhookUnexpectedReply` | `true` |

### Probarlo manualmente

```bash
curl -X POST "$VITE_N8N_WEBHOOK_URL" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <widget_jwt>" \
  -d '{"message_text":"prueba manual","message_type":"text","conversation_id":"897dcdc5-308a-40af-ba99-3359e4b3131a","message_id":"0053d141-8a76-4ae5-9c12-01135a1b2c3d"}'
```

## 2. Cloudinary (subida de imágenes)

### Qué es

Unsigned upload desde el navegador; la `secure_url` alimenta el `message_type: "image"` de la sección 1.

| Campo | Valor |
|---|---|
| Endpoint | `https://api.cloudinary.com/v1_1/{VITE_CLOUDINARY_CLOUD_NAME}/image/upload` |
| Método | `POST`, `multipart/form-data` |
| Autenticación | Preset *unsigned* (`VITE_CLOUDINARY_UPLOAD_PRESET`) |
| Timeout | 120000 ms |

### Validaciones cliente (`validateImage`)

| Validación | Límite |
|---|---|
| MIME | `image/jpeg`, `image/png`, `image/webp` |
| Tamaño | 5 MB |
| Magic bytes | Debe coincidir con el tipo real |

Son de UX, no de seguridad real — el preset en consola Cloudinary debe restringir formato/tamaño (ver `docs/SEGURIDAD.md`).

### Request

```
POST https://api.cloudinary.com/v1_1/{cloud}/image/upload
Content-Type: multipart/form-data

file=data:image/jpeg;base64,...
upload_preset={preset}
```

### Respuesta

Usa solo `secure_url` validada con `new URL(...)`.

### Variante `polo` (API de Polo, spec 014)

Con `backend: 'polo'` el mismo `POST {webhookUrl}` lleva `media_key` y `media_caption` (si hay pie) en vez de `image_url`, `message_url` e `image_caption`, para `message_type` `image` o `video` (la API también acepta `audio`, pero el widget no lo envía); `message_text` va vacío o con el pie. Todo `POST` agrega la cabecera `x-amz-content-sha256` con el SHA-256 del cuerpo (CloudFront con OAC la exige). Antes de enviar, el archivo se sube a S3: `POST /archivos/firma` devuelve una política firmada y la clave `media/<usuario>/<conversación>/<uuid>.<ext>`, la subida va por XHR (con progreso) y `POST /archivos/lectura` devuelve una URL firmada de 300 s para mostrar el archivo. Cuerpos de ejemplo: `src/test/cuerpos-widget.json`, copia idéntica de la de la API (`specs/014-widget/contracts/`).

### Dictado (servicio de voz del navegador)

Con `backend: 'polo'` el micrófono usa `SpeechRecognition` o `webkitSpeechRecognition`. **El audio lo procesa el proveedor del navegador** (en Chrome, Google), fuera de Polaria: el widget no lo graba, no lo guarda y no lo envía a la API de Polo; solo recibe texto, que la persona revisa antes de enviar. No se pide reconocimiento en el equipo. Idioma: `es-CO` o `en-US` según el widget. Sin la función en el navegador, o en Brave, no hay micrófono.

## 3. API conversaciones (Polaria WMS)

En embed Polaria: `conversationApiBase` → CRUD `/mateo/conversaciones` (tablas `widget_*`).

| Campo | Valor |
|-------|--------|
| Base | p. ej. `/api/mateo/conversaciones` (proxy Next → Nest) |
| Auth | Bearer **sesión WMS** (`conversationTokenFetcher`) — **no** el JWT de n8n |
| Create | `POST /` body `{ titulo? }` → detalle con `idConversacion` UUID |
| Append | `POST /:id/mensajes` — `:id` **debe ser UUID** |
| List / detail / delete | `GET /`, `GET /:id`, `DELETE /:id` |

Body append:

```json
{
  "rol": "user",
  "tipo": "text",
  "contenido": "Hola",
  "esError": false,
  "createdAt": "2026-07-16T17:45:00.000Z"
}
```

Con `backend: 'polo'`, `tipo` admite además `video`, y los archivos mandan `mediaKey` (la clave `media/…`) en vez de `urlImagen`; `contenido` es el pie o vacío. El servidor también puede devolver `audio`, que el widget muestra como archivo no disponible. La respuesta devuelve `mediaKey` (`null` en texto y en el historial de Cloudinary). Requiere la migración 126 de `polaria-wms-db` y la API del WMS con `mediaKey`.

### Race id local → UUID

El widget crea primero un id `conv_*` y luego remapea al UUID del servidor.  
`addMessage` resuelve el alias; sin eso, la respuesta de Mateo no se pinta y el sync puede crear **otra** conversación. Ver `docs/EMBED-POLARIA.md`.

Docs: `docs/EMBED-POLARIA.md`, polaria-wms-api `docs/MATEO-INTEGRATION.md`, polaria-wms-db `docs/WIDGET-MATEO-CONVERSACIONES.md`.

