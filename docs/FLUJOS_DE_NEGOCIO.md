# Flujos end-to-end — Mateo Support Widget

> Audiencia: cualquiera (técnico o de producto) que necesite validar si el widget se comporta como debería, sin leer código. Términos usados aquí definidos en `docs/GLOSARIO.md`.

## Flujo 1 — Enviar un mensaje de texto

**Objetivo:** el visitante escribe una pregunta → Mateo responde dentro de la misma conversación.

**Actores:** Visitante, Mateo (vía webhook de n8n). En embed Polaria también interviene el API WMS (historial remoto).

**Precondiciones:** el widget está abierto (modo compacto o fullscreen), el visitante no tiene otro envío en curso (`isSending === false`). En embed: sesión WMS activa y `configureTokenFetcher` configurado (JWT para n8n).

| # | Actor | Acción | Estado del sistema |
|---|---|---|---|
| 1 | Visitante | Escribe texto en el input y presiona Enter (o clic en enviar) | Si `isSending` es `true`, no pasa nada (protegido con ref síncrono, ver ADR-0005) |
| 2 | Sistema | Crea una conversación nueva si no había una activa | `ensureConversation()` — de forma síncrona; en remoto crea UUID en paralelo |
| 3 | Sistema | Agrega el mensaje del usuario al historial, deshabilita el input | `isSending = true`; aparece el indicador "Mateo está escribiendo…" |
| 4 | Sistema | Envía el mensaje al webhook de n8n con Bearer JWT (ver `docs/INTEGRACIONES.md`) | Espera hasta 120s |
| 5 | Mateo (n8n) | Procesa y responde con el texto | — |
| 6 | Sistema | Agrega la respuesta al historial (resolviendo alias `conv_*`→UUID), rehabilita el input | `isSending = false`; sync remoto a `/mateo/conversaciones` si hay embed |

**Postcondiciones:** la conversación tiene 2 mensajes nuevos (usuario + Mateo), el título de la conversación quedó fijado al contenido del primer mensaje si no lo tenía ya. En embed, ambos mensajes comparten el mismo `id_conversacion` UUID en Supabase.

**Casos de error:**

| Situación | Qué pasa |
|---|---|
| Sin conexión a internet (`navigator.onLine === false`) | No se llama al webhook; aparece un mensaje de error inmediato ("Parece que no tienes conexión...") con estilo visual distinto |
| El webhook no responde a tiempo o responde con error | Aparece "Error al conectar con el servidor." con estilo de error |
| El webhook responde 200 pero con una forma inesperada | Aparece "Recibí una respuesta con un formato inesperado." con estilo de error |

**Casos borde:**

- El visitante mantiene Enter presionado (auto-repeat del teclado): el segundo evento no crea una segunda conversación ni duplica el mensaje — ver ADR-0005.
- El visitante escribe más de 2000 caracteres: el textarea simplemente no acepta más (`maxLength`).

## Flujo 2 — Enviar una imagen (con o sin caption)

**Objetivo:** el visitante adjunta evidencia visual (ej. una foto de un problema) → Mateo la recibe junto con el texto que la acompaña.

**Actores:** Visitante, Cloudinary, Mateo (vía webhook de n8n).

**Precondiciones:** el widget está abierto, sin envío en curso.

| # | Actor | Acción | Estado del sistema |
|---|---|---|---|
| 1 | Visitante | Hace clic en el ícono de adjuntar (o pega una imagen del portapapeles) | Se abre el selector de archivos / se procesa el clipboard |
| 2 | Sistema | Si ya había una imagen adjunta sin enviar, pide confirmación antes de reemplazarla | Diálogo "Reemplazar imagen adjunta" — si el visitante cancela, se conserva la imagen original |
| 3 | Sistema | Valida tamaño (≤5MB), tipo MIME permitido, y magic bytes reales del archivo | Si falla cualquiera, muestra el error correspondiente y no continúa (ver `docs/INTEGRACIONES.md`) |
| 4 | Sistema | Muestra la miniatura de la imagen en el input, lista para enviar junto con texto opcional | — |
| 5 | Visitante | Escribe un caption opcional y presiona enviar | — |
| 6 | Sistema | Persiste de inmediato un único mensaje de imagen (Data URL local) y, si hay texto, lo guarda como pie de esa misma burbuja | El título de la conversación usa el pie si existe, en vez de "Imagen" genérico |
| 7 | Sistema | Sube la imagen a Cloudinary en segundo plano | — |
| 8 | Sistema | Reemplaza el Data URL local por la `secure_url` de Cloudinary | Evita que el base64 completo quede persistido para siempre en `localStorage` |
| 9 | Sistema | Envía un solo POST al webhook de n8n (`message_type: image` + `image_caption` si hay texto) | Igual que el Flujo 1 desde aquí |

