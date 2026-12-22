import { useState } from 'react';
import { useValidaGastos } from '../../equipo/datos/servicio';
import { useAuth } from '../../auth/hooks/useAuth';
import { fecha,soles } from '../../procesos/areas/modelo';
import { gruposIguales,clave } from '../domain/operaciones';
import { justificar } from '../services/movement-service';
import type { MovementRow } from '../types';

export function Coincidencias({rows,refetch}:{rows:MovementRow[];refetch:()=>Promise<void>}){
  const {user}=useAuth();
  const gerencia=useValidaGastos(user?.id);
  const grupos=gruposIguales(rows);
  const [elegido,elegir]=useState(0),[mensaje,avisar]=useState(''),[ocupado,bloquear]=useState(false);
  if(!grupos.length)return null;
  return <section className="bb-areas mb-4">
    <details className="panel" open={!!mensaje||grupos.some(g=>g.some(m=>m.status==='BORRADOR'&&!m.justificacion))||undefined}>
      <summary className="cursor-pointer font-semibold">Gastos coincidentes · {grupos.length} {grupos.length===1?'grupo':'grupos'}</summary>
      <small>Coinciden fecha, concepto e importe. Revise el extracto antes de justificar. Esta acción no crea pagos ni cambia el estado.</small>
      {mensaje&&<p role="status">{mensaje}</p>}
      {grupos.map(g=><article className="gasto-ficha" key={clave(g[0])}>
        <b>{fecha(g[0].movement_date)} · {g[0].detail} · {soles(g[0].amount)} cada uno</b>
        {g.map(m=><div key={m.id} className="border-t pt-2">
          <div className="fila"><span>{m.movement_code} · {m.status==='BORRADOR'?'Borrador':'Validado'}</span>
            {m.operacion&&<b>Op. {m.operacion}</b>}</div>
          <small>{[m.counterparty,m.areaCode,m.voucher_number,m.notes].filter(Boolean).join(' · ')}</small>
          {m.justificacion?<p>Justificado{m.justificada_por?` por ${m.justificada_por}`:''} · {fecha(m.justificada_el!.slice(0,10))} · {m.justificacion}</p>:
            !gerencia?<small>La revisa Gerencia</small>:
            <button type="button" className="enlace" onClick={()=>{elegir(elegido===m.id?0:m.id);avisar('')}}>{elegido===m.id?'Cancelar':'Justificar operación distinta'}</button>}
          {gerencia&&elegido===m.id&&!m.justificacion&&<form className="formulario" onSubmit={async e=>{
            e.preventDefault();if(ocupado)return;
            const f=new FormData(e.currentTarget);bloquear(true);
            try{await justificar(m,String(f.get('operacion')).trim(),String(f.get('motivo')).trim(),gerencia);await refetch();elegir(0);avisar('Justificación registrada para '+m.movement_code+'.')}
            catch(err){avisar((err as Error).message)}finally{bloquear(false)}
          }}>
            <label>Número de operación bancaria<input required name="operacion" maxLength={60} readOnly={!!m.operacion} defaultValue={m.operacion}/></label>
            <label>Motivo de la coincidencia<textarea required name="motivo" minLength={10} maxLength={400} placeholder="Identifique la transferencia o servicio que originó el gasto."/></label>
            <button disabled={ocupado} className="accion">Guardar justificación</button>
          </form>}
        </div>)}
      </article>)}
    </details>
  </section>;
}
