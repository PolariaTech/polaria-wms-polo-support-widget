# Arquitectura — Mateo Support Widget

> Audiencia: desarrolladores que van a modificar o extender el widget. Asume conocimiento de React y TypeScript; no explica qué es un hook o un shadow root, pero sí por qué este proyecto los usa como los usa.

## Diagrama de contexto (C4 Nivel 1)

El widget como caja negra: quién lo usa y con qué sistemas externos habla.

```mermaid
C4Context
    Person(visitante, "Usuario WMS / visitante", "Operador en Polaria WMS o visitante en embed")
    System(widget, "Mateo Support Widget", "Widget de chat en React, Shadow DOM")
    System_Ext(wmsApi, "polaria-wms-api", "widget-token + conversaciones")
    System_Ext(n8n, "Workflow n8n", "Backend conversacional de Mateo")
    System_Ext(cloudinary, "Cloudinary", "Imágenes adjuntas")
    System_Ext(supabase, "Supabase", "Tablas widget_*")

    Rel(visitante, widget, "Escribe mensajes, adjunta imágenes")
    Rel(widget, wmsApi, "JWT widget + CRUD conversaciones", "HTTPS/JSON")
    Rel(widget, n8n, "Bearer JWT + body plano message_text/type", "HTTPS/JSON")
    Rel(widget, cloudinary, "Sube imagen (unsigned)", "HTTPS/multipart")
    Rel(n8n, widget, "Responde texto de Mateo", "HTTPS/JSON")
    Rel(wmsApi, supabase, "Persiste widget_conversacion/mensaje", "Postgres")
```

## Diagrama de contenedores (C4 Nivel 2)

Los componentes internos principales y cómo se comunican.

```mermaid
flowchart TB
    subgraph ShadowRoot["Shadow root (aislado del DOM del host)"]
        App["App.tsx<br/>(estado de ventana: abierto/minimizado/fullscreen)"]
        ChatModal["ChatModal.tsx<br/>(props agrupadas: modal/history/chat/lightbox)"]
        Hooks["useChat + useConversations<br/>(estado de mensajes e historial)"]
        Lib["lib/messagesApi.ts, lib/cloudinary.ts,<br/>lib/http.ts, lib/storage.ts"]
        I18n["i18n/ (t(), locale fijo por sesión)"]
    end

    SwalTarget["swalTheme.css<br/>(document.head, FUERA del shadow root)"]
    LS[("localStorage<br/>(mirror / fallback)")]
    N8N["Webhook n8n"]
    CDN["Cloudinary"]
    WMS["polaria-wms-api"]

    App --> ChatModal --> Hooks --> Lib
    Hooks -.-> I18n
    Lib -->|fetchWithTimeout| N8N
    Lib -->|fetchWithTimeout| CDN
    Hooks <--> LS
    Lib -.->|SweetAlert2 solo puede vivir aquí| SwalTarget
```

## Por qué Shadow DOM (resumen — ver ADR-0001)

El widget se embebe en `polaria.tech`. Si su CSS (el preflight de Tailwind, que resetea estilos globalmente con `*`) se inyectara directo en el documento del sitio, rompería el CSS del sitio anfitrión y viceversa. `main.tsx` crea un shadow root sobre `#root` y renderiza React ahí adentro; el bundle CSS del widget se inyecta como `<style>` dentro de ese shadow root (import con `?inline`), de forma que el preflight solo afecta a elementos internos del widget.

**Excepción documentada:** SweetAlert2 (diálogos de alerta/confirmación) no puede vivir dentro de un shadow root — su función interna `getContainer()` está codificada a `document.body.querySelector(...)`, sin importar el `target` que se le pase (confirmado leyendo su código fuente, no es un bug de configuración nuestro). Por eso su tema visual (`src/swalTheme.css`) se importa aparte, sin `?inline`, y Vite lo inyecta en el `<head>` del documento normal — es la única porción de CSS del widget que intencionalmente no está aislada, acotada a clases con prefijo único (`mateo-swal-*`) para minimizar colisión con el sitio anfitrión.

