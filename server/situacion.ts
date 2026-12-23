// Lo que Gerencia necesita saber, calculado con las mismas reglas que las pantallas. Funciones puras.
import { isEligible } from '../src/features/movements/domain/movement-rules.js';
import { gruposIguales } from '../src/features/movements/domain/operaciones.js';
import type { EnrichedMovement, MovementRow } from '../src/features/movements/types.js';
import { estructura, grupoDe, procesosActivos } from '../src/features/procesos/areas/estructura.js';
import { consolidar } from '../src/features/procesos/domain/acumulado.js';
import { fraccion } from '../src/features/procesos/domain/avance.js';
import { calcularIndicadores, type Datos, type Indicador } from '../src/features/procesos/domain/indicadores.js';
import { periodo } from '../src/features/procesos/domain/objetivos.js';
import { fecha } from './correo.js';

export type Movimiento = Pick<EnrichedMovement,'id'|'movement_date'|'record_type'|'amount'|'area_id'|'detail'|'status'|'mes'|'control'|'justificacion'> & {
  creado:string; /** Nació en una semana de Procesos. */ deProcesos:boolean; observacion:string|null };
export type Vencido = {id:number; texto:string; limite:string; responsable:string|null};
export type Fuente = {
  movimientos:Movimiento[]; presupuestos:{month:string;area_id:number;cost_target:number}[]; areas:{id:number;code:string}[];
  procesos:Datos; semanas:{id:string;semana:string}[]; acuerdos:Vencido[]; reclamos:Vencido[];
};
export type Asunto = {clave:string; critico:boolean; titulo:string; detalle:string; ruta:string; accion:string};
export type Dinero = {mes:string; cerrado:boolean; ingresos:number; egresos:number; ganancia:number; antes:{ingresos:number;egresos:number;ganancia:number};
  ultimo:string|null; atraso:number|null; areas:{nombre:string;costo:number;presupuesto:number;uso:number|null}[]};
export type Medido = Indicador & {mes:string; previo:number|null};
export type Situacion = {dinero:Dinero; asuntos:Asunto[]; medidos:Medido[]};

const dias = (desde:string,hasta:string) => Math.round((Date.parse(hasta)-Date.parse(desde))/86400000);
export const soles = (n:number) => (n<0?'− ':'')+'S/ '+Math.abs(n).toLocaleString('es-PE',{minimumFractionDigits:2,maximumFractionDigits:2});
export const nombreMes = (mes:string) => new Intl.DateTimeFormat('es-PE',{month:'long',timeZone:'UTC'}).format(new Date(mes+'-15T00:00:00Z')).toLowerCase();
const plural = (n:number,uno:string,varios:string) => n+' '+(n===1?uno:varios);
export const semanaPasada = (hoy:string) => periodo(hoy,'Semana',-1).inicio;

/** Hasta el día 7 el mes recién empieza y no dice nada: se informa el cierre del anterior. */
const enCierre = (hoy:string) => Number(hoy.slice(8))<=7;
const mesPrevio = (mes:string) => periodo(mes+'-01','Mes',-1).inicio.slice(0,7);
export const mesInformado = (hoy:string) => enCierre(hoy)?mesPrevio(hoy.slice(0,7)):hoy.slice(0,7);

function sumar(lista:Movimiento[], mes:string, hasta:string) {
  const suma=(tipo:string)=>lista.filter(m=>m.mes===mes && m.movement_date<=hasta && m.record_type===tipo && isEligible(m))
    .reduce((s,m)=>s+Math.round(m.amount*100),0);
  const i=suma('INGRESO_RECONOCIDO'),e=suma('COSTO_RECONOCIDO');
  return {ingresos:i/100,egresos:e/100,ganancia:(i-e)/100};
}

