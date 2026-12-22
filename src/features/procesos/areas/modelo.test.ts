import { expect, it } from 'vitest';
import { SEED_AREAS, SEED_BUSINESS_UNITS } from '../../catalogs/services/seed-data';
import { buildMovements,buildBudgets } from '../../demo/finance';
import { enrichMovement } from '../../movements/domain/movement-rules';
import { NOMBRES } from '../domain/mapa';
import { procesosUnicos, avanceArea, estructura, grupoDe, asignaciones, demoRegistros, equipo, finanzas, guardarSemana, mapa, resumen, ritmoEsperado, semanas } from './modelo';

const mes='2026-12',hoy='2026-12-19';
const filas=demoRegistros(mes,hoy);
it('cubre todas las áreas financieras, los procesos y los perfiles del catálogo',()=>{
  expect(Object.keys(mapa).sort()).toEqual(SEED_AREAS.map(a=>a.code).sort());
  expect([...new Set(asignaciones.map(t=>t.codigo))].sort()).toEqual(Object.keys(NOMBRES).sort());
  expect(new Set(asignaciones.map(t=>t.persona))).toEqual(new Set(equipo));
  for(const t of asignaciones)expect(filas.some(r=>r.id===t.id)).toBe(true);
});
it('no duplica correcciones ni acepta registros ajenos o futuros',()=>{
  const r={...filas[0],horas:2,cantidad:4,gasto:25};
  const t=asignaciones.find(a=>a.id===r.id)!;
  const lista=guardarSemana(filas,r,t.persona,hoy);
  expect(lista).toHaveLength(filas.length);
  expect(guardarSemana(lista,r,t.persona,hoy)).toEqual(lista);
  expect(()=>guardarSemana(lista,r,'otro',hoy)).toThrow();
  expect(()=>guardarSemana(lista,{...r,semana:'2026-12-28'},t.persona,hoy)).toThrow();
  expect(()=>guardarSemana(lista,{...r,gasto:-1},t.persona,hoy)).toThrow();
  expect(()=>guardarSemana(lista,{...r,cantidad:0.5},t.persona,hoy)).toThrow();
  expect(semanas(mes)).toEqual(['2026-12-07','2026-12-14','2026-12-21','2026-12-28']);
});
it('separa actividades de áreas diferentes que comparten un proceso',()=>{
  const t=asignaciones.find(t=>t.id==='MKT/E.03')!;
  const r={...filas[0],id:t.id,semana:'2026-12-14',horas:8,gasto:15,cantidad:4,actividades:[]};
  const resultado=resumen([r,{...r,id:'U05-MER/E.03'}],[t]);
  expect(resultado.estimado).toBe(215);
  expect(resultado.cantidad).toBe(4);
});
it('reconcilia el costo con movimientos validados y presupuestos del sistema',()=>{
  const base=buildMovements();
  const movs=base.map(m=>enrichMovement(m,SEED_BUSINESS_UNITS.find(u=>u.id===m.business_unit_id)!.code));
  const presupuestos=buildBudgets(base);
  const ids=SEED_AREAS.map(a=>a.id);
  const total=finanzas(mes,ids,movs,presupuestos);
  expect(total.costo).toBe(10583.40);
  expect(total.filas).toHaveLength(22);
  expect(total.uso).toBeCloseTo(74.17,2);
  expect(ids.reduce((s,id)=>s+finanzas(mes,[id],movs,presupuestos).costo,0)).toBeCloseTo(total.costo);
  expect(finanzas(mes,[],movs,presupuestos).uso).toBeNull();
  const x=total.filas[0];
  expect(finanzas(mes,[x.area_id],[x,{...x,record_type:'PAGO'},{...x,control:'INCOMPLETO'}],[]).costo).toBe(x.amount);
});

it('consolida cuatro áreas sin omitir ni duplicar categorías o procesos',()=>{
  expect(estructura).toHaveLength(4);
  expect(estructura.flatMap(g=>g.codigos).sort()).toEqual(SEED_AREAS.map(a=>a.code).sort());
  expect(new Set(asignaciones.map(t=>grupoDe(t.area)+'/'+t.codigo)).size).toBe(Object.keys(NOMBRES).length);
});

it('presenta una ficha por proceso y conserva horas y costos de la simulación',()=>{
  const registros=demoRegistros(mes,'2026-12-21',true);
  expect(new Set(procesosUnicos.map(t=>t.codigo)).size).toBe(procesosUnicos.length);
  expect(procesosUnicos).toHaveLength(16);
  expect(new Set(registros.map(r=>r.id+r.semana)).size).toBe(registros.length);
  expect(resumen(registros,procesosUnicos)).toMatchObject({horas:425,estimado:15853});
  const direccion=procesosUnicos.filter(t=>t.area==='DIR');
  const antes=avanceArea(direccion,registros,'2026-12-21');
  expect(antes.promedio).toBeCloseTo(82.5);
  expect(antes.personas.map(p=>p.sinSemana.length)).toEqual([1,1]);
  const semana={...registros[0],id:'DIR/E.04',semana:'2026-12-21',actividades:[],cantidad:5,horas:3};
  const guardados=guardarSemana(registros,semana,'Teddy',semana.semana);
  expect(avanceArea(direccion,guardados,semana.semana).promedio).toBeCloseTo(95);
  const correccion=guardarSemana(guardados,{...semana,cantidad:0},'Teddy',semana.semana);
  const actualizado=avanceArea(direccion,correccion,semana.semana);
  expect(actualizado.promedio).toBeCloseTo(82.5);
  expect(actualizado.personas.find(p=>p.persona==='Teddy')).toMatchObject({sinSemana:[],pendientes:[{faltan:1}]});
  expect(avanceArea(direccion,registros,'').personas.every(p=>!p.sinSemana.length)).toBe(true);
});
it('lo no registrado no cuenta como cero y el mes abierto se compara con su ritmo',()=>{
  const direccion=procesosUnicos.filter(t=>t.area==='DIR');
  expect(avanceArea(direccion,[],'')).toMatchObject({promedio:null,sinDatos:2,total:2,cumplidas:0});
  const fila={...demoRegistros(mes,'2026-12-21',true)[0],id:'DIR/E.04',semana:'2026-12-07',actividades:[],horas:1};
  const meta=direccion.find(t=>t.id==='DIR/E.04')!.meta;
  expect(avanceArea(direccion,[{...fila,cantidad:meta}],'')).toMatchObject({promedio:100,sinDatos:1,cumplidas:1});
  expect(avanceArea(direccion,[{...fila,cantidad:0}],'')).toMatchObject({promedio:0,sinDatos:1});   // cero registrado sí es cero
  expect(ritmoEsperado('2026-12','2026-12-21')).toEqual({pct:50,cerradas:2,total:4});
  expect(ritmoEsperado('2026-12','2026-12-08')).toBeNull();
  expect(ritmoEsperado('2026-11','2026-12-08')).toBeNull();
});

it('un proceso sin meta no cuenta en el avance, pero su semana sí se pide',()=>{
  const [a,b,x]=procesosUnicos; const fila=demoRegistros(mes,'2026-12-21',true)[0];
  const area=avanceArea([a,b,{...x,meta:0}],[{...fila,id:a.id,cantidad:a.meta*2},{...fila,id:b.id,cantidad:b.meta/2}],'2026-12-14');
  expect(area).toMatchObject({promedio:75,cumplidas:1,total:2});
  expect(area.personas.flatMap(p=>p.sinMeta)).toHaveLength(1);
  expect(area.personas.flatMap(p=>p.sinSemana).some(m=>m.t.id===x.id)).toBe(true);
});
