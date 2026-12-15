/**
 * es.ts — Diccionario de textos en español (idioma por defecto del widget).
 * `en.ts` debe cubrir exactamente el mismo conjunto de claves (TypeScript lo
 * exige vía `Record<keyof typeof es, string>`), así que agregar un texto
 * nuevo acá y olvidarlo en inglés es un error de compilación, no un bug
 * silencioso en producción.
 */
const es = {
  // ChatButton.tsx
  chatButtonOpen: 'Abrir chat de soporte',

  // ErrorBoundary.tsx
  errorBoundaryMessage: 'Algo salió mal con el chat de soporte.',
  errorBoundaryReload: 'Recargar',

  // Header.tsx
  headerTitle: 'Polo Support',
  headerShowHistory: 'Mostrar historial',
  headerStatus: 'En línea · polaria.tech',
  headerStatusPolo: 'En línea',
  headerHistoryToggle: 'Historial de conversaciones',
  headerMinimize: 'Minimizar',
  headerMinimizeAria: 'Minimizar chat',
  headerFullscreen: 'Pantalla completa',
  headerClose: 'Cerrar chat',

  // HistoryOverlay.tsx
  historyBack: 'Volver a la conversación',
  historyOverlayTitle: 'Historial de conversaciones',

  // HistoryPanel.tsx
  historyDeleteConvTitle: 'Eliminar conversación',
  historyDeleteConvText: 'Se eliminará "{{title}}" de forma permanente.',
  historyDeleteConvConfirm: 'Eliminar',
  historyClearAllTitle: 'Borrar todo el historial',
  historyClearAllText: 'Se eliminarán todas tus conversaciones guardadas en este navegador de forma permanente.',
  historyClearAllConfirm: 'Borrar todo',
  historyNewConversation: 'Nueva conversación',
  historyEmptyState: 'Sin conversaciones anteriores',
  historyDefaultTitle: 'Nueva conversación',
  historyDeleteItemAria: 'Eliminar conversación "{{title}}"',
  historyClearAllButton: 'Borrar todo el historial',
  historyPrivacyNotice: 'Tus conversaciones se guardan solo en este navegador.',
  historyPrivacyNoticeRemote: 'Tus conversaciones se guardan en tu cuenta de Polaria.',

  // HistorySidebar.tsx
  historySidebarHide: 'Ocultar historial',
  historySidebarTitle: 'Historial',

  // ImageLightbox.tsx
  lightboxAlt: 'Imagen ampliada',
  lightboxClose: 'Cerrar imagen',

  // InputFooter.tsx
  previewAlt: 'Vista previa de la imagen adjunta',
  removeImageAria: 'Quitar imagen',
  attachImageAria: 'Adjuntar imagen',
  messagePlaceholder: 'Escribe tu mensaje...',
  sendMessageAria: 'Enviar mensaje',

  // MessageBubble.tsx
  sentImageAlt: 'Imagen enviada',

  // ChatSteps.tsx (pasos interactivos en respuestas de Mateo)
  stepsLabel: 'Pasos guiados',
  stepsProgressAria: 'Progreso: {{done}} de {{total}} pasos completados',
  stepsMarkDoneAria: 'Marcar paso {{n}} como hecho',
  stepsMarkPendingAria: 'Marcar paso {{n}} como pendiente',
  stepsNoDetail: 'Sin detalle adicional en este paso.',
  stepsAskButton: 'Preguntar sobre este paso',
  stepsAskPrompt: 'Explícame con más detalle este paso: {{step}}',

  // ChatTable.tsx
  tableLabel: 'Tabla',
  tableRowsCount: '{{count}} filas',
  tableRowCountOne: '1 fila',
  tableEmpty: 'Sin datos',

  // MessagesArea.tsx
  greeting: 'Hola, soy Polo. ¿En qué te puedo ayudar hoy?',
  greetingTitle: 'Hola, soy Polo',
  greetingQuestion: '¿En qué te puedo ayudar hoy?',

  // TypingIndicator.tsx
  typingSrText: 'Polo está escribiendo…',

  // useChat.ts
  imageSendFailed: 'No se pudo enviar la imagen.',
  fileUploadFailed: 'No pude subir el archivo. Inténtalo de nuevo.',
  imageProcessError: 'Error al procesar la imagen: {{message}}',

  // alerts.ts
  alertGotIt: 'Entendido',
  alertImageTypeTitle: 'Formato no permitido',
  alertImageTypeText: 'Tipo de archivo no permitido: {{fileType}}. Acepto: {{allowedTypes}}',
  alertImageMismatchTitle: 'El archivo no es una imagen válida',
  alertImageMismatchText: '"{{fileName}}" no coincide con un JPG, PNG o WebP real — puede estar renombrado o dañado. Acepto: {{allowedTypes}}',
  alertImageTooLargeTitle: 'Imagen demasiado grande',
  alertImageTooLargeText: 'El archivo pesa {{sizeMB}}MB. Tamaño máximo permitido: {{maxMB}}MB.',
  alertQuotaTitle: 'No se pudo guardar el historial',
  alertQuotaText: 'El navegador alcanzó su límite de almacenamiento local. Tu conversación actual sigue funcionando, pero el historial podría no guardarse a partir de ahora.',
  alertCancel: 'Cancelar',
  alertAuthSessionTitle: 'No pude verificar tu sesión',
  alertAuthSessionText: 'Intenta de nuevo en unos segundos.',
  alertDismiss: 'Cerrar aviso',

  // cloudinary.ts
  requestTimeout: 'La solicitud tardó demasiado y fue cancelada. Intenta de nuevo.',
  cloudinaryTypeNotAllowed: 'Formato de imagen no permitido. Acepto: {{allowedTypes}}. Recibí: {{mimeType}}',
  cloudinaryTooLarge: 'Imagen demasiado grande ({{sizeMB}}MB). Tamaño máximo permitido: {{maxMB}}MB',
  cloudinaryInvalidImage: 'Imagen inválida',
  cloudinaryUploadError: 'Cloudinary respondió con error {{status}}: {{body}}',
  cloudinaryNoSecureUrl: 'Respuesta de Cloudinary no contiene secure_url',
  cloudinaryUploadFailed: 'No se pudo subir la imagen a Cloudinary: {{message}}',

  // storage.ts
  storageImageTitle: 'Imagen',
  storageVideoTitle: 'Video',

  // messagesApi.ts
  connectionError: 'Error al conectar con el servidor.',
  unexpectedReplyFormat: 'Recibí una respuesta con un formato inesperado.',

  // messagesApi.ts / authToken.ts (POL-72 — autenticación del canal web)
  sessionVerificationError: 'No se pudo verificar tu sesión. Intenta de nuevo en unos segundos.',

  // streamedSend.ts (respuesta cortada a mitad de stream)
  replyInterrupted: 'No pude terminar de atender tu mensaje. Si estabas confirmando un reporte, pídeme «mis solicitudes» antes de repetirlo: puede que ya haya quedado registrado.',

  // InputFooter.tsx (Tanda 4/5 del apéndice)
  messageAriaLabel: 'Mensaje',
  confirmReplaceImageTitle: 'Reemplazar imagen adjunta',
  confirmReplaceImageText: 'Ya tienes una imagen lista para enviar. Seleccionar otra descartará la actual.',
  confirmReplaceImageConfirm: 'Reemplazar',

  // MessageBubble.tsx (distinguir errores de red de respuestas normales)
  errorReplyLabel: 'No se pudo obtener respuesta',

  // useChat.ts (chequeo de navigator.onLine)
  offlineError: 'Parece que no tienes conexión a internet. Revisa tu conexión e intenta de nuevo.',

  // Polo: adjuntos, notas de voz y textos de archivos
  poloWorking: 'Polo is working...',
  attachFileAria: 'Adjuntar archivo',
  dictationStart: 'Dictar mensaje',
  dictationListening: 'Escuchando',
  dictationDone: 'Listo',
  dictationCancel: 'Cancelar dictado',
  dictationNoMic: 'No encontré un micrófono.',
  dictationNothing: 'No escuché nada. Inténtalo de nuevo.',
  dictationFailed: 'No pude dictar. Inténtalo de nuevo o escribe tu mensaje.',
  attachMenuImage: 'Imagen',
  attachMenuVideo: 'Video',
  fileUnavailable: 'Este archivo ya no está disponible.',
  fileTooLargeTitle: 'Archivo demasiado grande',
  fileTooLarge: '«{{fileName}}» pesa {{sizeMB}} MB. El máximo para este tipo es {{maxMB}} MB.',
  fileTypeNotAllowedTitle: 'Formato no permitido',
  fileTypeNotAllowed: 'No puedo recibir «{{fileName}}». Acepto imágenes y videos MP4 o MOV.',
  fileTooLongTitle: 'Archivo demasiado largo',
  fileTooLong: '«{{fileName}}» supera el máximo de 3 minutos.',
  fileContentMismatchTitle: 'El archivo no se puede leer',
  fileContentMismatch: '«{{fileName}}» parece estar dañado o renombrado.',
  micPermissionDenied: 'No tengo permiso para usar el micrófono. Actívalo en tu navegador e inténtalo de nuevo.',
  fileRetry: 'Reintentar',
  fileLoadFailed: 'No pude cargar el archivo.',
  uploadCancel: 'Cancelar',
  confirmReplaceFileTitle: 'Reemplazar archivo adjunto',
  confirmReplaceFileText: 'Ya tienes un archivo listo para enviar. Seleccionar otro descartará el actual.',
  removeFileAria: 'Quitar archivo',
  uploadProgressAria: 'Subiendo {{fileName}}',
  fileLoading: 'Preparando tu archivo…',
  filePreparing: 'Preparando tu archivo…',
  sentVideoAria: 'Video enviado',
  // Textos de la tarjeta de listado
  cardListTitle: 'Tus solicitudes más recientes',
  cardListFiltered: '{{state}} · {{count}} solicitudes',
  cardListFilteredOne: '{{state}} · 1 solicitud',
  cardListHasMore: 'Tienes más solicitudes; aquí ves las más recientes.',
  cardListEmptyState: 'No tienes solicitudes en este estado.',
  cardFilterLabel: 'Mostrar',
  cardFilterAll: 'Todas',
  cardDetailCreated: 'Creada el {{date}}',
  cardStepDone: 'Completado',
  cardStepCurrent: 'Paso actual',
  cardStepBlocked: 'Bloqueado',
  cardConfirmTitle: 'Esto es lo que entendí',
  cardConfirmRegister: 'Registrar',
  cardConfirmCorrect: 'Corregir',
  cardConfirmRegisterMessage: 'Sí, regístrala',
  cardConfirmCorrectMessage: 'Quiero corregir algo',
  cardRegisteredTitle: 'Listo, quedó registrada',
  cardRegisteredMore: '¿Quieres reportar algo más?',
  // Textos de la tarjeta de manual (propuestos, pendientes de aprobación del dueño)
  cardManualSource: 'Manual · {{names}}',
  cardManualHelpful: '¿Te sirvió?',
  cardManualYes: 'Sí me sirvió',
  cardManualNo: 'No me sirvió',
  cardManualThanksUp: 'Gracias',
  cardManualThanks: 'Gracias por avisar',
  cardManualOffer: 'Siento que no bastó. ¿Quieres que lo deje como solicitud para el equipo? Ya tengo tu consulta.',
  cardManualRegister: 'Registrar solicitud',
  cardManualRegisterMessage: 'Quiero registrar una solicitud',
  cardManualDismiss: 'No, gracias',
} as const;

export default es;