export function dinero(hoy:string, f:Fuente):Dinero {
  const mes=mesInformado(hoy), cerrado=mes!==hoy.slice(0,7), previo=mesPrevio(mes);
  const ultimo=f.movimientos.reduce((u,m)=>m.movement_date>u && m.movement_date<=hoy?m.movement_date:u,'')||null;
  const areas=estructura.map(g=>{
    const ids=f.areas.filter(a=>grupoDe(a.code)===g.code).map(a=>a.id);
    const costo=sumar(f.movimientos.filter(m=>ids.includes(m.area_id)),mes,cerrado?mes+'-31':hoy).egresos;
    const presupuesto=f.presupuestos.filter(p=>p.month===mes && ids.includes(p.area_id)).reduce((s,p)=>s+p.cost_target,0);
    return {nombre:g.name,costo,presupuesto,uso:presupuesto?100*costo/presupuesto:null};
  }).sort((a,b)=>b.costo-a.costo);
  return {mes,cerrado,...sumar(f.movimientos,mes,cerrado?mes+'-31':hoy),
    antes:sumar(f.movimientos,previo,cerrado?previo+'-31':previo+hoy.slice(7)),ultimo,atraso:ultimo?dias(ultimo,hoy):null,areas};
}

/** Se completan recién al cierre: a mitad de mes saldrían en rojo sin que haya un problema. */
const seCompletaAlCierre = (i:Indicador) => i.sentido==='mayor' && (i.unidad==='n.º' || i.cod==='E.01.I01' || i.cod==='E.01.I03');

export function medir(hoy:string, datos:Datos):Medido[] {
  const actual=hoy.slice(0,7), previo=mesPrevio(actual), antes=mesPrevio(previo);
  const [a,b,c]=[actual,previo,antes].map(m=>calcularIndicadores(datos,m,hoy));
  return b.map((cierre,k)=>{
    const vivo=a[k];
    return !enCierre(hoy) && vivo.valor!==null && !seCompletaAlCierre(vivo)
      ? {...vivo,mes:actual,previo:cierre.valor} : {...cierre,mes:previo,previo:c[k].valor};
  });
}

export const cifra = (n:number,unidad:string) => (unidad==='S/'?'S/ ':'')+n.toLocaleString('es-PE',{maximumFractionDigits:1})+(unidad==='S/'?'':' '+(unidad==='n.º'?'':unidad)).trimEnd();
export const contraMeta = (i:Medido) => cifra(i.valor!,i.unidad)+' · '+(i.sentido==='menor'?'máximo ':'meta ')+cifra(i.meta!.verde,i.unidad);

