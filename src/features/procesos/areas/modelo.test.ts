import { expect, it } from 'vitest';
import { SEED_AREAS, SEED_BUSINESS_UNITS } from '../../catalogs/services/seed-data';
import { buildMovements,buildBudgets } from '../../demo/finance';
import { enrichMovement } from '../../movements/domain/movement-rules';
import { NOMBRES } from '../domain/mapa';
import { procesosUnicos, avanceArea, estructura, asignaciones, demoRegistros, equipo, finanzas, guardarSemana, mapa, resumen, semanas } from './modelo';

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

it('agrupa las áreas sin repetir procesos ni sumar sobrecumplimiento',()=>{
  expect(estructura.flatMap(g=>g.codigos).sort()).toEqual(SEED_AREAS.map(a=>a.code).sort());
  expect(procesosUnicos).toHaveLength(Object.keys(NOMBRES).length);
  const [a,b,c]=procesosUnicos;
  const datos=[{...filas[0],id:a.id,cantidad:a.meta*2},{...filas[0],id:b.id,cantidad:b.meta/2}];
  const area=avanceArea([a,b,{...c,meta:0}],datos,'2026-12-14');
  expect(area).toMatchObject({promedio:75,cumplidas:1,total:2});
  expect(area.personas.flatMap(p=>p.sinMeta)).toHaveLength(1);
  expect(area.personas.flatMap(p=>p.sinSemana).length).toBeGreaterThan(0);
});
