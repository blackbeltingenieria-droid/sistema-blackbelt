import { requiereRevision } from '../../movements/domain/operaciones';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../auth/hooks/useAuth';
import type { MovementRow } from '../../movements/types';
import { descargar, estado, revisar } from './gastos';
import { grupoDe, estructura, fecha, soles } from './modelo';
import './areas.css';

export function BandejaGastos({rows,refetch,mes,desdeProcesos}:{rows:MovementRow[];refetch:()=>void;mes:string;desdeProcesos:boolean}){
  const {user}=useAuth();
  const [error,avisar]=useState('');
  const [abierto,abrir]=useState(0);
  const gastos=rows.filter(m=>m.vinculo&&(!mes||m.mes===mes)).sort((a,b)=>a.status.localeCompare(b.status));
  if(user?.role!=='admin'||(!gastos.length&&!desdeProcesos))return null;
  async function resolver(m:MovementRow,motivo=''){
    try{await revisar(m,motivo);avisar('');abrir(0);refetch()}
    catch(e){avisar((e as Error).message)}
  }
  const pendientes=gastos.filter(m=>m.status==='BORRADOR');
  return <section className="bb-areas bandeja-gastos">
    <div className="panel">
      <div className="fila"><h3>Gastos de Procesos · {pendientes.length} {pendientes.length===1?'pendiente':'pendientes'}</h3>
        <Link className="linea" to={'/procesos?vista=areas&mes='+mes}>Ver costos por área →</Link></div>
      <small>{mes||'Todos los meses'} · {soles(pendientes.reduce((s,m)=>s+m.amount,0))} por revisar. Validar reconoce el costo una sola vez.</small>
      {error&&<p role="alert">{error}</p>}
      {!gastos.length&&<p>Aún no hay gastos vinculados en este período.</p>}
      {gastos.map(m=>{
        const v=m.vinculo!;
        return <article className="gasto-ficha" key={m.id}>
          <div className="fila"><b>{m.detail} · {soles(m.amount)}</b><b>{estado(m)}</b></div>
          <span>{v.persona} · {estructura.find(g=>g.code===grupoDe(m.areaCode))?.name} · {v.tarea.split('/')[1]} · Semana del {fecha(v.semana)}</span>
          <small>{m.movement_code} · {fecha(m.movement_date)} · {m.categoryCode} · {m.payment_method||'Sin método'} {m.voucher_number}{m.operacion&&' · Op. '+m.operacion}</small>
          {v.nombre&&<button className="enlace" onClick={()=>descargar(m.id).catch(e=>avisar(e.message))}>Descargar {v.nombre}</button>}
          {m.status==='BORRADOR'&&<>
            {v.observacion&&<p>{v.observacion}</p>}
            {requiereRevision(m,rows)&&<small>Coincidencia pendiente. Henry debe revisarla en «Gastos coincidentes» antes de validar.</small>}
            <div className="acciones"><button disabled={requiereRevision(m,rows)} className="accion" onClick={()=>resolver(m)}>Validar gasto</button>
              <button className="linea" onClick={()=>abrir(abierto===m.id?0:m.id)}>Observar</button></div>
            {abierto===m.id&&<form className="acciones" onSubmit={e=>{
              e.preventDefault();const motivo=String(new FormData(e.currentTarget).get('motivo')).trim();
              if(motivo)resolver(m,motivo);else avisar('Indique qué debe revisar el responsable.');
            }}><input aria-label="Motivo" name="motivo" required maxLength={220} placeholder="Indique qué falta"/><button className="linea">Enviar observación</button></form>}
          </>}
        </article>;
      })}
    </div>
  </section>;
}
