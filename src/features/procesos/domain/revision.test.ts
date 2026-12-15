import { describe, expect, it } from 'vitest';

import { calcularIndicadores } from './indicadores';
import { corresponde, revisar } from './revision';

describe('Revisión mensual', () => {
  it('separa los cierres programados de los registros por evento', () => {
    expect(corresponde('Trimestral', '2026-11')).toBe(false);
    expect(corresponde('Trimestral', '2026-09')).toBe(true);
    expect(corresponde('Semestral', '2026-09')).toBe(false);
    expect(corresponde('Semestral', '2026-12')).toBe(true);
    expect(corresponde('Por proyecto', '2026-12')).toBe(false);
    expect(corresponde('Mensual', '2026-11')).toBe(true);
  });

  it('solo vincula las acciones correctivas del indicador y periodo revisados', () => {
    const indicadores = calcularIndicadores({ contactos: [], casos: [], partes: [], entregas: [], encuestas: [], muestreos: [], no_conformidades: [], reclamos: [], acuerdos: [], metas: [] }, '2026-12', '2026-12-14');
    const accion = { indicador: 'S.01.I02', periodo: '2026-12', tipo: 'accion' };
    const filas = revisar(indicadores, [accion, { ...accion, periodo: '2026-11' }, { ...accion, tipo: 'objetivo' }], '2026-12');
    expect(filas.find((i) => i.cod === accion.indicador)?.acciones).toEqual([accion]);
    expect(filas.flatMap((i) => i.acciones)).toHaveLength(1);
  });
});
