// Helper de pruebas: ejecuta los fotogramas simulados mientras espera a que termine un envío.
const MAX_VUELTAS = 500;

export async function esperarEnvioConFotogramas(fotogramas: Map<number, FrameRequestCallback>, envio: Promise<void>): Promise<void> {
  let envioTerminado = false;
  const envioObservado = envio.finally(() => { envioTerminado = true; });
  envioObservado.catch(() => undefined);
  for (let vuelta = 0; !envioTerminado; vuelta += 1) {
    if (vuelta >= MAX_VUELTAS) throw new Error('el envío no terminó tras ejecutar los fotogramas');
    for (const [identificador, callback] of [...fotogramas]) {
      fotogramas.delete(identificador);
      callback(0);
    }
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
  await envioObservado;
}
