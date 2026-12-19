import { describe, expect, it } from 'vitest';
import { estado, periodo, registrarAvance, validarObjetivo, type Objetivo } from './objetivos';

const meta: Objetivo = {
  id:1, proceso:'S.05', nombre:'Evitar fallas', indicador:'Incidentes', unidad:'casos',
  meta:0, menor:true, responsable:3, frecuencia:'Semana', avances:[], ...periodo('2026-12-16','Semana'),
};
const dato = {valor:0, fecha:'2026-12-16', autor:'Teddy', nota:''};

describe('Objetivos de corto plazo', () => {
  it('respeta semanas completas entre años y meses bisiestos', () => {
    expect(periodo('2027-01-03','Semana')).toEqual({inicio:'2026-12-28',fin:'2027-01-03'});
    expect(periodo('2024-01-31','Mes',1)).toEqual({inicio:'2024-02-01',fin:'2024-02-29'});
  });
  it('distingue cero de falta de registro y mantiene el historial', () => {
    expect(estado(meta,'2026-12-21')).toBe('Vencido sin dato');
    const primero = registrarAvance(meta,dato,3,false);
    expect(estado(primero,dato.fecha)).toBe('En meta');
    const segundo = registrarAvance(primero,{...dato,valor:2},1,true);
    expect(estado(segundo,'2026-12-21')).toBe('Fuera de meta');
    expect(segundo.avances.map(a=>a.valor)).toEqual([2,0]);
  });
  it('impide editar avances ajenos o futuros y rechaza porcentajes inválidos', () => {
    expect(()=>registrarAvance(meta,dato,4,false)).toThrow();
    expect(()=>registrarAvance(meta,{...dato,fecha:'2026-12-13'},3,false)).toThrow();
    expect(()=>registrarAvance({...meta,unidad:'%'},{...dato,valor:101},3,false)).toThrow();
  });
  it('evita duplicados dentro de cada período', () => {
    expect(validarObjetivo({...meta,id:2},[meta])).toContain('Ya existe');
    expect(validarObjetivo({...meta,id:2,...periodo(meta.inicio,'Semana',1)},[meta])).toBe('');
  });
});
