import { useEffect, useState } from 'react';
import { isSupabaseConfigured, supabase } from '../../../lib/supabase';

const api='/api/recordatorios';
const apagado={activo:false,prueba:false,automatico:false};
let consulta:Promise<typeof apagado>|undefined;

export function useCorreo(gerente:boolean) {
  const [estado,setEstado]=useState(apagado);
  useEffect(()=>{
    if (!gerente || !isSupabaseConfigured()) return;
    consulta ??= fetch(api+'?estado=1').then(r=>r.json()).catch(()=>apagado);
    void consulta.then(setEstado);
  },[gerente]);
  return estado;
}

export async function enviarCorreo(datos:{mensajeId:number}|{prueba:true}) {
  if (!isSupabaseConfigured()) return false;
  try {
    const {data:{session}}=await supabase.auth.getSession();
    if (!session) return false;
    const r=await fetch(api,{method:'POST',headers:{Authorization:'Bearer '+session.access_token,'Content-Type':'application/json'},body:JSON.stringify(datos)});
    return r.ok && !!(await r.json()).id;
  } catch { return false; }
}

export interface EnvioCorreo { clave:string; usuario:number|null; dia:string; asunto:string; estado:'enviado'|'fallido' }
/** Últimos correos automáticos. Vacío si el registro todavía no existe en la base. */
export async function ultimosEnvios():Promise<EnvioCorreo[]> {
  if (!isSupabaseConfigured()) return [];
  try {
    // El esquema `procesos` no está en los tipos generados de public.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const {data}=await (supabase as any).schema('procesos').from('envios_correo').select('clave,usuario,dia,asunto,estado').order('fecha',{ascending:false}).limit(12);
    return data ?? [];
  } catch { return []; }
}
