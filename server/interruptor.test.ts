import type { ServerResponse } from 'node:http';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const diario = vi.hoisted(() => vi.fn(async () => {}));
vi.mock('./recordatorios.js', () => ({ configurado: () => true, diario, enviar: vi.fn(), equipo: () => new Set([1, 2]) }));
import handler from '../api/recordatorios';

async function pedir(url: string, authorization?: string) {
  let cuerpo: string | undefined;
  const res = { statusCode: 0, setHeader() {}, end: (d?: string) => { cuerpo = d; } };
  await handler({ method: 'GET', url, headers: { authorization } } as never, res as unknown as ServerResponse);
  return { codigo: res.statusCode, datos: cuerpo ? JSON.parse(cuerpo) : undefined };
}

describe('interruptor del correo diario', () => {
  beforeEach(() => {
    diario.mockClear(); vi.unstubAllEnvs();
    vi.stubEnv('VERCEL_ENV', 'production'); vi.stubEnv('CRON_SECRET', 'x'); vi.stubEnv('POSTGRES_URL', 'x');
  });
  it('sin el interruptor la tarea programada no envía nada', async () => {
    expect((await pedir('/api/recordatorios', 'Bearer x')).codigo).toBe(204);
    expect(diario).not.toHaveBeenCalled();
    expect((await pedir('/api/recordatorios?estado=1')).datos.automatico).toBe(false);
  });
  it('encendido, envía una vez y solo a la tarea programada', async () => {
    vi.stubEnv('CORREO_AUTOMATICO', '1');
    expect((await pedir('/api/recordatorios')).codigo).toBe(401);
    expect(diario).not.toHaveBeenCalled();
    expect((await pedir('/api/recordatorios', 'Bearer x')).codigo).toBe(204);
    expect(diario).toHaveBeenCalledTimes(1);
  });
});
