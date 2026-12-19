import type { Objetivo } from '../src/features/procesos/domain/objetivos.js';


export const limpio = (s:string) => s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
export const fecha = (s:string) => s.split('-').reverse().join('/');
export type Ficha = {titulo:string; detalle:string; limite:string; porcentaje?:number};
export function ficha(o:Objetivo, limite=o.fin):Ficha {
  const valor=o.avances[0]?.valor;
  const porcentaje=valor===undefined || o.menor ? undefined : Math.min(100, Math.floor(100*valor/o.meta));
  const actual=valor===undefined?'Sin registro':String(valor)+' '+o.unidad;
  return {titulo:o.nombre,limite,porcentaje,detalle:o.proceso+' · '+o.indicador+' — '+actual+' · '+(o.menor?'Máximo ':'Meta ')+o.meta+' '+o.unidad};
}

export function plantilla(nombre:string, titulo:string, mensaje:string, fichas:Ficha[], prueba=false, pendientes=false) {
  const url='https://sistema.blackbeltcorp.com/procesos?vista='+(pendientes?'avisos':'objetivos');
  const aviso=prueba?'PRUEBA · Datos ficticios. No requiere ninguna acción.':'Procesos y calidad';
  const subject=(prueba?'[PRUEBA] ':'')+'BLACKBELT · '+titulo;
  const saludo='Hola, '+nombre.split(' ')[0]+'.';
  const text=[aviso,saludo,mensaje,...fichas.map(f=>f.titulo+' · '+f.detalle+' · Plazo '+fecha(f.limite)),url].join('\n\n');
  const html=`<!doctype html><html lang="es"><body style="margin:0;background:#f4f3ef;color:#20242a;font-family:Arial,sans-serif">
  <div style="max-width:560px;margin:20px auto;background:white;border:1px solid #e6e3da;border-radius:16px;overflow:hidden">
  <div style="background:#171c23;padding:22px 26px;color:#efc462;letter-spacing:2px;font-weight:700">BLACKBELT</div>
  <div style="padding:26px"><div style="font-size:13px;color:#705214">${aviso}</div>
  <h2 style="font-size:23px;margin:14px 0">${limpio(titulo)}</h2>
  <p style="line-height:1.55">${limpio(saludo)}<br>${limpio(mensaje).replace(/\n/g,'<br>')}</p>
  ${fichas.map(f=>`<div style="background:#f7f7f5;margin:14px 0;padding:18px;border-radius:12px;line-height:1.6">
  <strong>${limpio(f.titulo)}</strong><div style="font-size:14px">${limpio(f.detalle)}</div>
  ${f.porcentaje===undefined?'':`<div style="margin-top:10px;height:8px;background:#deded9;border-radius:6px"><div style="height:8px;background:#be8a20;border-radius:6px;width:${f.porcentaje}%"></div></div><strong>${f.porcentaje} % de avance</strong><br>`}
  <span style="font-size:14px">Plazo · ${limpio(fecha(f.limite))}</span></div>`).join('')}
  <a href="${url}" style="display:inline-block;background:#171c23;color:#fff;text-decoration:none;padding:14px 20px;border-radius:9px;margin:10px 0">${pendientes?'Ver mis pendientes':'Ver mis objetivos'}</a>
  <p style="font-size:12px;color:#62676e">BLACKBELT · Procesos y calidad</p></div></div></body></html>`;
  return {subject,text,html};
}

export function ejemplo(limite:string) {
  return plantilla('Johann','Recordatorio de objetivo semanal',
    'Esta es una muestra del recordatorio. En este ejemplo, quedan dos fichas por completar antes del cierre semanal.',
    [{titulo:'Preparar las fichas del plan semanal',detalle:'E.01 · Planeamiento y acuerdos — 3 de 5 fichas completadas',limite,porcentaje:60}],true);
}
