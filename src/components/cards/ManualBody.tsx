import type { ReactNode } from 'react';
import type { RichBlock } from '../../lib/parseRichContent';
import { InlineText } from '../rich/InlineText';
import { RichBlocks } from '../rich/RichMessageContent';
import { analyzeRichContent } from '../rich/analyzeRichContent';

/** Ítems de una lista del análisis: cada uno son fragmentos de texto en línea. */
type ItemsDeLista = Extract<RichBlock, { type: 'list' }>['items'];

interface ItemOrdenado {
  titulo: ReactNode;
  detalle?: string;
}

/** Lista ordenada simple: cada ítem lleva su número en un cuadro teal. */
function ListaOrdenada({ items }: { items: ItemOrdenado[] }) {
  return (
    <ol className="polo-card-manual-steps">
      {items.map((item, index) => (
        <li key={index} className="polo-card-manual-step">
          <span className="polo-card-manual-num" aria-hidden="true">
            {index + 1}
          </span>
          <span className="polo-card-manual-step-text">
            {item.titulo}
            {item.detalle ? <span className="polo-card-manual-step-detail">{item.detalle}</span> : null}
          </span>
        </li>
      ))}
    </ol>
  );
}

/** Lista sin orden: cada ítem lleva un punto teal, sin número. */
function ListaSinNumero({ items }: { items: ItemsDeLista }) {
  return (
    <ul className="polo-card-manual-bullets">
      {items.map((nodes, index) => (
        <li key={index} className="polo-card-manual-step">
          <span className="polo-card-manual-dot" aria-hidden="true" />
          <span className="polo-card-manual-text">
            <InlineText nodes={nodes} />
          </span>
        </li>
      ))}
    </ul>
  );
}

interface BloqueManualProps {
  block: RichBlock;
  /** Es el primer párrafo del cuerpo: va en peso 500. */
  esPrimero: boolean;
}

/** Un bloque del cuerpo: párrafo, lista de pasos o lista; el resto se pinta como siempre. */
function BloqueManual({ block, esPrimero }: BloqueManualProps) {
  if (block.type === 'paragraph') {
    const clase = esPrimero ? 'polo-card-manual-text polo-card-manual-text-lead' : 'polo-card-manual-text';
    return (
      <p className={clase}>
        <InlineText nodes={block.children} />
      </p>
    );
  }
  if (block.type === 'steps') {
    const items = block.items.map((item) => ({ titulo: item.title, detalle: item.detail }));
    return (
      <>
        {block.title ? <p className="polo-card-manual-text">{block.title}</p> : null}
        <ListaOrdenada items={items} />
      </>
    );
  }
  if (block.type === 'list' && block.ordered) {
    return <ListaOrdenada items={block.items.map((nodes) => ({ titulo: <InlineText nodes={nodes} /> }))} />;
  }
  if (block.type === 'list') return <ListaSinNumero items={block.items} />;
  return <RichBlocks blocks={[block]} structured={false} />;
}

/** Cuerpo de la respuesta de manual: el texto de la IA en párrafos y listas, sin acordeón ni botones. */
export function ManualBody({ content }: { content: string }) {
  const { blocks } = analyzeRichContent(content);
  if (blocks.length === 0) return null;
  const indicePrimerParrafo = blocks.findIndex((block) => block.type === 'paragraph');
  return (
    <div className="polo-card-manual-body">
      {blocks.map((block, index) => (
        <BloqueManual key={index} block={block} esPrimero={index === indicePrimerParrafo} />
      ))}
    </div>
  );
}