**Con `backend: 'polo'` no se usa SweetAlert2:** los avisos viven dentro del shadow root. `lib/poloAlerts.ts` guarda un diálogo y un aviso a la vez, y `PoloDialog` (dentro del chat), `PoloBubble` (junto al botón, con el chat cerrado) y `PoloComposer` (sobre el campo) lo leen. La excepción de arriba sigue vigente solo para `n8n`. Dentro de un shadow root `document.activeElement` devuelve el anfitrión, así que el foco se lee desde la raíz del nodo (`lib/foco.ts`).

## Capas del código (`src/`)

| Capa | Responsabilidad | Regla de dependencia |
|---|---|---|
| `components/` | Presentación (JSX + Tailwind). Reciben datos/callbacks por props. | No llaman a `fetch` ni tocan `localStorage` directamente. |
| `hooks/` | Estado y orquestación (`useChat`, `useConversations`) + utilidades de foco (`useFocusTrap`, `useFocusRestore`). | Pueden llamar a `lib/`, no a componentes. |
| `lib/` | Módulos puros o casi-puros: red (`messagesApi.ts`, `cloudinary.ts`, `http.ts`), persistencia (`storage.ts`), alertas (`alerts.ts`), utilidades (`format.ts`, `fileSignature.ts`). | No importan React. Testeados con Vitest. |
| `i18n/` | Diccionarios `es`/`en` + función `t()`. Locale resuelto una sola vez al cargar (`navigator.language`). | Usado tanto por componentes como por `lib/` — por eso es una función de módulo, no un hook/Context (ver ADR-0002). |
| `lib/` (modo `polo`) | `backendConfig.ts` resuelve el backend y la URL en ejecución; `bodyHash.ts`, `apiPost.ts`, `archivos.ts`, `archivosLectura.ts` y `mediaValidation.ts` validan, suben y leen archivos; `mediaMessage.ts` y `messageMedia.ts` arman el mensaje y deciden qué se sincroniza. El hook `useMediaSend` orquesta el envío con `useChat`. Apagado por defecto (`n8n`). | Sin dependencias de `components/`. |
| `components/` y `hooks/` (modo `polo`) | `PoloComposer` es el campo, con `AttachMenu`, `MicButton`, `DictationPanel` y `MediaChip`; `PoloCard` muestra la subida y la espera larga (`useEsperaLarga`); `PoloNotice` los errores; `MediaContent` el archivo en la burbuja. `useMediaPicker` valida y reemplaza la selección, `useDictado` maneja la escucha (`lib/dictado.ts` y `lib/signosDictado.ts`) y `useFileUrl` resuelve la URL de lectura. | La marca («Polo» o «Mateo») la resuelve `t()` desde `getBackendConfig()`. |
| Estilos y recursos (modo `polo`) | `polo*.css` bajo la clase `.polo`; fuente Inter registrada con `FontFace` (`lib/fuentePolo.ts`), porque un `@font-face` dentro del shadow root no se registra; ilustraciones en `assets/`, copias idénticas de las de la marca Polaria (las pruebas comparan la huella). | Todo va dentro del paquete: la página anfitriona no aporta estilos ni archivos. |
| `config.ts` / `types.ts` | Constantes, variables de entorno, tipos compartidos (`Message`, `Conversation`, `SelectedImage`). | Sin lógica. |

## Flujo de datos de un mensaje (resumen — detalle completo en `docs/FLUJOS_DE_NEGOCIO.md`)

```mermaid
sequenceDiagram
    participant U as Usuario
    participant IF as InputFooter
    participant UC as useChat
    participant UConv as useConversations
    participant WH as lib/messagesApi.ts
    participant N8N as Webhook n8n

    U->>IF: Escribe y presiona Enter
    IF->>UC: sendMessage(texto)
    UC->>UConv: ensureConversation() (ref síncrono, sin condición de carrera)
    UC->>UConv: addMessage(rol: user)
    UConv->>UConv: persiste en localStorage (envelope versionado)
    UC->>WH: sendToN8n(mensaje)
    WH->>N8N: POST (forma de payload de WhatsApp Business)
    N8N-->>WH: { text, isError }
    WH-->>UC: respuesta
    UC->>UConv: addMessage(rol: ai, isError si aplica)
    UConv-->>U: MessageBubble se re-renderiza (estilo distinto si isError)
```

## Decisiones arquitecturales

Ver `docs/adr/` para el detalle completo de cada decisión (contexto, alternativas evaluadas, consecuencias). Índice:

