import type { Objetivo } from '../src/features/procesos/domain/objetivos.js';

export const SITIO='https://sistema.blackbeltcorp.com';
export const limpio = (s:string) => s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
export const fecha = (s:string) => s.split('-').reverse().join('/');
export type Correo = {subject:string; text:string; html:string};
export type Ficha = {titulo:string; detalle:string; limite:string; porcentaje?:number; /** Si no se indica, muestra el plazo. */ pie?:string; /** Dónde se resuelve. */ enlace?:[ruta:string,texto:string]};
export function ficha(o:Objetivo, limite=o.fin):Ficha {
  const valor=o.avances[0]?.valor;
  const porcentaje=valor===undefined || o.menor ? undefined : Math.min(100, Math.floor(100*valor/o.meta));
  const actual=valor===undefined?'Sin registro':String(valor)+' '+o.unidad;
  return {titulo:o.nombre,limite,porcentaje,detalle:o.proceso+' · '+o.indicador+' — '+actual+' · '+(o.menor?'Máximo ':'Meta ')+o.meta+' '+o.unidad};
}
const pieDe = (f:Ficha) => f.pie ?? 'Plazo · '+fecha(f.limite);

// Los programas de correo no admiten hojas de estilo modernas: tablas y estilos en línea.
export const barra = (pct:number,color='#b0801c') => {
  const p=Math.max(0,Math.min(100,Math.round(pct)));
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 2px;border-collapse:collapse"><tr>${
    p?`<td width="${p}%" style="height:8px;line-height:8px;font-size:0;background:${color}">&nbsp;</td>`:''}${
    p<100?`<td style="height:8px;line-height:8px;font-size:0;background:#e6e4dc">&nbsp;</td>`:''}</tr></table>`;
};
export const boton = (ruta:string,texto:string) =>
  `<a href="${SITIO+ruta}" style="display:inline-block;background:#171c23;color:#ffffff;text-decoration:none;font-weight:700;padding:14px 22px;border-radius:9px;margin:12px 0 4px">${limpio(texto)}</a>`;
export const enlace = (ruta:string,texto:string) =>
  `<div><a href="${SITIO+ruta}" style="display:inline-block;padding:8px 0 2px;color:#20242a;font-weight:700">${limpio(texto)} →</a></div>`;
export const seccion = (titulo:string,cuerpo:string) =>
  `<h2 style="font-size:18px;line-height:1.3;margin:30px 0 8px;padding-top:18px;border-top:1px solid #e6e3da">${limpio(titulo)}</h2>${cuerpo}`;

export function marco({etiqueta,titulo,resumen,cuerpo}:{etiqueta:string;titulo:string;resumen:string;cuerpo:string}) {
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${limpio(titulo)}</title></head>
<body style="margin:0;padding:0;background:#f4f3ef;color:#20242a;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.5">
<div style="display:none;max-height:0;overflow:hidden">${limpio(resumen)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f3ef"><tr><td align="center" style="padding:16px 8px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border:1px solid #e6e3da">
<tr><td style="background:#171c23;padding:18px 22px;color:#efc462;letter-spacing:2px;font-weight:700">BLACKBELT<span style="letter-spacing:0;font-weight:400;color:#ffffff;font-size:14px"> &nbsp;${limpio(etiqueta)}</span></td></tr>
<tr><td style="padding:22px;overflow-wrap:anywhere;word-break:break-word"><h1 style="font-size:24px;line-height:1.25;margin:0 0 6px">${limpio(titulo)}</h1>
${cuerpo}
<p style="font-size:13px;color:#5b6067;margin:26px 0 0">Mensaje enviado por el sistema interno de BLACKBELT.</p></td></tr></table></td></tr></table></body></html>`;
}

export const fichasHtml = (fichas:Ficha[]) => fichas.map(f=>`<div style="background:#f7f7f5;margin:12px 0;padding:16px">
<strong>${limpio(f.titulo)}</strong><div style="font-size:15px">${limpio(f.detalle)}</div>
${f.porcentaje===undefined?'':barra(f.porcentaje)+`<strong style="font-size:14px">${f.porcentaje} % de avance</strong><br>`}
<span style="font-size:14px;color:#4b5158">${limpio(pieDe(f))}</span>${f.enlace?enlace(...f.enlace):''}</div>`).join('');
export const fichasTexto = (fichas:Ficha[]) => fichas.map(f=>f.titulo+' · '+f.detalle+' · '+pieDe(f)+(f.enlace?'\n'+SITIO+f.enlace[0]:''));

export function plantilla(nombre:string, titulo:string, mensaje:string, fichas:Ficha[], prueba=false, pendientes=false):Correo {
  const ruta='/procesos?vista='+(pendientes?'avisos':'objetivos');
  const aviso=prueba?'PRUEBA · Datos ficticios. No requiere ninguna acción.':'Procesos y calidad';
  const saludo='Hola, '+nombre.split(' ')[0]+'.';
  const cuerpo=`${prueba?`<p style="color:#705214;margin:0">${aviso}</p>`:''}<p>${limpio(saludo)}<br>${limpio(mensaje).replace(/\n/g,'<br>')}</p>
${fichasHtml(fichas)}${boton(ruta,pendientes?'Ver mis pendientes':'Ver mis objetivos')}`;
  return {subject:(prueba?'[PRUEBA] ':'')+'BLACKBELT · '+titulo,
    text:[aviso,saludo,mensaje,...fichasTexto(fichas),SITIO+ruta].join('\n\n'),
    html:marco({etiqueta:'Procesos y calidad',titulo,resumen:fichas.length?fichas[0].titulo:mensaje,cuerpo})};
}

export function ejemplo(limite:string) {
  return plantilla('Johann','Recordatorio de objetivo semanal',
    'Esta es una muestra del recordatorio. En este ejemplo, quedan dos fichas por completar antes del cierre semanal.',
    [{titulo:'Preparar las fichas del plan semanal',detalle:'E.01 · Planeamiento y acuerdos — 3 de 5 fichas completadas',limite,porcentaje:60}],true);
}
