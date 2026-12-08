/** Manejador de las tareas que nadie espera (clic, pegar, adjuntar): el fallo queda en la consola en vez de perderse. */
export function avisarFallo(contexto: string): (motivo: unknown) => void {
  return (motivo) => console.warn(`${contexto}:`, motivo);
}