- **ADR-0001** — Shadow DOM para aislar estilos del sitio anfitrión
- **ADR-0002** — i18n propio (sin librería) en vez de react-i18next
- **ADR-0003** — Tema de SweetAlert2 fuera del shadow root
- **ADR-0004** — Generador de IDs sin `crypto.randomUUID()`
- **ADR-0005** — Refs síncronos para las condiciones de carrera de envío
- **ADR-0006** — Envelope de versión de esquema en `localStorage`

## Tarjetas de mensaje (modo `polo`, spec 015 de la API de Polo)

La API puede devolver, junto al texto, un campo `card` (`list`, `detail`, `confirm`, `registered` o `manual`). El contrato está en `docs/arquitectura/contratos.md` de la API de Polo.

- **Lectura.** `src/lib/parseCard.ts` valida la tarjeta de forma defensiva (`parseCard` y `withCard`): lo que no cumple el contrato se descarta y la persona ve el texto. `messagesApi.ts` y `streamedSend.ts` la leen del JSON y del evento `done`; un `error` nunca lleva tarjeta.
- **Almacén.** La tarjeta no se guarda en `Message` ni en `localStorage`: va a `src/lib/cardStore.ts` (en memoria, hasta 100), indexada por la marca de tiempo del mensaje de la IA, y se lee con `useSyncExternalStore` (`src/hooks/useCard.ts`). Al recargar la página se pierde y se ve el texto.
- **Pintado.** `MessageBubble` elige el componente por `card.type` (`src/components/cards/`: `CardList`, `CardDetail`, `CardConfirm`, `CardRegistered`, `CardManual`) y no pinta la tarjeta si el mensaje es un error. Estilos bajo `.polo .polo-card-*` en `src/cards.css`, `cards-detail.css` y `cards-confirm.css`.
- **Botones.** Las filas del listado y los botones de la confirmación envían texto fijo con `onAskStep` (la clave, «Sí, regístrala» o «Quiero corregir algo»). Una tarjeta queda con los botones desactivados si hay un mensaje posterior de la persona (`answered`, calculado en `MessagesArea`) o mientras se envía otro (`sending`). El selector «Mostrar» solo filtra en el widget y nunca se desactiva.

- **Tarjeta de manual.** A diferencia de las otras, `manual` no reemplaza el texto: `MessageBubble` pinta el texto de siempre y debajo `CardManual` (fuente y «¿Te sirvió?»). Con `useChat.enviarTexto`, el widget agrega a la tarjeta el `target` (`conversation_id` y `message_id` de ese turno, que no vienen de la API). Un pulgar llama a `POST /feedback` con `src/lib/sendFeedback.ts`: dispara y olvida, solo con backend `polo`, sin reintentos y sin mostrar errores. El paso elegido (`idle`, `up`, `down`, `dismissed`) vive en el estado local del componente.
- **Título de la conversación.** Si la respuesta trae `conversationTitle` (y no es un error), `useChat` llama `setConversationTitle` y `applyConversationTitle` (`src/lib/conversationTitle.ts`) lo fija como título local; gana el último. Todavía no se guarda en el servidor: en modo embed, al recargar una conversación, vuelve a mandar el título que tenga el WMS hasta que el widget llame a `PATCH /mateo/conversaciones/:id`.

## Persistencia (`localStorage`)

El historial de conversaciones se guarda bajo la clave `mateo_chat_conversations`, envuelto en `{ schemaVersion, conversations }` (ver ADR-0006). Es una solución **temporal de prototipo**: es local al navegador (no sincroniza entre dispositivos), tiene un límite de tamaño (~5-10MB) y cualquiera con acceso al navegador puede leerlo. Antes de producción con usuarios reales a escala, este historial debería vivir en un backend real asociado al usuario — ver la nota en `src/lib/storage.ts` y el riesgo correspondiente en `docs/SEGURIDAD.md`.

## Multi-pestaña

`useConversations` escucha el evento nativo `storage` (se dispara en otras pestañas cuando una de ellas escribe en `localStorage`, nunca en la que escribió) y resincroniza su estado en memoria cuando detecta un cambio externo a la clave `mateo_chat_conversations`. No hay resolución de conflictos más allá de esto — sigue siendo "la última escritura gana", pero al menos todas las pestañas abiertas convergen al mismo estado poco después de cualquier escritura.
