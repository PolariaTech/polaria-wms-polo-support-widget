import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { confirmDestructiveAction, showAuthSessionError, showStorageQuotaError } from './alerts';
import { mostrarDialogoInfo, obtenerEstadoAlertas, responderDialogo } from './poloAlerts';
import { resolveBackendConfig, setBackendConfig } from './backendConfig';
import { setLocale, t } from '../i18n';

const { disparar } = vi.hoisted(() => ({ disparar: vi.fn(() => Promise.resolve()) }));
vi.mock('sweetalert2', () => ({ default: { fire: disparar } }));

const POLO = resolveBackendConfig({ backend: 'polo' }, undefined);
const N8N = resolveBackendConfig({ backend: 'n8n' }, undefined);

beforeEach(() => {
  setLocale('es');
  disparar.mockClear();
});

afterEach(() => {
  responderDialogo(false);
  setBackendConfig(N8N);
});

describe('alertas de Polo sin SweetAlert2: sesión de auth', () => {
  it('[W-ALE-01] showAuthSessionError en polo no usa Swal y deja un diálogo informativo con los textos nuevos', async () => {
    setBackendConfig(POLO);
    await showAuthSessionError();
    expect(disparar).not.toHaveBeenCalled();
    expect(obtenerEstadoAlertas().dialogo).toEqual({
      tipo: 'info',
      titulo: 'No pude verificar tu sesión',
      texto: 'Intenta de nuevo en unos segundos.',
    });
  });

  it('[W-ALE-02] showAuthSessionError en n8n sigue llamando a Swal.fire con sessionVerificationError', async () => {
    setBackendConfig(N8N);
    await showAuthSessionError();
    expect(disparar).toHaveBeenCalledTimes(1);
    expect(disparar).toHaveBeenCalledWith(
      expect.objectContaining({ icon: 'error', title: t('sessionVerificationError'), text: t('sessionVerificationError') }),
    );
    expect(obtenerEstadoAlertas().dialogo).toBeNull();
  });
});

describe('alertas de Polo sin SweetAlert2: confirmaciones y cuota', () => {
  it('[W-ALE-03] confirmDestructiveAction en polo resuelve true al aceptar y false al cancelar, sin Swal', async () => {
    setBackendConfig(POLO);
    const aceptada = confirmDestructiveAction('¿Borrar?', 'Se borra para siempre.', 'Borrar');
    expect(obtenerEstadoAlertas().dialogo).toEqual({
      tipo: 'confirmar',
      titulo: '¿Borrar?',
      texto: 'Se borra para siempre.',
      accion: 'Borrar',
    });
    responderDialogo(true);
    expect(await aceptada).toBe(true);

    const cancelada = confirmDestructiveAction('¿Borrar?', 'Se borra para siempre.', 'Borrar');
    responderDialogo(false);
    expect(await cancelada).toBe(false);
    expect(disparar).not.toHaveBeenCalled();
  });

  it('[W-ALE-04] un diálogo nuevo resuelve en false la confirmación pendiente', async () => {
    setBackendConfig(POLO);
    const pendiente = confirmDestructiveAction('¿Borrar?', 'Se borra para siempre.', 'Borrar');
    mostrarDialogoInfo('Aviso', 'Texto del aviso');
    expect(await pendiente).toBe(false);
    expect(obtenerEstadoAlertas().dialogo).toEqual({ tipo: 'info', titulo: 'Aviso', texto: 'Texto del aviso' });
  });

  it('[W-ALE-12] showStorageQuotaError en polo deja un diálogo informativo con los textos de cuota', async () => {
    setBackendConfig(POLO);
    await showStorageQuotaError();
    expect(disparar).not.toHaveBeenCalled();
    expect(obtenerEstadoAlertas().dialogo).toEqual({
      tipo: 'info',
      titulo: t('alertQuotaTitle'),
      texto: t('alertQuotaText'),
    });
  });
});
