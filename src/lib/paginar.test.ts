import { describe, expect, it } from 'vitest';
import { todas } from './paginar';

const base = Array.from({ length: 2300 }, (_, i) => i);
describe('todas', () => {
  it('reúne todas las filas, aunque el servidor entregue menos de las pedidas', async () => {
    for (const tope of [1000, 400]) {
      const r = await todas<number>(async (d, h) => ({ data: base.slice(d, Math.min(h + 1, d + tope)), error: null, count: base.length }));
      expect(r.data).toEqual(base);
    }
  });
  it('sin conteo se detiene en la última parte', async () => {
    expect((await todas<number>(async (d, h) => ({ data: base.slice(d, h + 1), error: null }))).data).toHaveLength(2300);
  });
  it('un error no devuelve datos a medias', async () => {
    const r = await todas<number>(async (d) => (d ? { data: null, error: { message: 'corte' } } : { data: base.slice(0, 1000), error: null, count: 2300 }));
    expect(r).toEqual({ data: [], error: { message: 'corte' } });
  });
});
