/** Primera imagen del portapapeles, o null si el pegado no trae ninguna. */
export function imagenPegada(items: DataTransferItemList | undefined): File | null {
  for (const item of items ?? []) {
    if (!item.type.startsWith('image/')) continue;
    const file = item.getAsFile();
    if (file) return file;
  }
  return null;
}
