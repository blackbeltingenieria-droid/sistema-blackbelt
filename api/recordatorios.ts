import type { IncomingMessage, ServerResponse } from 'node:http';
import { createClient } from '@supabase/supabase-js';
import { consolidar } from '../src/features/procesos/domain/acumulado.js';
import { periodo, type Objetivo } from '../src/features/procesos/domain/objetivos.js';
import { ejemplo, ficha, plantilla } from '../server/correo.js';
import { configurado, diario, enviar, equipo } from '../server/recordatorios.js';

const env = process.env;
type Peticion = IncomingMessage & {body?:{prueba?:boolean;mensajeId?:number}};
type Aviso = {id:number; objetivo:number; destinatario:number; tipo:string; texto:string; plazo:string; atendido:string|null};

// Un correo tarda poco, pero puede haber tres intentos por persona.
export const config={maxDuration:60};

export default async function handler(req:Peticion,res:ServerResponse) {
  res.setHeader('Cache-Control','no-store');
  res.setHeader('Content-Type','application/json');
  const fin=(codigo:number, datos?:object)=>{res.statusCode=codigo;res.end(JSON.stringify(datos));};
  const listo=env.VERCEL_ENV==='production' && configurado();
  const prueba=listo && !!env.CORREO_PRUEBA;
  const activo=listo && env.RECORDATORIOS_ACTIVOS==='1';
  // El envío diario solo sale si Gerencia lo enciende con CORREO_AUTOMATICO=1.
  const automatico=listo && env.CORREO_AUTOMATICO==='1' && equipo().size>0 && !!env.CRON_SECRET && !!env.POSTGRES_URL;
  const hoy=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Lima'}).format(new Date());
  const interno=!!env.CRON_SECRET && req.headers.authorization==='Bearer '+env.CRON_SECRET;
  try {
    if (req.method==='GET') {
      if (req.url?.endsWith('?estado=1')) return fin(200,{activo,prueba,automatico});
      if (!interno) return fin(401);
      if (automatico) await diario(hoy);
      else if (env.CORREO_AUTOMATICO==='1' && equipo().size) return fin(503);
      return fin(204);
    }
    if (req.method!=='POST') return fin(405);
    if (!listo) return fin(503);
    const muestra=req.body?.prueba===true;
    const test=async()=>{
      const id=await enviar(env.CORREO_PRUEBA!,ejemplo(periodo(hoy,'Semana').fin),'prueba-'+hoy);
      return fin(200,{id});
    };
    if (muestra && !prueba) return fin(503);
    if (interno && muestra) return await test();
    if (!req.headers.authorization?.startsWith('Bearer ')) return fin(401);
    const sb=createClient(env.SUPABASE_URL || env.VITE_SUPABASE_URL!,env.VITE_SUPABASE_ANON_KEY!,{
      global:{headers:{Authorization:req.headers.authorization}},auth:{persistSession:false,autoRefreshToken:false}
    });
    const {data:{user}}=await sb.auth.getUser(req.headers.authorization.slice(7));
    if (!user) return fin(401);
    const esquema=sb.schema('procesos');
    if ((await esquema.rpc('es_gerente')).data!==true) return fin(403);
    if (muestra) {
      if (user.email?.toLowerCase()!==env.CORREO_PRUEBA?.toLowerCase()) return fin(403);
      return await test();
    }
    if (!activo) return fin(403);
    const mid=req.body?.mensajeId;
    if (!Number.isSafeInteger(mid)) return fin(400);
    const {data,error}=await esquema.rpc('leer_plan');
    if (error) return fin(503);
    const m=data.mensajes.find((v:Aviso)=>v.id===mid) as Aviso|undefined;
    if (!m || m.atendido || !m.plazo || m.plazo<hoy || m.tipo==='Añadir comentario') return fin(409);
    const o=consolidar(data.objetivos as Objetivo[]).find(v=>v.id===m.objetivo && v.responsable===m.destinatario);
    if (!o) return fin(409);
    const {data:persona}=await sb.from('users').select('email,full_name').eq('active',true).eq('id',o.responsable).single();
    if (!persona) return fin(409);
    const asunto=m.tipo==='Enviar recordatorio'?'Recordatorio de objetivo':'Solicitud de actualización';
    const id=await enviar(persona.email,plantilla(persona.full_name,asunto,m.texto,[ficha(o,m.plazo)]),'mensaje-'+m.id);
    return fin(200,{id});
  } catch { return fin(502); }
}
