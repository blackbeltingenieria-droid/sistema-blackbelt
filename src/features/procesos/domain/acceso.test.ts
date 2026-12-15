import { describe, expect, it } from 'vitest';
import { permite } from './acceso';

const calidad = { id: 2, perfil: 'calidad', gerente: false } as const;
const marketing = { id: 3, perfil: 'marketing', gerente: false } as const;
const investigacion = { id: 4, perfil: 'investigacion', gerente: false } as const;

describe('Acceso al módulo de procesos', () => {
  it('limita la edición de indicadores a su área', () => {
    const alianza = { indicador: 'E.04.I01' };
    expect(permite(investigacion, 'mediciones', alianza, [], true)).toBe(true);
    expect(permite(marketing, 'mediciones', alianza, [], true)).toBe(false);
    expect(permite(investigacion, 'mediciones', { indicador: 'E.03.I02' }, [], true)).toBe(false);
    const expediente = { indicador: 'S.03.I01' };
    expect(permite(calidad, 'mediciones', expediente, [], true)).toBe(true);
    expect(permite(marketing, 'mediciones', expediente, [], true)).toBe(false);
    expect(permite(calidad, 'metas', expediente, [], true)).toBe(false);
    expect(permite(marketing, 'mediciones', { indicador: 'E.03.I02' }, [], true)).toBe(true);
  });

  it('comprueba la cuenta asignada a cada caso y compromiso', () => {
    const casos = [{ id: 1, responsable_id: 4 }, { id: 2, responsable_id: 5 }];
    expect(permite(investigacion, 'entregas', { caso_id: 1 }, casos, true)).toBe(true);
    expect(permite(investigacion, 'partes', { caso_id: 2 }, casos)).toBe(false);
    expect(permite(calidad, 'seguimiento', { responsable_id: 3 }, casos)).toBe(false);
    expect(permite(marketing, 'seguimiento', { responsable_id: 3 }, casos)).toBe(true);
  });

  it('exige autorización de gerencia para acceder a todos los registros', () => {
    const perfil = { id: 1, perfil: 'gerencia', gerente: false } as const;
    expect(permite(perfil, 'mediciones', { indicador: 'S.01.I02' }, [])).toBe(false);
    expect(permite({ ...perfil, gerente: true }, 'mediciones', { indicador: 'S.01.I02' }, [])).toBe(true);
  });
});
