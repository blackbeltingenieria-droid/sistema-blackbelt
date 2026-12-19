import { expect, it } from 'vitest';
import { resumenAvance } from './avance';
import type { Objetivo } from './objetivos';

function objetivo(valores: number[], meta = 5, menor = false): Objetivo {
  return { id:1, nombre:'Plan', proceso:'E.01', indicador:'Fichas', unidad:'fichas', meta, menor,
    responsable:1, inicio:'2026-12-14', fin:'2026-12-20', frecuencia:'Semana',
    avances:valores.map(valor => ({valor, nota:'', fecha:'2026-12-18', autor:'Johann'})) };
}

it('separa avance de cumplimiento y usa el último total', () => {
  expect(resumenAvance([objetivo([3,1])])).toEqual({avance:60, cumplidos:0, total:1, sinDato:0});
  expect(resumenAvance([objetivo([5,3])])).toMatchObject({avance:100, cumplidos:1});
});
it('pondera por igual y no compensa con excedentes', () => {
  expect(resumenAvance([objetivo([9]), objetivo([3])])).toMatchObject({avance:80, cumplidos:1});
  expect(resumenAvance([objetivo([5]), objetivo([])])).toMatchObject({avance:50, sinDato:1});
});
it('distingue ausencia de objetivos, falta de datos y cero', () => {
  expect(resumenAvance([])).toMatchObject({total:0, avance:null});
  expect(resumenAvance([objetivo([])])).toMatchObject({sinDato:1, avance:null});
  expect(resumenAvance([objetivo([0])])).toMatchObject({sinDato:0, avance:0});
});
it('acepta límites de cero y evita mostrar 100 antes de cumplir', () => {
  expect(resumenAvance([objetivo([0],0,true), objetivo([2],0,true)])).toMatchObject({avance:50, cumplidos:1});
  expect(resumenAvance([objetivo([999],1000)])).toMatchObject({avance:99, cumplidos:0});
});
