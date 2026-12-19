import { expect, it } from 'vitest';
import { resumenAvance, resumenMensual } from './avance';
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

function mensual(valores:number[], id=1):Objetivo {
  return {...objetivo(valores), id, responsable:id, frecuencia:'Mes', inicio:'2026-12-01', fin:'2026-12-31'};
}
it('promedia todos los objetivos del mes sin sumar objetivos semanales al denominador',()=>{
  const plan = [mensual([]), mensual([5],2), objetivo([3,1]), {...mensual([2],3),inicio:'2026-11-01'}];
  expect(resumenMensual(plan,'2026-12')).toEqual({total:2,cumplidos:1,sinDato:0,avance:80,cumplimiento:50});
  expect(resumenMensual([...plan,mensual([],4)],'2026-12')).toMatchObject({avance:53.3,cumplimiento:33.3,sinDato:1});
});
it('mantiene un mes vacío o sin registros separado de un resultado real de cero',()=>{
  expect(resumenMensual([objetivo([5])],'2026-12')).toMatchObject({total:0,avance:null,cumplimiento:null});
  expect(resumenMensual([mensual([])],'2026-12')).toMatchObject({sinDato:1,avance:null,cumplimiento:null});
  expect(resumenMensual([mensual([0])],'2026-12')).toMatchObject({avance:0,cumplimiento:0});
});
