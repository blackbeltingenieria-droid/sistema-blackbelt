import { describe, expect, it } from 'vitest';
import { ponerDia, repartir, sumar } from './dias';
import type { Registro } from './modelo';

const HOY = '2026-12-23'; const dia = (d: string, horas: number, cantidad = 1) => ({ dia: d, horas, cantidad, actividades: ['Editar videos'], nota: '' });
describe('registro por día', () => {
  it('la semana es la suma de sus días y corregir un día no lo duplica', () => {
    let r = ponerDia(undefined, 'MKT/E.03', dia('2026-12-21', 3, 2), undefined, 0, '2026-12-21'); r = ponerDia(r, r.id, dia('2026-12-22', 2.5), 1, 0, HOY); r = ponerDia(r, r.id, dia('2026-12-21', 4, 3), 2, 0, HOY);
    expect(r).toMatchObject({ semana: '2026-12-21', horas: 6.5, cantidad: 4 }); expect(r.dias).toHaveLength(2);
    // El lunes se anotó el mismo lunes; el martes, un día después.
    expect(r.dias!.map((d) => d.anotado)).toEqual(['2026-12-21', HOY]);
  });
  it('rechaza días futuros, más de 24 horas y cantidades con decimales', () => {
    expect(() => ponerDia(undefined, 'x', dia('2026-12-24', 1), undefined, 0, HOY)).toThrow('ya llegó');
    expect(() => ponerDia(undefined, 'x', dia(HOY, 5), undefined, 20, HOY)).toThrow('24'); expect(() => ponerDia(undefined, 'x', dia(HOY, 5, 1.5), undefined, 0, HOY)).toThrow('Revise');
  });
  it('repartir una semana de ejemplo conserva horas y resultados y no usa días futuros', () => {
    for (const horas of [1, 7, 13, 20]) for (const id of ['MKT/E.03', 'DIR/E.01', 'MKT/M.01']) {
      const r: Registro = { id, semana: '2026-12-21', horas, cantidad: 7, gasto: 0, actividades: ['a', 'b'], nota: '', fecha: HOY }; const d = repartir(r, 'Henry', HOY);
      expect(sumar(d)).toMatchObject({ horas, cantidad: 7 }); expect(d.every((x) => x.dia >= r.semana && x.dia <= HOY && x.horas >= 0 && x.anotado <= HOY)).toBe(true); expect(new Set(d.map((x) => x.dia)).size).toBe(d.length);
    }
  });
});
