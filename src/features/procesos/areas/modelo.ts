import { PRESENTACION } from '../../../lib/demo-mode';
import type { DbBudget } from '../../../types/database';
import type { EnrichedMovement } from '../../movements/types';
import { isEligible } from '../../movements/domain/movement-rules';
import { periodo } from '../domain/objetivos';

import { asignaciones, procesosUnicos, type Encargo } from './estructura';
export * from './estructura';
import type { Dia } from './dias';
export type Registro={/** Detalle por día; las horas y la cantidad son su suma. */dias?:Dia[];/** Total que la semana tenía antes de registrarse por día. */sin_dia?:{horas:number;cantidad:number}|null;version?:number;id:string;semana:string;horas:number;cantidad:number;gasto:number;actividades:string[];nota:string;fecha:string;/** Costo de personal ya calculado; reemplaza horas × tarifa. */costo?:number};
export function semanas(mes:string){
  const {inicio,fin}=periodo(mes+'-01','Mes');
  const lista:string[]=[];
  for(let d=periodo(inicio,'Semana').inicio;d<=fin;d=periodo(d,'Semana',1).inicio) if(d>=inicio) lista.push(d);
  return lista;
}

export function avanceArea(tareas:Encargo[],lista:Registro[],semana:string){
  const todas=tareas.map(t=>{
    const {cantidad,registros}=resumen(lista,[t]);
    return {t,registrado:registros.length>0,aporte:t.meta>0?Math.min(1,cantidad/t.meta):0,faltan:Math.max(0,t.meta-cantidad),
      sinSemana:!!semana&&!(PRESENTACION&&t.codigo==='M.02')&&!registros.some(r=>r.semana===semana)};
  });
  // Sin meta no hay avance que medir, pero la semana se registra igual.
  const metas=todas.filter(m=>m.t.meta>0);
  // Lo no registrado no es cero: se cuenta aparte y no baja el promedio.
  const conDatos=metas.filter(m=>m.registrado);
  const promedio=conDatos.length?100*conDatos.reduce((s,m)=>s+m.aporte,0)/conDatos.length:null;
  const personas=[...new Set(todas.map(m=>m.t.persona))].map(persona=>{
    const propias=todas.filter(m=>m.t.persona===persona);
    return {persona,sinMeta:propias.filter(m=>!m.t.meta),pendientes:propias.filter(m=>m.faltan),sinSemana:propias.filter(m=>m.sinSemana)};
  });
  return {promedio,sinDatos:metas.length-conDatos.length,personas,cumplidas:metas.filter(m=>!m.faltan).length,total:metas.length};
}

export function demoRegistros(mes:string,hoy:string,presentacion=false){
  const lista:Registro[]=[];
  const actual=periodo(hoy,'Semana').inicio;
  for(const s of semanas(mes)){
    if(s>actual) continue;
    asignaciones.forEach((a,i)=>{
      const n=i+Number(s.slice(-2));
      if(presentacion){
        const proceso=procesosUnicos.find(t=>t.codigo===a.codigo&&t.persona===a.persona)!;
        const pendiente=s===actual && ['E.03','E.04','S.03','E.01'].includes(a.codigo);
        // Los centros de costo secundarios solo aportan horas y gastos simulados.
        // Si la semana está pendiente, se simulan en la última semana con registro.
        if(proceso.id!==a.id){
          const previa=lista.filter(r=>r.id===proceso.id).at(-1);
          if(previa){
            previa.horas+=3+n%6;
            previa.gasto+=n%3===0?25+n:0;
          }
          return;
        }
        if(pendiente)return;
        const actividades=a.actividades.filter((_,k)=>(n+k)%3!==0);
        const cantidad=a.id==='MKT/E.03'?10:Math.ceil(a.meta*(2+n%4)/10);
        lista.push({id:a.id,semana:s,fecha:s,horas:3+n%6,cantidad,
          gasto:n%3===0?25+n:0,actividades,nota:actividades.join(' y ')+'. '+a.resultado+' · '+cantidad});
        return;
      }
      if(s===actual && (i%3!==0 || a.area==='MKT'))return;
      lista.push({id:a.id,semana:s,fecha:s,horas:4+n%12,cantidad:Math.floor(a.meta*(1+n%4)/10),
        gasto:n%4===0?25+n:0,actividades:[a.actividades[n%a.actividades.length]],nota:'Ejemplo semanal'});
    });
  }
  return lista;
}

export function guardarSemana(lista:Registro[],r:Registro,actor:string,hoy:string){
  const a=asignaciones.find(x=>x.id===r.id);
  if(!a||actor!==a.persona)throw Error('Solo puede registrar su propio trabajo.');
  if(!/^\d{4}-\d{2}-\d{2}$/.test(r.semana)||r.semana>hoy||periodo(r.semana,'Semana').inicio!==r.semana)
    throw Error('Seleccione una semana que ya comenzó.');
  if(!Number.isFinite(r.horas)||r.horas<0||r.horas>168||!Number.isSafeInteger(r.cantidad)||r.cantidad<0||
    !Number.isFinite(r.gasto)||r.gasto<0||r.actividades.some(t=>!a.actividades.includes(t))) throw Error('Revise las cantidades y las actividades.');
  const otros=lista.filter(x=>x.id!==r.id||x.semana!==r.semana);
  const ids=new Set(asignaciones.filter(x=>x.persona===actor).map(x=>x.id));
  if(otros.reduce((n,x)=>n+(x.semana===r.semana&&ids.has(x.id)?x.horas:0),r.horas)>168)
    throw Error('La suma de horas de su semana supera las 168 horas.');
  return [{...r,fecha:hoy},...otros];
}
/** Avance esperado a hoy en un mes abierto, según sus semanas ya terminadas. Null si el mes cerró o no hay semanas terminadas. */
export function ritmoEsperado(mes:string,hoy:string){
  if(!hoy.startsWith(mes))return null;
  const lista=semanas(mes);const cerradas=lista.filter(s=>periodo(s,'Semana').fin<hoy).length;
  return cerradas?{pct:100*cerradas/lista.length,cerradas,total:lista.length}:null;
}
export function resumen(lista:Registro[],tareas:Encargo[]){
  const registros=lista.filter(r=>tareas.some(a=>a.id===r.id));
  const horas=registros.reduce((s,r)=>s+r.horas,0);
  const gastos=registros.reduce((s,r)=>s+r.gasto,0);
  const personal=registros.reduce((s,r)=>s+(r.costo??r.horas*(tareas.find(a=>a.id===r.id)?.tarifa??0)),0);
  const cantidad=registros.reduce((s,r)=>s+r.cantidad,0);
  return {horas,gastos,personal,estimado:personal+gastos,cantidad,registros};
}
export function finanzas(mes:string,ids:number[],movs:EnrichedMovement[],presupuestos:DbBudget[]){
  const filas=movs.filter(m=>m.mes===mes&&ids.includes(m.area_id)&&m.record_type==='COSTO_RECONOCIDO'&&isEligible(m));
  const costo=Math.round(filas.reduce((s,r)=>s+r.amount,0)*100)/100;
  const presupuesto=presupuestos.filter(b=>b.month===mes&&ids.includes(b.area_id)).reduce((s,r)=>s+r.cost_target,0);
  return {filas,costo,presupuesto,uso:presupuesto?100*costo/presupuesto:null};
}
export const numero=(n:number)=>n.toLocaleString('es-PE',{maximumFractionDigits:2});
export const soles=(n:number)=>'S/ '+n.toLocaleString('es-PE',{minimumFractionDigits:2,maximumFractionDigits:2});
export const fecha=(s:string)=>s.split('-').reverse().join('/');
