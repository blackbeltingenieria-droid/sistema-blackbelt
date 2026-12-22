import { consolidar } from '../src/features/procesos/domain/acumulado.js';
import { estado, periodo, type Objetivo } from '../src/features/procesos/domain/objetivos.js';
import { plazo } from '../src/features/procesos/domain/avisos.js';
import { equipo as personas } from '../src/features/procesos/areas/estructura.js';
import { NOMBRES } from '../src/features/procesos/domain/mapa.js';
import { ficha, plantilla, type Correo, type Ficha } from './correo.js';
import { alerta, destinatarios, esLunes, informe } from './informe.js';
import { anotarEnvio, conectar, hayRegistro, leerCompromisos, leerCuentas, leerEnvios, leerFuente, leerObservados, leerPlan, leerSemanas, type Envio, type Observado, type Sql } from './datos.js';
import { semanaPasada, sinSemana, situacion, type Situacion } from './situacion.js';

const env = process.env;
export function configurado() {
  return !!env.RESEND_API_KEY && /^[\w.+-]+@(?:[\w-]+\.)*blackbeltcorp\.com$/i.test(env.CORREO_REMITENTE || '');
}

/** `pasajero`: conviene volver a intentarlo (saturación o caída del servicio, no un dato inválido). */
export class FalloCorreo extends Error { constructor(mensaje:string, readonly pasajero:boolean) { super(mensaje); } }

export async function enviar(destino:string, mail:Correo, clave:string) {
  if (!configurado() || !/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(destino)) throw new FalloCorreo('Configuración inválida',false);
  let respuesta:Response;
  try {
    respuesta = await fetch('https://api.resend.com/emails', {
      method:'POST', signal:AbortSignal.timeout(10000),
      headers:{Authorization:'Bearer '+env.RESEND_API_KEY,'Content-Type':'application/json','Idempotency-Key':'bb-'+clave},
      body: JSON.stringify({from:'BLACKBELT <'+env.CORREO_REMITENTE+'>',to:[destino],...mail}),
    });
  } catch { throw new FalloCorreo('Sin conexión con el servicio de correo',true); }
  if (!respuesta.ok) throw new FalloCorreo('Resend '+respuesta.status,respuesta.status===429 || respuesta.status>=500);
  const {id} = await respuesta.json() as {id?:string};
  if (!id) throw new FalloCorreo('Sin confirmación',true);
  return id;
}

const pausa = (ms:number) => new Promise(resolve=>setTimeout(resolve,ms));
/** Hasta tres intentos. La clave de Resend impide que un reintento llegue dos veces. */
export async function insistir(accion:()=>Promise<unknown>, esperas=[1500,5000]) {
  for (let n=1;;n++) {
    try { await accion(); return {intentos:n,error:null}; }
    catch (e) {
      if (!(e instanceof FalloCorreo) || !e.pasajero || n>esperas.length) return {intentos:n,error:(e as Error).message.slice(0,200)};
      await pausa(esperas[n-1]);
    }
  }
}

type Asignada = Ficha & {responsable:number};
const esFinDeSemana = (hoy:string) => [0,6].includes(new Date(hoy+'T00:00:00Z').getUTCDay());
/**
 * Avisa la víspera, el día y al día siguiente. El viernes adelanta lo que vence hasta el lunes.
 * Lo vencido se repite cada lunes hasta resolverlo (como máximo 60 días), para no insistir a diario ni olvidarlo.
 */
export function agrupar(hoy:string, objetivos:Objetivo[], otros:Asignada[]) {
  const grupos = new Map<number,Ficha[]>();
  const hasta = new Date(hoy+'T00:00:00Z').getUTCDay()===5 ? 3 : 1, desde = esLunes(hoy) ? -60 : -1;
  const metas = consolidar(objetivos).filter(o=>!['Programado','En meta'].includes(estado(o,hoy)))
    .map(o=>({...ficha(o),responsable:o.responsable}));
  for (const f of [...metas,...otros]) {
    const dias = (Date.parse(f.limite)-Date.parse(hoy))/86400000;
    if (!(dias>=desde && dias<=hasta) || !f.responsable) continue;
    const {responsable,...resto} = f, grupo = grupos.get(responsable) ?? [];
    grupo.push({...resto,detalle:plazo(dias)+' · '+f.detalle});
    grupos.set(responsable,grupo);
  }
  for (const g of grupos.values()) g.sort((a,b)=>a.limite.localeCompare(b.limite));
  return grupos;
}

export function equipo() {
  const ids=(env.RECORDATORIOS_EQUIPO ?? '').split(',').map(v=>v.trim());
  if (!ids.every(v=>/^[1-9]\d*$/.test(v) && Number.isSafeInteger(Number(v)))) return new Set<number>();
  return new Set(ids.map(Number));
}

