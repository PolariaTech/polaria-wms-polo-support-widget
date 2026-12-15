import type es from './es';

/**
 * en.ts — Diccionario en inglés. El tipo `Record<keyof typeof es, string>`
 * obliga a que exista una traducción para cada clave definida en es.ts; si
 * falta una, TypeScript no compila (ver nota en es.ts).
 */
const en: Record<keyof typeof es, string> = {
  chatButtonOpen: 'Open support chat',

  errorBoundaryMessage: 'Something went wrong with the support chat.',
  errorBoundaryReload: 'Reload',

  headerTitle: 'Polo Support',
  headerShowHistory: 'Show history',
  headerStatus: 'Online · polaria.tech',
  headerStatusPolo: 'Online',
  headerHistoryToggle: 'Conversation history',
  headerMinimize: 'Minimize',
  headerMinimizeAria: 'Minimize chat',
  headerFullscreen: 'Fullscreen',
  headerClose: 'Close chat',

  historyBack: 'Back to conversation',
  historyOverlayTitle: 'Conversation history',

  historyDeleteConvTitle: 'Delete conversation',
  historyDeleteConvText: '"{{title}}" will be permanently deleted.',
  historyDeleteConvConfirm: 'Delete',
  historyClearAllTitle: 'Clear all history',
  historyClearAllText: 'All your conversations saved in this browser will be permanently deleted.',
  historyClearAllConfirm: 'Clear all',
  historyNewConversation: 'New conversation',
  historyEmptyState: 'No previous conversations',
  historyDefaultTitle: 'New conversation',
  historyDeleteItemAria: 'Delete conversation "{{title}}"',
  historyClearAllButton: 'Clear all history',
  historyPrivacyNotice: 'Your conversations are only saved in this browser.',
  historyPrivacyNoticeRemote: 'Your conversations are saved to your Polaria account.',

  historySidebarHide: 'Hide history',
  historySidebarTitle: 'History',

  lightboxAlt: 'Enlarged image',
  lightboxClose: 'Close image',

  previewAlt: 'Preview of attached image',
  removeImageAria: 'Remove image',
  attachImageAria: 'Attach image',
  messagePlaceholder: 'Type your message...',
  sendMessageAria: 'Send message',

  sentImageAlt: 'Sent image',

  stepsLabel: 'Guided steps',
  stepsProgressAria: 'Progress: {{done}} of {{total}} steps completed',
  stepsMarkDoneAria: 'Mark step {{n}} as done',
  stepsMarkPendingAria: 'Mark step {{n}} as pending',
  stepsNoDetail: 'No extra detail for this step.',
  stepsAskButton: 'Ask about this step',
  stepsAskPrompt: 'Explain this step in more detail: {{step}}',

  tableLabel: 'Table',
  tableRowsCount: '{{count}} rows',
  tableRowCountOne: '1 row',
  tableEmpty: 'No data',

  greeting: "Hi, I'm Polo. How can I help you today?",
  greetingTitle: "Hi, I'm Polo",
  greetingQuestion: 'How can I help you today?',

  typingSrText: 'Polo is typing…',

  imageSendFailed: 'The image could not be sent.',
  fileUploadFailed: "I couldn't upload the file. Please try again.",
  imageProcessError: 'Error processing the image: {{message}}',

  alertGotIt: 'Got it',
  alertImageTypeTitle: 'Format not allowed',
  alertImageTypeText: 'File type not allowed: {{fileType}}. Accepted: {{allowedTypes}}',
  alertImageMismatchTitle: 'The file is not a valid image',
  alertImageMismatchText: '"{{fileName}}" does not match a real JPG, PNG, or WebP — it may be renamed or corrupted. Accepted: {{allowedTypes}}',
  alertImageTooLargeTitle: 'Image too large',
  alertImageTooLargeText: 'The file is {{sizeMB}}MB. Maximum allowed size: {{maxMB}}MB.',
  alertQuotaTitle: 'History could not be saved',
  alertQuotaText: 'The browser reached its local storage limit. Your current conversation still works, but history may stop saving from now on.',
  alertCancel: 'Cancel',
  alertAuthSessionTitle: "I couldn't verify your session",
  alertAuthSessionText: 'Try again in a few seconds.',
  alertDismiss: 'Dismiss notice',

  requestTimeout: 'The request took too long and was cancelled. Please try again.',
  cloudinaryTypeNotAllowed: 'Image format not allowed. Accepted: {{allowedTypes}}. Received: {{mimeType}}',
  cloudinaryTooLarge: 'Image too large ({{sizeMB}}MB). Maximum allowed size: {{maxMB}}MB',
  cloudinaryInvalidImage: 'Invalid image',
  cloudinaryUploadError: 'Cloudinary responded with error {{status}}: {{body}}',
  cloudinaryNoSecureUrl: "Cloudinary's response does not contain secure_url",
  cloudinaryUploadFailed: 'Could not upload the image to Cloudinary: {{message}}',

  storageImageTitle: 'Image',
  storageVideoTitle: 'Video',

  connectionError: 'Error connecting to the server.',
  unexpectedReplyFormat: 'I received a reply in an unexpected format.',

  sessionVerificationError: 'We could not verify your session. Please try again in a few seconds.',

  // streamedSend.ts (texto en español a propósito, decisión del dueño)
  replyInterrupted: 'No pude terminar de atender tu mensaje. Si estabas confirmando un reporte, pídeme «mis solicitudes» antes de repetirlo: puede que ya haya quedado registrado.',

  messageAriaLabel: 'Message',
  confirmReplaceImageTitle: 'Replace attached image',
  confirmReplaceImageText: 'You already have an image ready to send. Selecting another one will discard the current one.',
  confirmReplaceImageConfirm: 'Replace',

  errorReplyLabel: 'Could not get a reply',

  offlineError: "It looks like you're offline. Check your connection and try again.",

  poloWorking: 'Polo is working...',
  attachFileAria: 'Attach file',
  dictationStart: 'Dictate message',
  dictationListening: 'Listening',
  dictationDone: 'Done',
  dictationCancel: 'Cancel dictation',
  dictationNoMic: "I couldn't find a microphone.",
  dictationNothing: "I didn't hear anything. Try again.",
  dictationFailed: "I couldn't transcribe. Try again or type your message.",
  attachMenuImage: 'Image',
  attachMenuVideo: 'Video',
  fileUnavailable: 'This file is no longer available.',
  fileTooLargeTitle: 'File too large',
  fileTooLarge: '"{{fileName}}" is {{sizeMB}} MB. The maximum for this type is {{maxMB}} MB.',
  fileTypeNotAllowedTitle: 'Format not allowed',
  fileTypeNotAllowed: 'I can\'t accept "{{fileName}}". I take images and MP4 or MOV videos.',
  fileTooLongTitle: 'File too long',
  fileTooLong: '"{{fileName}}" exceeds the 3-minute maximum.',
  fileContentMismatchTitle: 'The file cannot be read',
  fileContentMismatch: '"{{fileName}}" seems to be damaged or renamed.',
  micPermissionDenied: 'I don\'t have permission to use the microphone. Enable it in your browser and try again.',
  fileRetry: 'Retry',
  fileLoadFailed: 'I couldn\'t load the file.',
  uploadCancel: 'Cancel',
  confirmReplaceFileTitle: 'Replace attached file',
  confirmReplaceFileText: 'You already have a file ready to send. Selecting another one will discard the current one.',
  removeFileAria: 'Remove file',
  uploadProgressAria: 'Uploading {{fileName}}',
  fileLoading: 'Preparing your file…',
  filePreparing: 'Getting your file ready…',
  sentVideoAria: 'Sent video',
  // Textos de la tarjeta de listado
  cardListTitle: 'Your most recent requests',
  cardListFiltered: '{{state}} · {{count}} requests',
  cardListFilteredOne: '{{state}} · 1 request',
  cardListHasMore: 'You have more requests; these are the most recent.',
  cardListEmptyState: 'You have no requests in this state.',
  cardFilterLabel: 'Show',
  cardFilterAll: 'All',
  cardDetailCreated: 'Created on {{date}}',
  cardStepDone: 'Done',
  cardStepCurrent: 'Current step',
  cardStepBlocked: 'Blocked',
  cardConfirmTitle: 'Here is what I understood',
  cardConfirmRegister: 'Register',
  cardConfirmCorrect: 'Fix something',
  cardConfirmRegisterMessage: 'Yes, register it',
  cardConfirmCorrectMessage: 'I want to fix something',
  cardRegisteredTitle: 'Done, it is registered',
  cardRegisteredMore: 'Anything else you want to report?',
  // Textos de la tarjeta de manual (propuestos, pendientes de aprobación del dueño)
  cardManualSource: 'Manual · {{names}}',
  cardManualHelpful: 'Was this helpful?',
  cardManualYes: 'Yes, it helped',
  cardManualNo: 'No, it did not help',
  cardManualThanksUp: 'Thanks',
  cardManualThanks: 'Thanks for letting me know',
  cardManualOffer: "Sorry that wasn't enough. Want me to file it as a request for the team? I already have your question.",
  cardManualRegister: 'Register request',
  cardManualRegisterMessage: 'I want to register a request',
  cardManualDismiss: 'No, thanks',
};

export default en;
