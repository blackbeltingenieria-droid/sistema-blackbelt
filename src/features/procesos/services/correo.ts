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
