# Embed en Polaria WMS — Mateo Support Widget

Guía para montar el bundle embebible (`mateo-widget.js`) en **polaria-wms-web** con autenticación silenciosa (sin login propio del widget).

## Gate producción

| Pieza | Estado |
|-------|--------|
| **POL-72** (este repo) | JWT en memoria + `configureTokenFetcher` — **done** |
| **POL-73** (polaria-wms-api + host) | `POST /auth/mateo/widget-token` + `MateoWidgetHost` — **done** en código |
| **POL-71** (n8n) | Guard JWT (`iss`/`aud`/`kid` + secreto) — configurar en workflow |
| Migración `051` | Tablas `widget_*` en Supabase — **aplicada** en dev |

Ver `docs/SEGURIDAD.md`.

## Build del script

```bash
npm run build:lib
# → dist/assets/mateo-widget.js   (IIFE, window.MateoWidget)
# → dist/mateo-widget.es.js       (ES module)
```

Copiar a Polaria WMS (dev local):

```bash
copy dist\assets\mateo-widget.js ..\polaria-wms-web\public\assets\mateo-widget.js
```

En el host: `NEXT_PUBLIC_MATEO_WIDGET_SCRIPT_URL=/assets/mateo-widget.js` (reiniciar Next tras cambiar `.env`).

## Contrato del host

1. `MateoWidget.configureTokenFetcher(fn)` **antes** de `init`/`mount` (o pasar `tokenFetcher` en opciones).
2. `tokenFetcher` → `POST /auth/mateo/widget-token` → `{ token, expiresIn }` (JWT para **n8n**).
3. Historial remoto:
   - `conversationApiBase`: `'/api/mateo/conversaciones'`
   - `conversationTokenFetcher`: Bearer de **sesión WMS** (distinto del JWT widget)

### Backend de Polo (opcional, spec 014)

`initMateoWidget({ backend?: 'n8n' | 'polo', messagesUrl?: string })`. El host del WMS ya declara `n8nWebhookUrl` en `MateoWidgetMountOptions` y el widget lo acepta como alias de `webhookUrl` (gana `webhookUrl` si vienen las dos). Orden: opción del host → `VITE_BACKEND` / `VITE_N8N_WEBHOOK_URL` → n8n. Sin nada, el widget se comporta como siempre. Con `polo`, el origen de `webhookUrl` es también el de `/archivos/firma` y `/archivos/lectura`, y el `tokenFetcher` debe devolver el JWT que acepta la API de Polo. Un valor de `backend` desconocido vale `n8n`; una URL que no sea `https:` (o `http:` en `localhost`) se ignora con un aviso.

**Permisos del host para `polo`.** El dictado necesita que la `Permissions-Policy` de la página permita el micrófono al propio origen (`microphone=(self)`; `polaria-wms-web` lo cambia en POL-496). Si el host fija una CSP, además debe permitir `img-src data: blob:` y el origen de S3, `media-src blob:` y el origen de S3, y `connect-src` hacia la API y S3. Las ilustraciones van incrustadas como `data:`.

### Alias de ids (importante)

Al crear una conversación remota, el id local `conv_*` se remapea a **UUID**.  
`addMessage` / `replaceMessage` resuelven ese alias para que la respuesta de n8n se pinte en el mismo hilo y no genere otra conversación en BD.

## Snippet — host React (polaria-wms-web)

Implementación real: `MateoWidgetHost` en el shell autenticado.

```ts
api.configureTokenFetcher(() =>
  apiRequest('/auth/mateo/widget-token', { method: 'POST', auth: true }),
);
await api.mount(containerEl, {
  conversationApiBase: '/api/mateo/conversaciones',
  conversationTokenFetcher: async () => ({
    token: accessTokenWms,
    expiresIn: 3600,
  }),
  onAuthError: () => {
    /* toast host; no logout del shell */
  },
});
```

## Shadow DOM

React dentro de shadow root + Tailwind inline (ADR-0001). Con `n8n`, SweetAlert2 en `document.body`; con `polo`, los avisos van dentro del shadow root.

## localStorage

Solo mirror/cache. Con `conversationApiBase`, la fuente de verdad es Nest + tablas Supabase.  
Si falla el `GET` remoto, el widget **no** rehidrata ids `conv_*` del cache (evitarían 400 en `/:id/mensajes`).

## Docs cruzadas

- polaria-wms-web: `docs/MATEO-WIDGET.md`
- polaria-wms-api: `docs/MATEO-INTEGRATION.md`
- polaria-wms-db: `docs/WIDGET-MATEO-CONVERSACIONES.md`
