export type MessageRole = 'user' | 'ai';
export type MessageType = 'text' | 'image' | 'video';

export interface Message {
  role: MessageRole;
  type: MessageType;
  /**
   * Texto del mensaje, o URL/Data URL de la imagen si `type` es `'image'`.
   * Para video es la clave del archivo en S3 (media_key); para image con polo también puede ser la clave.
   */
  content: string;
  timestamp: number;
  /**
   * Id estable del mensaje (en embed = `widget_mensaje.id_mensaje`).
   * Opcional en historial viejo de localStorage; obligatorio al armar el body de n8n.
   */
  id?: string;
  /** Pie de imagen (POL-245): texto enviado junto a la foto, no un mensaje aparte. */
  caption?: string;
  /** `true` si este mensaje es un error (fallo de red/subida), no una respuesta real de Mateo — MessageBubble lo distingue visualmente. */
  isError?: boolean;
}

export interface Conversation {
  id: string;
  title: string | null;
  createdAt: number;
  updatedAt: number;
  messages: Message[];
}

export interface SelectedImage {
  /** Data URL (base64) de la imagen, tal como la devuelve FileReader.readAsDataURL(). */
  data: string;
  name: string;
  type: string;
}

export interface SelectedMedia {
  file: File;
  tipo: 'image' | 'video';
  contentType: string;
  name: string;
  /** URL blob: del archivo, para mostrarlo al instante. */
  previewUrl: string;
}

/** Estado de un elemento de una tarjeta: etiqueta visible y orden. */
export interface CardState {
  label: string;
  rank: number;
}

/** Un elemento de la lista de una tarjeta (una solicitud de Polo). */
export interface CardItem {
  key: string;
  title: string;
  state: CardState;
  assignment: string | null;
  estimate: string | null;
}

/** Tarjeta de lista: solicitudes con su estado, asignación y estimación. */
export interface CardList {
  type: 'list';
  items: CardItem[];
  hasMore: boolean;
  states?: CardState[];
}

/** Estado de un paso del recorrido: hecho, en curso, pendiente o bloqueado. */
export type CardStepStatus = 'done' | 'current' | 'pending' | 'blocked';

/** Un paso del recorrido de una solicitud, con su estado. */
export interface CardStep {
  label: string;
  status: CardStepStatus;
}

/** Tarjeta de detalle: una solicitud con su recorrido por los pasos. */
export interface CardDetail {
  type: 'detail';
  key: string;
  title: string;
  createdLabel: string | null;
  state?: CardState;
  steps: CardStep[];
  assignment: string | null;
  estimate: string | null;
}

/** Tarjeta de confirmación: el resumen de lo entendido, antes de registrar la solicitud. */
export interface CardConfirm {
  type: 'confirm';
  summary: string;
  /** Título de la solicitud por confirmar; opcional: si falta, la tarjeta vale igual sin él. */
  title?: string;
}

/** Tarjeta de registro: la solicitud ya quedó creada con su clave y su título. */
export interface CardRegistered {
  type: 'registered';
  key: string;
  title: string;
}

/** Tarjeta que acompaña a una respuesta de Polo: la lista, el detalle, la confirmación o el registro. */
/**
 * Tarjeta de manual: fuentes de la respuesta y la pregunta «¿Te sirvió?».
 * `target` lo pone el widget al recibir la respuesta (no viene de la API).
 */
export interface CardManual {
  type: 'manual';
  sources: string[];
  feedback: true;
  target?: { conversationId: string; messageId: string };
}

export type Card = CardList | CardDetail | CardConfirm | CardRegistered | CardManual;
