import { consolidar } from '../src/features/procesos/domain/acumulado.js';
import { fraccion, resumenAvance, resumenMensual } from '../src/features/procesos/domain/avance.js';
import { periodo, type Objetivo } from '../src/features/procesos/domain/objetivos.js';
import { barra, boton, enlace, fecha, fichasHtml, fichasTexto, limpio, marco, seccion, SITIO, type Correo, type Ficha } from './correo.js';
import { cifra, contraMeta, lista, nombreMes, soles, type Asunto, type Dinero, type Medido, type Situacion } from './situacion.js';

export type Cuenta = {id:number; nombre:string; email:string; admin:boolean};
export const esLunes = (hoy:string) => periodo(hoy,'Semana').inicio===hoy;
export const destinatarios = (cuentas:Cuenta[]) => cuentas.filter(c=>c.admin && (c.id===1 || c.id===2));
const MAX=6;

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

type Parte = {texto:string[]; html:string};
const gris='color:#4b5158;font-size:15px';

function comparar(ahora:number, antes:number, previo:string) {
  if (antes<=0) return 'Sin datos de '+previo+' para comparar';
  const v=Math.round(100*(ahora-antes)/antes);
  return v===0?'Igual que en '+previo:Math.abs(v)+' % '+(v>0?'más':'menos')+' que en '+previo;
}
function partidaDinero(d:Dinero):{resumen:Parte;areas:Parte} {
  const previo=nombreMes(periodo(d.mes+'-01','Mes',-1).inicio.slice(0,7)), gana=d.ganancia>=0;
  const periodoTexto=d.cerrado?'Cierre de '+nombreMes(d.mes):nombreMes(d.mes).replace(/^./,c=>c.toUpperCase())+', hasta hoy';
  const titular=(gana?'Ganancia':'Pérdida')+' · '+soles(Math.abs(d.ganancia));
  const frase=d.ingresos?(gana?'De cada S/ 100 que entraron, quedaron S/ '+Math.floor(100*d.ganancia/d.ingresos)+'.':'Salió más dinero del que entró.'):'No hay ingresos validados en este periodo.';
  const filas:[string,number,number][]=[['Ingresos',d.ingresos,d.antes.ingresos],['Egresos',d.egresos,d.antes.egresos]];
  const nota=d.atraso!==null && d.atraso>7?'Cifras incompletas: lo último registrado es del '+fecha(d.ultimo!)+'.':'';
  const base=d.cerrado?previo:'los mismos días de '+previo;
  const usadas=d.areas.filter(a=>a.costo>0 || a.presupuesto>0);
  const uso=(a:Dinero['areas'][number])=>a.uso===null?'Sin presupuesto definido':Math.round(a.uso)+' % de su presupuesto'+(a.uso>100?' · superado':'');
  return {resumen:{
    texto:[periodoTexto+'\n'+titular+'\n'+frase+'\n'+filas.map(([n,v,a])=>n+' · '+soles(v)+' · '+comparar(v,a,base)).join('\n')+(nota?'\n'+nota:'')],
    html:`<div style="background:#171c23;color:#ffffff;padding:20px;margin:16px 0 0"><div style="font-size:15px;color:#e8e5da">${limpio(periodoTexto)} · ${gana?'Ganancia':'Pérdida'}</div>
<div style="font-size:32px;line-height:1.25;font-weight:700;color:${gana?'#efc462':'#ffb4a8'}">${soles(Math.abs(d.ganancia))}</div><div style="font-size:15px">${limpio(frase)}</div></div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>${filas.map(([n,v,a])=>`<td width="50%" valign="top" style="padding:14px 12px;background:#f7f7f5;border-right:2px solid #ffffff"><div style="font-size:15px">${n}</div>
<div style="font-size:20px;font-weight:700">${soles(v)}</div><div style="font-size:13px;color:#4b5158">${limpio(comparar(v,a,base))}</div></td>`).join('')}</tr></table>
${nota?`<p style="margin:10px 0 0;color:#8a2a1f;font-size:15px"><b>${limpio(nota)}</b></p>`:''}`},
  areas:{texto:usadas.length?['Costo por área\n'+usadas.map(a=>a.nombre+' · '+soles(a.costo)+' · '+uso(a)).join('\n')]:[],html:`${usadas.length?seccion('Costo por área',usadas.map(a=>`<div style="margin:12px 0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td>${limpio(a.nombre)}</td><td align="right" style="white-space:nowrap;padding-left:8px"><b>${soles(a.costo)}</b></td></tr></table>
${a.uso===null?'':barra(a.uso,a.uso>100?'#a43028':'#b0801c')}<div style="font-size:14px;color:${a.uso!==null && a.uso>100?'#8a2a1f':'#4b5158'}">${limpio(uso(a))}</div></div>`).join('')):''}`}};
}

