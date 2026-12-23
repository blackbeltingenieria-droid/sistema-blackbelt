import { describe, expect, it } from 'vitest';
import { equipo, PROCESOS_EN_PAUSA, procesosActivos } from '../areas/estructura';
import { permite } from './acceso';
import { CATALOGO, CATALOGO_POR_COD } from './catalogo';
import { APOYO, CLAVES, EN_PAUSA, PASOS, clavesDe } from './investigacion';

describe('indicadores de Investigación y Desarrollo', () => {
  it('cada indicador del catálogo es clave, de apoyo o está en pausa, una sola vez', () => {
    const todos = [...CLAVES, ...APOYO, ...Object.keys(EN_PAUSA)];
    expect([...todos].sort()).toEqual(CATALOGO.map((i) => i.cod).sort()); expect(CLAVES.size).toBe(13);
  });
  it('las cuatro personas llevan entre tres y cinco, y ninguno es de una línea en pausa', () => {
    expect(PASOS.map((p) => p.persona).sort()).toEqual([...equipo].sort());
    for (const p of equipo) { expect(clavesDe(p).length).toBeGreaterThanOrEqual(3); expect(clavesDe(p).length).toBeLessThanOrEqual(5); }
    for (const c of CLAVES) expect(PROCESOS_EN_PAUSA.has(CATALOGO_POR_COD.get(c)!.proceso)).toBe(false);
  });
  it('nadie queda sin procesos por registrar al pausar las otras líneas', () => {
    expect(procesosActivos).toHaveLength(12); expect(new Set(procesosActivos.map((t) => t.persona))).toEqual(new Set(equipo));
  });
  it('Teddy y Jeferson leen la meta de los suyos, sin editarla ni ver las de ganancia', () => {
    for (const [perfil, persona] of [['investigacion', 'Teddy'], ['marketing', 'Jeferson']] as const) {
      const actor = { id: 1, perfil, gerente: false };
      for (const cod of clavesDe(persona)) { expect(permite(actor, 'metas', { indicador: cod }, [])).toBe(true); expect(permite(actor, 'metas', { indicador: cod }, [], true)).toBe(false); }
      for (const cod of clavesDe('Henry')) for (const t of ['metas', 'mediciones'] as const) expect(permite(actor, t, { indicador: cod }, [])).toBe(false);
    }
  });
});