**Postcondiciones:** la conversación tiene un mensaje de usuario (imagen + pie si existía, con URL de Cloudinary, no base64) y una respuesta de Mateo.

**Casos de error:**

| Situación | Qué pasa |
|---|---|
| La subida a Cloudinary falla (red, timeout, respuesta inválida) | El mensaje de imagen se reemplaza por el texto "No se pudo enviar la imagen." (nunca se deja el base64), y aparece un mensaje de error explicando el motivo |
| Sin conexión antes de intentar subir | Mismo reemplazo, con el mensaje de error de offline |

**Casos borde:**

- Adjuntar un archivo con extensión `.jpg` pero contenido que no es realmente una imagen (ej. un PDF renombrado): se rechaza por la verificación de magic bytes, con un mensaje distinto al de "tipo no permitido".
- Adjuntar una imagen que pesa más de 5MB: se rechaza **antes** de leerla (no llega a generarse el Data URL), con el tamaño exacto mostrado en el error.

## Flujo 2b — Enviar imagen o video, o dictar, con Polo (`backend: 'polo'`)

**Objetivo:** la persona adjunta un archivo o dicta su mensaje → Polo lo recibe y responde.

**Actores:** Persona, almacenamiento S3, API de Polo. En embed también el API WMS (historial remoto).

**Precondiciones:** el widget se inició con `backend: 'polo'`, sin envío en curso.

| # | Actor | Acción | Estado del sistema |
|---|---|---|---|
| 1 | Persona | Pulsa «+» y elige Imagen o Video, o pega una imagen | El menú se maneja con teclado y cada opción filtra el selector a su tipo (JPEG, PNG, WebP; MP4, MOV) |
| 2 | Sistema | Valida el tipo por la firma de bytes, el peso (imagen 5 MiB, video 300 MiB) y la duración del video (185 s) | Si algo falla, un aviso sobre el campo explica la causa y no se selecciona nada |
| 3 | Persona | Escribe un pie opcional y envía | Si ya había un archivo elegido, antes pide confirmar el reemplazo dentro del chat |
| 4 | Sistema | Pide la firma a la API y sube el archivo directo a S3 | Tarjeta arriba del chat: «Polo is working...», nombre, porcentaje, barra y «×» para cancelar |
| 5 | Sistema | Muestra el mensaje con el archivo y envía un solo POST con `media_key` | El historial guarda la clave, nunca el archivo local |
| 6 | Polo | Analiza el archivo y responde | Puntos de espera hasta que llega el texto; la tarjeta «Polo is working...» solo sale si la API anuncia un proceso pesado (evento `working`) |

**Dictar:** el micrófono solo aparece si el navegador tiene reconocimiento de voz (no en Brave).

| # | Actor | Acción | Estado del sistema |
|---|---|---|---|
| 1 | Persona | Pulsa el micrófono y, si es la primera vez, concede el permiso | El campo crece, el encabezado dice «Escuchando» |
| 2 | Sistema | Escribe mientras la persona habla | Lo confirmado en blanco y lo provisional atenuado; si el navegador corta por silencio, la escucha se reanuda |
| 3 | Persona | Pulsa «Listo» | El texto se agrega a lo que ya estaba escrito, para corregirlo; nunca se envía solo (máximo 2 000 caracteres) |
| 3b | Persona | O cancela con el botón o con Escape | Se descarta solo lo de esa escucha |

Minimizar, cerrar o abrir el historial compacto apaga el micrófono. En español el widget agrega la «¿» inicial que el navegador no pone; las admiraciones se escriben a mano.

**Texto sin enviar:** se conserva al minimizar o abrir el historial; se borra al cerrar, al enviar, al cambiar de conversación o al borrar la activa.

**Ver un archivo del historial:** el widget pide una URL firmada de 5 minutos y mientras tanto dice «Preparando tu archivo…». Si el archivo ya no existe, dice «Este archivo ya no está disponible.»; si no carga, «No pude cargar el archivo.» con «Reintentar».

