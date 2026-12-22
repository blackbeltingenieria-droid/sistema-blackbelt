import { expect, it } from 'vitest';
import { desdeElPrimero, historiaArea, nivelDe, resultados, tendencia, totales } from './historia';
import { procesosUnicos, type Registro } from './modelo';

const t = { ...procesosUnicos.find((x) => x.codigo === 'E.03')!, meta: 20 }; const suya = (x: { id: string }) => x.id === t.id;
const reg = (semana: string, cantidad: number): Registro => ({ id: t.id, semana, fecha: semana, horas: 5, cantidad, gasto: 0, actividades: [], nota: '' });
const meses = [{ mes: '2026-10', tareas: [t], registros: [reg('2026-10-05', 6), reg('2026-10-12', 4)] }, { mes: '2026-11', tareas: [t], registros: [reg('2026-11-02', 20)] }, { mes: '2026-12', tareas: [t], registros: [reg('2026-12-07', 10)] }];
const h = historiaArea(meses, suya, [], [], [], '2026-12-15');

it('resume cada mes y suma el total del área', () => {
  expect(h.map((m) => m.avance)).toEqual([50, 100, 50]); expect(h.map((m) => m.nivel).slice(0, 2)).toEqual(['bajo', 'bien']);
  expect(totales(h)).toEqual({ costo: 0, horas: 20, cumplidas: 1, total: 3 });
});
it('el mes en curso se compara con lo transcurrido y no entra en la tendencia', () => {
  expect(h[2].enCurso).toBe(true); expect(h[2].nivel).toBe('bien'); expect(tendencia(h)).toMatchObject({ cambio: 50, sentido: 'mejora' }); expect(tendencia(h.slice(1))).toBeNull();
});
it('un mes sin registro no es un cero', () => {
  const [m] = historiaArea([{ mes: '2026-10', tareas: [t], registros: [] }], suya, [], [], [], '2026-12-15');
  expect(m.avance).toBeNull(); expect(m.nivel).toBe('sin_dato'); expect(nivelDe(0, null)).toBe('bajo');
  expect(resultados([{ mes: '2026-10', tareas: [t], registros: [] }], suya)[0].porMes[0].cantidad).toBeNull();
});
it('acumula lo logrado y empieza en el primer mes con datos', () => {
  expect(resultados(meses, suya)[0].total).toBe(40); expect(desdeElPrimero(['2026-12', '2026-10', '2026-11'], (m) => m >= '2026-11')).toEqual(['2026-11', '2026-12']);
});