/** Un gasto observado se avisa al día siguiente de la observación y luego cada lunes. */
function deGastos(hoy:string, uid:number, observados:Observado[]):Ficha[] {
  return observados.filter(o=>o.usuario===uid && (esLunes(hoy) || (Date.parse(hoy)-Date.parse(o.dia))/86400000<=1))
    .map(o=>({titulo:'Corrija el gasto: '+(o.concepto ?? 'sin concepto'),detalle:'Observación: '+o.motivo,limite:o.dia,pie:'No lo registre de nuevo: corrija el mismo.',enlace:['/procesos?vista=semana','Corregir']}));
}
function deSemana(hoy:string, uid:number, semanas:{id:string;semana:string}[]):Ficha[] {
  if (!esLunes(hoy)) return [];
  const faltan=sinSemana(hoy,semanas).get(personas[uid-1] ?? '');
  return faltan?[{titulo:'Registre su semana pasada',detalle:(faltan.length===1?'Falta: ':'Faltan: ')+faltan.map(c=>NOMBRES[c] ?? c).join(', '),limite:semanaPasada(hoy),pie:'Horas y resultados. Toma unos minutos.',enlace:['/procesos?vista=semana','Registrar mi semana']}]:[];
}

/** Revisa el día y envía, como máximo, un correo por persona. */
export async function diario(hoy:string, {soloGerencia=false,abrir=conectar}:{soloGerencia?:boolean;abrir?:()=>Sql}={}) {
  const ids=[...equipo()];
  if (esFinDeSemana(hoy) || !ids.length) return;
  const sql=abrir(); let fallos=0;
  try {
    const cuentas=await leerCuentas(sql,ids), gerencia=new Set(destinatarios(cuentas).map(c=>c.id));
    const plan=await leerPlan(sql,hoy), registro=await hayRegistro(sql), lunes=periodo(hoy,'Semana').inicio;
    const semanas=await leerSemanas(sql,semanaPasada(hoy));
    const compromisos=agrupar(hoy,plan,await leerCompromisos(sql,hoy)), observados=await leerObservados(sql);
    let vista:Situacion|undefined;
    // Si falla una lectura de Finanzas o de Procesos, el informe sale igual y lo advierte.
    if (gerencia.size) try { vista=situacion(hoy,await leerFuente(sql,hoy,plan,semanas)); }
    catch (e) { fallos++; console.error('Correos: no se pudo calcular la situación',(e as Error).message); }

    for (const c of cuentas) {
      const jefe=gerencia.has(c.id);
      if (soloGerencia && !jefe) continue;
      const propios=[...deGastos(hoy,c.id,observados),...deSemana(hoy,c.id,semanas),...(compromisos.get(c.id) ?? [])];
      const previos:Envio[]=registro?await leerEnvios(sql,hoy,c.id):[];
      const semanal='gerencia-'+lunes+'-'+c.id;
      const falloLunes=previos.some(e=>e.clave===semanal && e.estado==='fallido');
      const criticos=vista?.asuntos.filter(a=>a.critico) ?? [];
      const avisados=new Set(previos.filter(e=>e.estado==='enviado').flatMap(e=>e.criticos));
      // Sin el registro no se sabe qué se avisó: es preferible callar a repetir la misma alerta cada día.
      const nuevos=registro?criticos.filter(a=>!avisados.has(a.clave)):[];
      let tipo='pendientes', clave='diario-'+hoy+'-'+c.id, correo:Correo, anotados:string[]=[];
      if (jefe && (esLunes(hoy) || falloLunes)) {
        tipo='informe'; clave=semanal; correo=informe(hoy,plan,cuentas,vista,propios); anotados=criticos.map(a=>a.clave);
      } else if (jefe && nuevos.length) {
        tipo='alerta'; clave='alerta-'+hoy+'-'+c.id; correo=alerta(c.nombre,nuevos,criticos.length-nuevos.length,propios); anotados=nuevos.map(a=>a.clave);
      } else if (propios.length) {
        correo=plantilla(c.nombre,propios.length===1?'Tiene 1 pendiente':'Tiene '+propios.length+' pendientes','Esto es lo que necesita su atención.',propios,false,true);
      } else continue;
      if (previos.some(e=>e.clave===clave && e.estado==='enviado')) continue;
      const {intentos,error}=await insistir(()=>enviar(c.email,correo,clave));
      if (error) { fallos++; console.error('Correos: no salió',clave,error); }
      if (registro) try { await anotarEnvio(sql,{clave,usuario:c.id,tipo,dia:hoy,asunto:correo.subject.slice(0,200),criticos:anotados,estado:error?'fallido':'enviado',intentos,error}); }
      catch (e) { fallos++; console.error('Correos: no se anotó',clave,(e as Error).message); }
      await pausa(550);
    }
  } finally { await sql.end(); }
  if (fallos) throw Error('Envíos pendientes');
}

export async function informeGerencial(hoy:string) {
  if (esLunes(hoy)) await diario(hoy,{soloGerencia:true});
}
