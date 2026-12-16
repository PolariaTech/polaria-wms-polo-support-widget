/** Formato inline del chat de Polo: negrita, cursiva, tachado, mono y enlaces. */

export type InlineNode =
  | { type: 'text'; text: string }
  | { type: 'bold'; children: InlineNode[] }
  | { type: 'italic'; children: InlineNode[] }
  | { type: 'strike'; children: InlineNode[] }
  | { type: 'code'; text: string }
  | { type: 'link'; href: string; children: InlineNode[]; download?: boolean };

function sanitizeHref(raw: string): string | null {
  const trimmed = raw.trim().replace(/[),.;:!?]+$/g, '');
  try {
    const url = new URL(trimmed);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    return url.href;
  } catch {
    return null;
  }
}

export function linkNode(href: string, children: InlineNode[], download = false): InlineNode {
  return download ? { type: 'link', href, children, download: true } : { type: 'link', href, children };
}

export function flattenInlineText(nodes: InlineNode[]): string {
  return nodes
    .map((node) => {
      if (node.type === 'text' || node.type === 'code') return node.text;
      if (node.type === 'link') return flattenInlineText(node.children) || node.href;
      if ('children' in node) return flattenInlineText(node.children);
      return '';
    })
    .join('');
}

// Grupos: 1-2 enlace markdown, 3 URL suelta, 4 bloque mono, 5 negrita+cursiva,
// 6-8 negrita, 9 cursiva, 10-11 tachado, 12 mono.
const INLINE_PATTERN = new RegExp(
  [
    String.raw`\[([^\]]*)\]\((https?:\/\/[^)\s]+)\)`,
    String.raw`(https?:\/\/[^\s<>"'\`\]]+)`,
    String.raw`\`\`\`([^\`]+?)\`\`\``,
    String.raw`\*\*\*(.+?)\*\*\*`,
    String.raw`\*\*(.+?)\*\*`,
    String.raw`(?<![A-Za-z0-9])__(.+?)__(?![A-Za-z0-9])`,
    String.raw`\*([^*\n]+?)\*`,
    String.raw`(?<![A-Za-z0-9])_([^_\n]+?)_(?![A-Za-z0-9.])`,
    String.raw`~~([^~\n]+?)~~`,
    String.raw`~([^~\n]+?)~`,
    String.raw`\`([^\`\n]+?)\``,
  ].join('|'),
  'g',
);

/** Nodo de un fragmento con formato; null si es un enlace que no se pudo validar. */
function formattedNode(match: RegExpExecArray): InlineNode | null {
  const [, , , , blockCode, boldItalic, boldA, boldB, boldC, italic, strikeA, strikeB, code] = match;
  if (blockCode !== undefined) return { type: 'code', text: blockCode };
  if (boldItalic !== undefined) {
    return { type: 'bold', children: [{ type: 'italic', children: parseInline(boldItalic) }] };
  }
  const bold = boldA ?? boldB ?? boldC;
  if (bold !== undefined) return { type: 'bold', children: parseInline(bold) };
  if (italic !== undefined) return { type: 'italic', children: parseInline(italic) };
  const strike = strikeA ?? strikeB;
  if (strike !== undefined) return { type: 'strike', children: parseInline(strike) };
  if (code !== undefined) return { type: 'code', text: code };
  return null;
}

/**
 * Formato inline del chat (solo diseño visual), estilo WhatsApp y Markdown:
 * - `*negrita*`, `**negrita**`, `__negrita__` y `***negrita cursiva***`
 * - `_cursiva_`
 * - `~tachado~` y `~~tachado~~`
 * - `` `mono` `` y ```mono``` en una línea
 */
export function parseInline(text: string): InlineNode[] {
  if (!text) return [];

  const nodes: InlineNode[] = [];
  const pattern = new RegExp(INLINE_PATTERN.source, 'g');
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push({ type: 'text', text: text.slice(lastIndex, match.index) });
    }
    lastIndex = match.index + match[0].length;
    const [, , href, bareUrl] = match;
    const markdownHref = href !== undefined ? sanitizeHref(href) : null;
    const bareHref = bareUrl !== undefined ? sanitizeHref(bareUrl) : null;
    if (markdownHref) {
      // Mostrar la URL, no el rótulo ("Ver documento").
      nodes.push(linkNode(markdownHref, [{ type: 'text', text: markdownHref }]));
    } else if (bareHref && bareUrl !== undefined) {
      nodes.push(linkNode(bareHref, [{ type: 'text', text: bareHref }]));
      lastIndex -= bareUrl.length - bareUrl.replace(/[),.;:!?]+$/g, '').length;
    } else {
      nodes.push(formattedNode(match) ?? { type: 'text', text: match[0] });
    }
  }

  if (lastIndex < text.length) {
    nodes.push({ type: 'text', text: text.slice(lastIndex) });
  }

  return nodes.length > 0 ? nodes : [{ type: 'text', text }];
}
