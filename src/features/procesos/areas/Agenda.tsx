import { useState } from 'react';
import { CalendarDays, Plus } from 'lucide-react';
import { Modal } from '../../../components/ui/kit';
import { todayIso } from '../../../lib/autofill';
import type { Area } from '../../catalogs/types';
import { grupoDe, equipo, fecha, type Persona } from './modelo';

import type { Reunion } from './remoto';
import { DEMO_MODE, PRESENTACION } from '../../../lib/demo-mode';
function siguiente(dias:number){
  const d=new Date();d.setDate(d.getDate()+dias);return todayIso(d);
}
const ejemplos:Reunion[]=DEMO_MODE?[
  {id:1,area:'DIR',asunto:'Revisión semanal de objetivos',dia:siguiente(2),hora:'09:00',invitados:equipo,autor:'Henry',estado:'Programada',nota:'Revisar avances y compromisos.'},
  {id:2,area:'MKT',asunto:'Plan de campañas',dia:siguiente(3),hora:'11:00',invitados:['Johann','Jeferson'],autor:'Johann',estado:'Programada',nota:''},
  {id:3,area:'U03-MET',asunto:'Revisión de entregables',dia:siguiente(1),hora:'15:00',invitados:['Teddy','Henry'],autor:'Henry',estado:'Programada',nota:''},
]:[];
if(PRESENTACION){
  equipo.forEach((persona,i)=>ejemplos.push({
    id:i+4,area:grupoDe(['FIN','CAL','U03-MET','MKT'][i]),asunto:['Presupuesto y cobranza','Auditoría de calidad','Revisión de informes','Calendario editorial'][i],
    dia:siguiente(-7+i),hora:'10:00',invitados:persona==='Henry'?['Henry','Johann']:['Henry',persona],
    autor:'Henry',estado:'Realizada',nota:'Revisar compromisos en el siguiente cierre semanal.',
  }));
}
export function Agenda({areas,area,actor,gerente,revision,agenda,persistir}:{agenda:Reunion[];persistir:(r:Reunion)=>Promise<void>;areas:Area[];area:string;actor:Persona;gerente:boolean;revision:()=>void}){
  const reuniones=DEMO_MODE?ejemplos:agenda.map(r=>({...r,area:grupoDe(r.area)}));
  const [ocupado,bloquear]=useState(false);
  const [editar,abrir]=useState<Reunion|null>(null);
  const [aviso,informar]=useState('');
  const [error,fallo]=useState('');
  const lista=reuniones.filter(r=>(gerente||r.invitados.includes(actor))&&(!area||r.area===area)).sort((a,b)=>(a.dia+a.hora).localeCompare(b.dia+b.hora));
  async function cambiar(r:Reunion){
    if(!gerente||ocupado)return;
    if(!DEMO_MODE){
      bloquear(true);
      try{await persistir(r)}catch(e){fallo((e as Error).message);return}finally{bloquear(false)}
    }else{
    const i=reuniones.findIndex(x=>x.id===r.id);
    if(i<0) reuniones.push(r); else reuniones[i]=r;
    }
    informar(r.asunto+' · '+r.estado+' · '+fecha(r.dia)+' a las '+r.hora);
    abrir(null);fallo('');
  }
  return <>
    <div className="fila"><h2>Agenda del equipo</h2>{gerente&&<button className="accion" onClick={()=>abrir({id:reuniones.length+1,area:area||'DIR',asunto:'',dia:siguiente(1),hora:'09:00',invitados:[actor],autor:actor,estado:'Programada',nota:''})}><Plus/>Programar reunión</button>}</div>
    <p>Hora de Perú · {DEMO_MODE?'Solo en esta demo, sin envíos externos.':'Los invitados la verán en Reuniones. No se envían correos.'}</p>
    {!editar&&error&&<p role="alert">{error}</p>}
    {aviso&&<div className="aviso" role="status">{aviso}</div>}
    {!lista.length&&<p className="panel">No hay reuniones para esta selección.</p>}
    {lista.map(r=><article className="panel" key={r.id}>
      <div className="fila"><strong><CalendarDays size={20}/> {fecha(r.dia)} · {r.hora}</strong><span className="etiqueta">{r.estado}</span></div>
      <h3>{r.asunto}</h3><p>{areas.find(a=>a.code===r.area)?.name} · {r.invitados.join(', ')}</p>
      {r.nota&&<p>{r.nota}</p>}
      {gerente&&r.estado==='Programada'&&<div className="acciones">
        <button className="linea" onClick={()=>abrir(r)}>Editar reunión</button>
        <button className="linea" disabled={r.dia+'T'+r.hora>todayIso()+'T'+new Date().toTimeString().slice(0,5)} onClick={()=>cambiar({...r,estado:'Realizada'})}>Marcar realizada</button>
        <button className="enlace" onClick={()=>{if(window.confirm('¿Cancelar esta reunión?'))cambiar({...r,estado:'Cancelada'});}}>Cancelar reunión</button>
      </div>}
      {gerente&&r.estado==='Realizada'&&<button className="enlace" onClick={revision}>Abrir revisión mensual y actas</button>}
    </article>)}
    <Modal abierto={!!editar} titulo="Programar reunión" ancho="max-w-xl" onCerrar={()=>{abrir(null);fallo('')}}>
      {editar&&<form className="agenda-form grid gap-4" onSubmit={e=>{
        e.preventDefault();
        const datos=new FormData(e.currentTarget);
        const valor=(k:string)=>String(datos.get(k)??'').trim();
        const invitados=equipo.filter(n=>n===actor||datos.getAll('invitados').includes(n));
        const dia=valor('dia'),hora=valor('hora');
        if(!valor('asunto')||invitados.length<2)return fallo('Escriba el asunto e invite al menos a otra persona.');
        if(dia+'T'+hora<=todayIso()+'T'+new Date().toTimeString().slice(0,5))return fallo('Seleccione una fecha y hora futuras.');
        if(reuniones.some(x=>x.id!==editar.id&&x.estado==='Programada'&&x.dia===dia&&x.hora===hora&&x.invitados.some(n=>invitados.includes(n))))return fallo('Hay un invitado con otra reunión a esa hora.');
        cambiar({...editar,dia,hora,asunto:valor('asunto'),area:valor('area'),invitados,nota:valor('nota')});
      }}>
        <label>Asunto<input name="asunto" required maxLength={100} defaultValue={editar.asunto} className="bb-input w-full"/></label>
        <label>Área de reunión<select className="bb-input w-full" name="area" defaultValue={editar.area}>{areas.map(a=><option key={a.id} value={a.code}>{a.name}</option>)}</select></label>
        <div className="flex flex-wrap gap-3"><label>Fecha<input className="bb-input block" name="dia" type="date" required min={todayIso()} defaultValue={editar.dia}/></label>
        <label>Hora<input className="bb-input block" name="hora" type="time" required defaultValue={editar.hora}/></label></div>
        <fieldset><legend>Participantes</legend><div className="flex flex-wrap gap-4">{equipo.map(n=><label key={n}><input type="checkbox" name="invitados" value={n} disabled={actor===n} defaultChecked={actor===n||editar.invitados.includes(n)}/> {n}</label>)}</div></fieldset>
        <label>Agenda o enlace (opcional)<textarea className="bb-input w-full" maxLength={2000} name="nota" defaultValue={editar.nota}/></label>
        {error&&<p role="alert" className="text-peligro">{error}</p>}
        <button disabled={ocupado} className="rounded-xl bg-ink p-3 text-paper">Guardar reunión</button>
      </form>}
    </Modal>
  </>
}