function listaAsuntos(asuntos:Asunto[], max=MAX):Parte {
  const vistos=asuntos.slice(0,max), resto=asuntos.length-vistos.length, mas=resto?'Y '+resto+' más en el Inicio del sistema.':'';
  return {texto:[...vistos.map(a=>(a.critico?'[CRÍTICO] ':'')+a.titulo+' · '+a.detalle+'\n'+SITIO+a.ruta),...(mas?[mas]:[])],
    html:vistos.map(a=>`<div style="margin:12px 0;padding:14px 16px;background:${a.critico?'#fdf1ef':'#f7f7f5'};border-left:5px solid ${a.critico?'#a43028':'#b0801c'}">
<div style="font-size:13px;font-weight:700;color:${a.critico?'#8a2a1f':'#6b4d0f'}">${a.critico?'Crítico':'Por atender'}</div><b>${limpio(a.titulo)}</b>
<div style="font-size:15px">${limpio(a.detalle)}</div>${enlace(a.ruta,a.accion)}</div>`).join('')+(mas?`<p style="${gris}">${mas}</p>`:'')};
}

function partidaIndicadores(medidos:Medido[]):Parte {
  const cuenta=(s:string)=>medidos.filter(i=>i.semaforo===s).length;
  const grupos:[string,number,string][]=[['En meta',cuenta('verde'),'#2c6a43'],['En riesgo',cuenta('amarillo'),'#8a5f00'],['Fuera de meta',cuenta('rojo'),'#a43028']];
  const sinMedir=medidos.length-grupos.reduce((s,g)=>s+g[1],0);
  const nota=sinMedir?sinMedir+' de '+medidos.length+' no se pueden evaluar: les falta el dato o la meta.':'';
  const riesgo=medidos.filter(i=>i.semaforo==='rojo' || i.semaforo==='amarillo').sort((a,b)=>Number(b.semaforo==='rojo')-Number(a.semaforo==='rojo'));
  const vistos=riesgo.slice(0,MAX), resto=riesgo.length-vistos.length;
  const antes=(i:Medido)=>i.previo===null?'':' · mes anterior '+cifra(i.previo,i.unidad);
  const linea=(i:Medido)=>contraMeta(i)+(i.metaProvisional?' (provisional)':'')+antes(i)+' · '+nombreMes(i.mes)+' · '+i.responsable;
  return {texto:['Indicadores\n'+grupos.map(([n,v])=>n+' · '+v).join('\n')+(nota?'\n'+nota:''),...vistos.map(i=>(i.semaforo==='rojo'?'Fuera de meta':'En riesgo')+' · '+i.nombre+' · '+linea(i)),...(resto?['Y '+resto+' más.']:[])],
    html:seccion('Indicadores',`<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>${grupos.map(([n,v,c])=>`<td width="33%" style="padding:12px;background:#f7f7f5;border-top:4px solid ${c};border-right:2px solid #ffffff"><div style="font-size:26px;line-height:1.2;font-weight:700">${v}</div><div style="font-size:14px">${n}</div></td>`).join('')}</tr></table>
${nota?`<p style="${gris}">${nota}</p>`:''}${vistos.map(i=>`<div style="padding:12px 0;border-bottom:1px solid #e6e3da"><b>${limpio(i.nombre)}</b> <span style="font-size:13px;font-weight:700;color:${i.semaforo==='rojo'?'#a43028':'#8a5f00'}">${i.semaforo==='rojo'?'Fuera de meta':'En riesgo'}</span><div style="${gris}">${limpio(linea(i))}</div></div>`).join('')}${resto?`<p style="${gris}">Y ${resto} más.</p>`:''}`)};
}