export function situacion(hoy:string, f:Fuente):Situacion {
  const d=dinero(hoy,f), medidos=medir(hoy,f.procesos), asuntos:Asunto[]=[];
  const poner=(critico:boolean,clave:string,titulo:string,detalle:string,ruta:string,accion:string)=>asuntos.push({clave,critico,titulo,detalle,ruta,accion});

  // Dinero
  const desactualizado=d.atraso!==null && d.atraso>7;
  if (d.atraso!==null && desactualizado) poner(d.atraso>=14,'sinmov-'+d.ultimo,d.atraso+' días sin registrar ingresos ni gastos',
    'Lo último es del '+fecha(d.ultimo!)+'. Las cifras del mes están incompletas.','/movements','Registrar');
  if (d.ganancia<0 && !desactualizado && (d.cerrado || Number(hoy.slice(8))>=15)) poner(true,'perdida-'+d.mes,
    'Se gastó más de lo que entró en '+nombreMes(d.mes),'Diferencia: '+soles(d.ganancia),'/results-cash','Ver resultados');
  for (const a of d.areas) if (a.uso!==null && a.uso>=85) poner(a.uso>100,'pre-'+a.nombre+'-'+d.mes+(a.uso>100?'-superado':''),
    a.nombre+(a.uso>100?' superó su presupuesto':' está por agotar su presupuesto'),
    Math.round(a.uso)+' % usado · '+soles(a.costo)+' de '+soles(a.presupuesto),'/budgets','Ver presupuesto');
  const borradores=f.movimientos.filter(m=>m.status==='BORRADOR');
  const porValidar=borradores.filter(m=>m.deProcesos && !m.observacion);
  if (porValidar.length) {
    const primero=porValidar.reduce((p,m)=>m.creado<p.creado?m:p), espera=dias(primero.creado,hoy);
    poner(espera>7,'validar-'+primero.id,plural(porValidar.length,'gasto por validar','gastos por validar'),
      soles(porValidar.reduce((s,m)=>s+m.amount,0))+(espera>0?' · el más antiguo espera '+plural(espera,'día','días'):''),'/movements','Validar');
  }
  const sueltos=borradores.filter(m=>!m.deProcesos).length;
  if (sueltos) poner(false,'borradores',plural(sueltos,'registro en borrador','registros en borrador'),'No cuentan en los resultados hasta validarlos.','/movements','Revisar');
  const iguales=gruposIguales(f.movimientos as unknown as MovementRow[]).filter(g=>g.some(m=>m.status==='BORRADOR' && !m.justificacion)).length;
  if (iguales) poner(false,'iguales',plural(iguales,'posible gasto repetido','posibles gastos repetidos'),'Revise si son pagos distintos.','/movements','Revisar');

  // Clientes e indicadores
  const vencidos=(lista:Vencido[])=>lista.filter(v=>v.limite<hoy).sort((a,b)=>a.limite.localeCompare(b.limite));
  for (const r of vencidos(f.reclamos)) poner(true,'reclamo-'+r.id,'Reclamo de cliente sin responder',
    r.texto+' · venció el '+fecha(r.limite)+(r.responsable?' · '+r.responsable:''),'/procesos?vista=avisos','Responder');
  for (const i of medidos.filter(i=>i.semaforo==='rojo')) poner(!i.metaProvisional,'ind-'+i.cod+'-'+i.mes,i.nombre+' fuera de meta',
    contraMeta(i)+(i.metaProvisional?' (provisional)':'')+' · '+nombreMes(i.mes)+' · '+i.responsable,'/procesos','Ver indicador');

  // Compromisos
  const cierre=mesPrevio(hoy.slice(0,7));
  const sinCumplir=enCierre(hoy)?consolidar(f.procesos.plan??[]).filter(o=>o.frecuencia==='Mes' && o.inicio.slice(0,7)===cierre && fraccion(o)!==1):[];
  if (sinCumplir.length) poner(true,'objetivos-'+cierre,plural(sinCumplir.length,'objetivo','objetivos')+' de '+nombreMes(cierre)+' sin cumplir',
    lista(sinCumplir.map(o=>o.nombre)),'/procesos?vista=objetivos','Ver objetivos');
  const acuerdos=vencidos(f.acuerdos);
  if (acuerdos.length) poner(false,'acuerdos',plural(acuerdos.length,'acuerdo vencido','acuerdos vencidos'),lista(acuerdos.map(a=>a.texto)),'/procesos?vista=avisos','Ver acuerdos');
  const faltan=sinSemana(hoy,f.semanas);
  if (faltan.size) poner(false,'semana',plural(faltan.size,'persona no registró','personas no registraron')+' la semana pasada',
    [...faltan].map(([n,p])=>n+' ('+p.length+')').join(', '),'/procesos?vista=actividades','Ver actividades');
  return {dinero:d,medidos,asuntos:asuntos.sort((a,b)=>Number(b.critico)-Number(a.critico))};
}

export function lista(textos:string[],max=2) {
  return textos.slice(0,max).join('; ')+(textos.length>max?' y '+(textos.length-max)+' más':'');
}

/** Persona → procesos cuya semana pasada no se registró. */
export function sinSemana(hoy:string, semanas:Fuente['semanas']) {
  const pasada=semanaPasada(hoy), hechas=new Set(semanas.filter(s=>s.semana===pasada).map(s=>s.id)), faltan=new Map<string,string[]>();
  for (const t of procesosActivos) if (!hechas.has(t.id)) faltan.set(t.persona,[...(faltan.get(t.persona) ?? []),t.codigo]);
  return faltan;
}
