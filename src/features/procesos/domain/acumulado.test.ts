import { expect, it } from 'vitest';
import { consolidar, vinculadas } from './acumulado';
import { periodo, type Objetivo } from './objetivos';

function objetivo(id:number, fecha:string, valores:number[] = []): Objetivo {
  const frecuencia = id === 1 ? 'Mes' : 'Semana';
  return { id, frecuencia, ...periodo(fecha,frecuencia), responsable:3, proceso:'M.02',
    indicador:'Informes revisados', nombre:'Revisar informes', meta:30, unidad:'informes', menor:false,
    avances:valores.map(valor => ({valor,fecha,autor:'Teddy',nota:''})) };
}
const mes = objetivo(1,'2026-12-01');
const semana = objetivo(2,'2026-12-14',[5,3]);

it('usa el último total de cada semana, conserva el histórico y no acumula entre lecturas', () => {
  const plan = [objetivo(1,'2026-12-01',[18]), semana, objetivo(3,'2026-12-07',[15,7])];
  expect(consolidar(plan)[0].avances.map(a=>a.valor)).toEqual([20,18]);
  expect(consolidar(plan)[0].avances[0].valor).toBe(20);
  expect(plan[0].avances[0].valor).toBe(18);
});
it('asigna la semana que cruza de año al mes de su lunes', () => {
  const cruce = objetivo(2,'2027-01-02',[4]);
  expect(vinculadas(mes,cruce)).toBe(true);
  expect(vinculadas(objetivo(1,'2027-01-01'),cruce)).toBe(false);
});
it('no mezcla responsables, unidades, indicadores, procesos ni magnitudes no acumulables', () => {
  for (const cambio of [{responsable:4},{proceso:'E.04'},{unidad:'horas'},{indicador:'Propuestas'},{noSumar:true},{menor:true}]) {
    expect(vinculadas(mes,{...semana,...cambio})).toBe(false);
  }
  for (const unidad of ['%', 'porcentaje', 'promedio']) {
    expect(vinculadas({...mes,unidad},{...semana,unidad})).toBe(false);
  }
});
it('diferencia cero de un período sin datos y mantiene las mediciones independientes', () => {
  expect(consolidar([mes,objetivo(2,'2026-12-07')])[0].avances).toHaveLength(0);
  expect(consolidar([mes,objetivo(2,'2026-12-07',[0])])[0].avances[0].valor).toBe(0);
  expect(consolidar([objetivo(1,'2026-12-01',[8]),{...semana,noSumar:true}])[0].avances[0].valor).toBe(8);
});