**Casos de error:**

| Situación | Qué pasa |
|---|---|
| La firma o la subida fallan | Aviso «No pude subir el archivo. Inténtalo de nuevo.»; el archivo y el texto escrito se conservan |
| La persona cancela la subida | No se envía nada ni aparece error; el archivo y el texto se conservan |
| Sin conexión | Aviso de sin conexión, sin intentar la subida |
| Dictado sin permiso, sin micrófono, sin nada escuchado u otra falla | Aviso propio de cada caso; lo ya dictado se conserva en el campo |
| La sesión no se puede verificar, o el navegador ya no tiene espacio para guardar el historial | Tarjeta dentro del chat, que sigue abierto; con el chat cerrado, un globo junto al botón |

## Flujo 2c — Tarjetas con botones, con Polo (`backend: 'polo'`)

**Objetivo:** la persona consulta o registra una solicitud sin escribir las frases de siempre: lee una tarjeta y toca un botón.

1. La persona escribe («mis solicitudes», una clave como `POL-412` o el relato de un problema). La API responde texto y, cuando corresponde, `card`.
2. Con `list`, el widget agrupa las solicitudes por estado; «Mostrar» filtra por estado sin pedir nada, y tocar una fila envía su clave y Polo responde con la tarjeta `detail` de esa solicitud.
3. Con `detail`, la persona ve el recorrido por pasos (hecho, actual, pendiente o bloqueado); no tiene botones.
4. Al crear una solicitud, Polo presenta el resumen en una tarjeta `confirm`: «Registrar» envía «Sí, regístrala» y «Corregir» envía «Quiero corregir algo». Al crearse, aparece la franja `registered` con la clave y el título.
5. Con una respuesta del manual, el texto se ve como siempre y debajo aparece la fuente con «¿Te sirvió?»: el pulgar arriba solo agradece; el pulgar abajo ofrece «Registrar solicitud» (envía «Quiero registrar una solicitud») o «No, gracias». Cada pulgar se envía a `POST /feedback` sin bloquear el chat.
6. Una tarjeta con un mensaje posterior de la persona queda con los botones desactivados; si la tarjeta falta o es inválida, se ve el texto.

## Flujo 3 — Ver, cambiar y eliminar conversaciones del historial

**Objetivo:** el visitante retoma una conversación anterior, o limpia su historial.

**Actores:** Visitante.

**Precondiciones:** el widget está abierto.

| # | Actor | Acción | Estado del sistema |
|---|---|---|---|
| 1 | Visitante | Abre el historial (ícono de reloj en el header) | En compacto: reemplaza la vista de mensajes. En fullscreen: aparece como sidebar persistente |
| 2 | Visitante | Selecciona una conversación distinta de la lista | Se limpia cualquier imagen adjunta o borrador de texto pendiente de la conversación anterior (no se traslada por error a la nueva) |
| 3 | Visitante | (Opcional) Hace clic en el ícono de papelera de una conversación | Diálogo de confirmación "Eliminar conversación" — si confirma, se borra solo esa conversación |
| 4 | Visitante | (Opcional) Hace clic en "Borrar todo el historial" | Diálogo de confirmación — si confirma, se vacía todo el historial |

**Postcondiciones:** la conversación seleccionada se muestra como activa; si se eliminó la conversación activa, vuelve al estado de "sin conversación" (próximo mensaje crea una nueva).

**Casos borde:**

- Dos pestañas del navegador abiertas con el mismo widget: si una elimina una conversación, la otra se resincroniza automáticamente al detectar el cambio en `localStorage` (evento `storage`) — ver `docs/ARQUITECTURA.md`.
- El historial guardado es de una versión de esquema más nueva que la que el código actual conoce (ej. se volvió a una build vieja): se descarta con seguridad en vez de arriesgarse a interpretarlo mal — el visitante ve el historial vacío, no un error.

## Reglas de negocio que aplican a todos los flujos

- Ningún mensaje de error se disfraza visualmente de una respuesta real de Mateo (regla transversal, ver `docs/GLOSARIO.md` → "Mensaje de error").
- El historial es exclusivamente local a este navegador — nunca se sincroniza entre dispositivos ni se envía a ningún backend propio del widget (solo a n8n como parte del mensaje que se envía activamente).
- Cerrar el chat (no minimizar) siempre reinicia a una conversación nueva; minimizar nunca lo hace.
