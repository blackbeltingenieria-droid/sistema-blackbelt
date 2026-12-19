import { consolidar } from '../src/features/procesos/domain/acumulado.js';
import { fraccion, resumenAvance, resumenMensual } from '../src/features/procesos/domain/avance.js';
import { periodo, type Objetivo } from '../src/features/procesos/domain/objetivos.js';
import { fecha, limpio } from './correo.js';

export type Cuenta = {id:number; nombre:string; email:string; admin:boolean};
export const esLunes = (hoy:string) => periodo(hoy,'Semana').inicio===hoy;
export const destinatarios = (cuentas:Cuenta[]) => cuentas.filter(c=>c.admin && (c.id===1 || c.id===2));

function tasa(n:number|null) {
  return n===null?'Sin datos':n.toLocaleString('es-PE')+' %';
}
export function balance(hoy:string, plan:Objetivo[], cuentas:Cuenta[]) {
  const semana=periodo(hoy,'Semana',-1);
  const mes=hoy.slice(0,7);
  const metas=consolidar(plan.filter(o=>o.inicio<=hoy));
  return cuentas.map(c=>{
    const propias=metas.filter(o=>o.responsable===c.id);
    const anteriores=propias.filter(o=>o.frecuencia==='Semana' && o.inicio===semana.inicio);
    const {cumplidos,total,sinDato}=resumenAvance(anteriores);
    const semanal=total===sinDato?null:Math.min(cumplidos===total?100:99.9,Math.round(1000*cumplidos/total)/10);
    const mensual=resumenMensual(plan.filter(o=>o.responsable===c.id && o.inicio<=hoy),mes);
    const vencidos=propias.filter(o=>o.fin<hoy && fraccion(o)!==1).sort((a,b)=>a.fin.localeCompare(b.fin));
    const abiertos=propias.filter(o=>o.fin>=hoy);
    const sinRegistro=abiertos.filter(o=>!o.avances.length);
    return {nombre:c.nombre.split(' ')[0],cumplidos,total,sinDato,semanal,mensual,vencidos,sinRegistro,
      faltaSemana:!abiertos.some(o=>o.frecuencia==='Semana')};
  });
}

function detalle(o:Objetivo) {
  const valor=o.avances[0]?.valor;
  const dato=valor===undefined?'Falta registrar el avance':valor+' '+o.unidad+' · '+(o.menor?'Máximo ':'Meta ')+o.meta+' '+o.unidad;
  return o.proceso+' · '+o.nombre+' ('+o.frecuencia+', '+fecha(o.fin)+') — '+dato;
}

export function informe(hoy:string, plan:Objetivo[], cuentas:Cuenta[]) {
  const semana=periodo(hoy,'Semana',-1);
  const subject='BLACKBELT · Informe gerencial del '+fecha(semana.inicio)+' al '+fecha(semana.fin);
  const url='https://sistema.blackbeltcorp.com/procesos?vista=objetivos';
  const intro='Cumplimiento = objetivos cumplidos ÷ objetivos asignados. Cifras al '+fecha(hoy)+'. El mes incluye los avances semanales vinculados.';
  const textos=[subject,intro];
  const tarjetas=balance(hoy,plan,cuentas).map(p=>{
    const semanal=p.total?tasa(p.semanal)+' · '+p.cumplidos+' de '+p.total+' cumplidos · '+p.sinDato+' sin registro':'Sin objetivos asignados';
    const mes=p.mensual.total?tasa(p.mensual.cumplimiento)+' · '+p.mensual.cumplidos+' de '+p.mensual.total+' cumplidos · '+p.mensual.sinDato+' sin registro':'Sin objetivos asignados';
    const lineas=['Mes en curso · '+mes,'Vencidos sin cumplir · '+p.vencidos.length,
      ...p.vencidos.map(detalle),'Vigentes sin registro · '+p.sinRegistro.length,...p.sinRegistro.map(detalle)];
    if (p.faltaSemana) lineas.push('Falta definir objetivos para esta semana.');
    textos.push([p.nombre,'Semana anterior · '+semanal,...lineas].join('\n'));
    const barra=p.semanal===null?'':'<div style="background:#e9e8e4;height:7px;margin:10px 0"><div style="height:7px;background:#b88b24;width:'+p.semanal+'%"></div></div>';
    return `<div style="margin:16px 0;padding:18px;border:1px solid #deded9;border-radius:12px;line-height:1.5">
      <strong style="font-size:19px">${limpio(p.nombre)}</strong>
      <div>Semana anterior · <b>${limpio(semanal)}</b></div>${barra}
      ${lineas.map(l=>'<div style="margin-top:6px;font-size:14px;overflow-wrap:anywhere;color:'+
        (l.startsWith('Vencidos') && p.vencidos.length?'#a43028':'#39424c')+'">'+limpio(l)+'</div>').join('')}
    </div>`;
  });
  const html=`<!doctype html><html lang="es"><body style="background:#f4f3ef;color:#20242a;font-family:Arial,sans-serif">
    <div style="max-width:600px;margin:auto;background:white"><div style="background:#171c23;padding:24px;color:#efc462"><b>BLACKBELT</b> · Gerencia</div>
    <div style="padding:22px"><h2>Informe semanal del equipo</h2><b>${fecha(semana.inicio)} – ${fecha(semana.fin)}</b>
    <p style="line-height:1.5">${intro}</p>${tarjetas.join('')}
    <a href="${url}" style="display:inline-block;background:#171c23;color:white;text-decoration:none;padding:14px;border-radius:9px">Revisar objetivos del equipo</a></div></div></body></html>`;
  return {subject,html,text:[...textos,url].join('\n\n')};
}