function partidaEquipo(hoy:string, plan:Objetivo[], cuentas:Cuenta[]):Parte {
  const texto:string[]=[];
  const html=balance(hoy,plan,cuentas).map(p=>{
    const semanal=p.total?(p.semanal===null?'Sin datos':p.semanal.toLocaleString('es-PE')+' %')+' · '+p.cumplidos+' de '+p.total+' cumplidos'+(p.sinDato?' · '+p.sinDato+' sin registro':''):'Sin objetivos asignados';
    const lineas:[string,boolean][]=[];
    if (p.mensual.total) lineas.push(['Mes en curso · '+p.mensual.cumplidos+' de '+p.mensual.total+' cumplidos',false]);
    if (p.vencidos.length) lineas.push([p.vencidos.length+(p.vencidos.length===1?' vencido: ':' vencidos: ')+lista(p.vencidos.map(o=>o.nombre)),true]);
    if (p.sinRegistro.length) lineas.push([p.sinRegistro.length+' en curso sin registrar',false]);
    if (p.faltaSemana) lineas.push(['Falta definir objetivos para esta semana.',false]);
    texto.push([p.nombre,'Semana anterior · '+semanal,...lineas.map(l=>l[0])].join('\n'));
    return `<div style="padding:14px 0;border-bottom:1px solid #e6e3da"><b style="font-size:17px">${limpio(p.nombre)}</b><div>${limpio(semanal)}</div>${p.semanal===null?'':barra(p.semanal)}
${lineas.map(([l,rojo])=>`<div style="font-size:15px;color:${rojo?'#8a2a1f':'#4b5158'}">${limpio(l)}</div>`).join('')}</div>`;
  });
  return {texto:['Objetivos de la semana anterior',...texto],html:seccion('Objetivos de la semana anterior',html.join(''))};
}

function propiosDe(fichas:Ficha[]):Parte {
  return fichas.length?{texto:['Sus pendientes',...fichasTexto(fichas)],html:seccion('Sus pendientes',fichasHtml(fichas))}:{texto:[],html:''};
}

/** Informe del lunes. `s` falta si no se pudo leer Finanzas o Procesos: el resto del informe se envía igual y lo advierte. */
export function informe(hoy:string, plan:Objetivo[], cuentas:Cuenta[], s?:Situacion, propios:Ficha[]=[]):Correo {
  const semana=periodo(hoy,'Semana',-1), rango=fecha(semana.inicio)+' al '+fecha(semana.fin), n=s?.asuntos.length??0;
  const titulo='Cómo va BLACKBELT', decidir=n?listaAsuntos(s!.asuntos):undefined;
  const partes:Parte[]=[];
  const plata=s && partidaDinero(s.dinero);
  if (s && plata) partes.push(plata.resumen,
    decidir?{texto:['Requiere su atención ('+n+')',...decidir.texto],html:seccion('Requiere su atención ('+n+')',decidir.html)}
      :{texto:['No hay asuntos por atender.'],html:seccion('Requiere su atención','<p>No hay asuntos por atender.</p>')},partidaIndicadores(s.medidos),plata.areas);
  else { const m='No se pudieron leer las finanzas ni los indicadores. Revíselos en el sistema.'; partes.push({texto:[m],html:`<p style="color:#8a2a1f"><b>${m}</b></p>`}); }
  partes.push(partidaEquipo(hoy,plan,cuentas),propiosDe(propios));
  const intro='Semana del '+rango;
  return {subject:'BLACKBELT · Informe del '+rango+(n?' · '+n+' por atender':''),
    text:[titulo,intro,...partes.flatMap(p=>p.texto),SITIO+'/inicio'].join('\n\n'),
    html:marco({etiqueta:'Informe semanal',titulo,resumen:n?s!.asuntos[0].titulo:intro,cuerpo:`<div style="${gris}">${intro}</div>${partes.map(p=>p.html).join('')}<div style="padding-top:14px">${boton('/inicio','Abrir el sistema')}</div>`})};
}

/** Alerta entre semana: solo lo crítico que todavía no se avisó. */
export function alerta(nombre:string, nuevos:Asunto[], abiertos:number, propios:Ficha[]=[]):Correo {
  const titulo=nuevos.length===1?nuevos[0].titulo:nuevos.length+' asuntos críticos nuevos', l=listaAsuntos(nuevos,10), mios=propiosDe(propios);
  const intro='Hola, '+nombre.split(' ')[0]+'. Esto necesita una decisión.';
  const otros=abiertos?'Además '+(abiertos===1?'sigue abierto 1 asunto crítico ya avisado.':'siguen abiertos '+abiertos+' asuntos críticos ya avisados.'):'';
  return {subject:'BLACKBELT · Alerta: '+titulo,text:[titulo,intro,...l.texto,...(otros?[otros]:[]),...mios.texto,SITIO+'/inicio'].join('\n\n'),
    html:marco({etiqueta:'Alerta para Gerencia',titulo,resumen:nuevos[0].detalle,cuerpo:`<p>${limpio(intro)}</p>${l.html}${otros?`<p style="${gris}">${otros}</p>`:''}${mios.html}<div>${boton('/inicio','Abrir el sistema')}</div>`})};
}
