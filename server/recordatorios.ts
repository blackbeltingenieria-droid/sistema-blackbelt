import { destinatarios, esLunes, informe, type Cuenta } from './informe.js';
import postgres from 'postgres';
import { consolidar } from '../src/features/procesos/domain/acumulado.js';
import { estado, type Objetivo } from '../src/features/procesos/domain/objetivos.js';
import { plazo } from '../src/features/procesos/domain/avisos.js';
import { ficha, plantilla, type Ficha } from './correo.js';

const env = process.env;
export function configurado() {
  return !!env.RESEND_API_KEY && /^[\w.+-]+@(?:[\w-]+\.)*blackbeltcorp\.com$/i.test(env.CORREO_REMITENTE || '');
}

export async function enviar(destino:string, mail:ReturnType<typeof plantilla>, clave:string) {
  if (!configurado() || !/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(destino)) throw Error('Configuración inválida');
  const respuesta = await fetch('https://api.resend.com/emails', {
    method:'POST', signal:AbortSignal.timeout(10000),
    headers:{Authorization:'Bearer '+env.RESEND_API_KEY,'Content-Type':'application/json','Idempotency-Key':'bb-'+clave},
    body: JSON.stringify({from:'BLACKBELT <'+env.CORREO_REMITENTE+'>',to:[destino],...mail}),
  });
  if (!respuesta.ok) throw Error('Resend '+respuesta.status);
  const {id} = await respuesta.json() as {id?:string};
  if (!id) throw Error('Sin confirmación');
  return id;
}

type Asignada = Ficha & {responsable:number};
export function agrupar(hoy:string, objetivos:Objetivo[], otros:Asignada[]) {
  const grupos = new Map<number,Ficha[]>();
  const metas = consolidar(objetivos).filter(o=>!['Programado','En meta'].includes(estado(o,hoy)))
    .map(o=>({...ficha(o),responsable:o.responsable}));
  for (const f of [...metas,...otros]) {
    const dias = (Date.parse(f.limite)-Date.parse(hoy))/86400000;
    if (![-1,0,1].includes(dias) || !f.responsable) continue;
    const grupo = grupos.get(f.responsable) ?? [];
    grupo.push({...f,detalle:plazo(dias)+' · '+f.detalle});
    grupos.set(f.responsable,grupo);
  }
  return grupos;
}

export function equipo() {
  const ids=(env.RECORDATORIOS_EQUIPO ?? '').split(',').map(v=>v.trim());
  if (!ids.every(v=>/^[1-9]\d*$/.test(v) && Number.isSafeInteger(Number(v)))) return new Set<number>();
  return new Set(ids.map(Number));
}

export async function resumenDiario(hoy:string) {
  const permitidos=equipo();
  const resumenes:{uid:number;nombre:string;email:string;fichas:Ficha[]}[]=[];
  if (!permitidos.size) return resumenes;
  const sql = postgres(env.POSTGRES_URL!,{max:1,prepare:false,ssl:'require',connect_timeout:8});
  try {
    const metas = await sql<{meta:Objetivo}[]>`
      select to_jsonb(o) || jsonb_build_object('avances',coalesce((
        select jsonb_build_array(jsonb_build_object('valor',a.valor,'fecha',a.fecha))
        from procesos.avances_plan a where a.objetivo=o.id order by a.id desc limit 1
      ),'[]'::jsonb)) as meta from procesos.objetivos o
      where o.fin between ${hoy}::date-40 and ${hoy}::date+1`;
    const otros = await sql<Asignada[]>`
      select responsable_id::int as responsable,titulo,detalle,fin::text as limite from (
        select responsable_id,titulo,'Seguimiento' as detalle,fecha_limite as fin from procesos.seguimiento
          where avance_pct < 100 and inicio<=${hoy}::date
        union all select responsable_id,descripcion,'Acuerdo',fecha_limite from procesos.acuerdos where fecha_cumplido is null
        union all select responsable_id,descripcion,'No conformidad',fecha_limite from procesos.no_conformidades where fecha_cierre is null
        union all select responsable_id,descripcion,'Reclamo',fecha+plazo_dias from procesos.reclamos where fecha_respuesta is null
      ) p where fin between ${hoy}::date-1 and ${hoy}::date+1 and responsable_id is not null`;
    const grupos = agrupar(hoy,metas.map(m=>m.meta),otros);

    for (const [uid,fichas] of grupos) {
      if (!permitidos.has(uid)) continue;
      const [persona]=await sql`select full_name,email from public.users where id=${uid} and active`;
      if (persona) resumenes.push({uid,nombre:persona.full_name,email:persona.email,fichas});
    }
    return resumenes;
  } finally { await sql.end(); }
}

export async function informeGerencial(hoy:string) {
  if (!esLunes(hoy) || !equipo().size) return;
  const sql=postgres(env.POSTGRES_URL!,{max:1,prepare:false,ssl:'require',connect_timeout:8});
  try {
    const ids=[...equipo()];
    const cuentas=await sql<Cuenta[]>`
      select u.id::int as id,u.full_name as nombre,u.email,r.code='admin' as admin
      from public.users u join public.roles r on r.id=u.role_id
      where u.active and u.id in ${sql(ids)} order by u.id`;
    const gerencia=destinatarios(cuentas);
    if (!gerencia.length) return;
    const metas=await sql<{meta:Objetivo}[]>`
      select to_jsonb(o) || jsonb_build_object('avances',coalesce((
        select jsonb_build_array(jsonb_build_object('valor',a.valor,'fecha',a.fecha))
        from procesos.avances_plan a where a.objetivo=o.id order by a.id desc limit 1
      ),'[]'::jsonb)) as meta from procesos.objetivos o
      where o.inicio<=${hoy}::date and o.responsable in ${sql(ids)}`;
    const correo=informe(hoy,metas.map(m=>m.meta),cuentas);
    let fallos=0;
    for (const persona of gerencia) {
      try { await enviar(persona.email,correo,'gerencia-'+hoy+'-'+persona.id); }
      catch { fallos++; }
      await new Promise(resolve=>setTimeout(resolve,550));
    }
    if (fallos) throw Error('Informe gerencial pendiente');
  } finally { await sql.end(); }
}

export async function diario(hoy:string) {
  try { await personales(hoy); }
  finally { await informeGerencial(hoy); }
}

async function personales(hoy:string) {
  let fallos=0;
  for (const {uid,nombre,email,fichas} of await resumenDiario(hoy)) {
    try {
      await enviar(email,plantilla(nombre,'Pendientes por revisar',
        'Revise los plazos y actualice sus registros en Procesos y calidad.',fichas,false,true),'diario-'+hoy+'-'+uid);
    } catch { fallos++; }
    await new Promise(resolve=>setTimeout(resolve,550));
  }
  if (fallos) throw Error('Envíos pendientes');
}
