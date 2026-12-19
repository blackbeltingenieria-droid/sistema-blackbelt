import { describe, expect, it } from 'vitest';
import { CATALOGO, MANUALES } from './catalogo';
import { calcularIndicadores, type Datos } from './indicadores';

const vacio = (): Datos => ({ contactos: [], casos: [], partes: [], entregas: [], encuestas: [], muestreos: [], no_conformidades: [], reclamos: [], acuerdos: [], metas: [] });

describe('catálogo del portafolio', () => {
  it('tiene los 35 indicadores con código único', () => {
    expect(CATALOGO).toHaveLength(35);
    expect(new Set(CATALOGO.map((i) => i.cod)).size).toBe(35);
    expect(new Set(CATALOGO.map(i=>i.proceso)).size).toBe(16);
    for (const i of CATALOGO) expect(i.cod).toMatch(/^[EMS]\.\d{2}\.I\d{2}$/);
  });
  it('los automáticos son exactamente los que calcula el sistema', () => {
    const calculados = calcularIndicadores(vacio(), '2026-12', '2026-12-31').filter((i) => i.origen === 'auto').map((i) => i.cod).sort();
    expect(CATALOGO.filter((i) => i.origen === 'auto').map((i) => i.cod).sort()).toEqual(calculados);
    expect(calculados).toHaveLength(18);
    expect(MANUALES).toHaveLength(17);
  });
});
