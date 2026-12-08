import { afterEach, describe, expect, it, vi } from 'vitest';
import { showImageTypeError } from './alerts';
import { resolveBackendConfig, setBackendConfig } from './backendConfig';

const { disparar } = vi.hoisted(() => ({ disparar: vi.fn() }));
vi.mock('sweetalert2', () => ({ default: { fire: disparar } }));

const N8N = resolveBackendConfig({ backend: 'n8n' }, undefined);

afterEach(() => {
  setBackendConfig(N8N);
  vi.restoreAllMocks();
  disparar.mockReset();
});

describe('avisos de SweetAlert2 que fallan', () => {
  it('si Swal.fire rechaza, el motivo queda en console.warn con el contexto [alerts]', async () => {
    setBackendConfig(N8N);
    const motivoDelRechazo = new Error('SweetAlert2 no disponible');
    disparar.mockRejectedValue(motivoDelRechazo);
    const avisosEnConsola = vi.spyOn(console, 'warn').mockImplementation(() => {});

    await showImageTypeError('application/pdf');

    await vi.waitFor(() => {
      expect(avisosEnConsola).toHaveBeenCalledWith(expect.stringContaining('[alerts]'), motivoDelRechazo);
    });
  });
});
