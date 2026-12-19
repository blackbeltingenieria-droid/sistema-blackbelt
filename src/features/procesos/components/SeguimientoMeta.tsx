import { enviarCorreo, useCorreo } from '../services/correo';
import { useState } from 'react';
import { Modal } from '../../../components/ui/kit';
import { todayIso } from '../../../lib/autofill';
import type { Objetivo } from '../domain/objetivos';
import { acciones, atender, enviar, useSeguimiento, type Accion } from '../services/seguimiento-demo';
import { nombre } from '../services/plan-demo';

const fecha = (v:string) => v.split('-').reverse().join('/');
const boton = 'rounded-lg border border-line px-3 py-2 text-sm hover:border-gold';
const evidencia = (nota:string) => /^https?:\/\/\S+$/i.test(nota)
  ? <a className="underline" href={nota} target="_blank" rel="noopener noreferrer">Abrir evidencia ↗</a> : nota;

type Props = { o:Objetivo; usuario:number; gerente:boolean; semanas:Objetivo[] };
export function SeguimientoMeta({o,usuario,gerente,semanas}:Props) {
  const [accion, elegir] = useState<Accion | null>(null);
  const [guardando,bloquear] = useState(false);
  const [error, fallo] = useState('');
  const correo=useCorreo(gerente);
  const [resultado, informar]=useState('');
  const [reintento, reintentar]=useState<number|null>(null);
  async function notificar(mensajeId:number) {
    bloquear(true);
    const ok=await enviarCorreo({mensajeId});
    informar(ok?'Resend aceptó el correo.':'El aviso interno se guardó. No se confirmó el envío del correo.');
    reintentar(ok?null:mensajeId);
    bloquear(false);
  }
  const historial = useSeguimiento().filter(m=>m.objetivo===o.id && (gerente || m.destinatario===usuario));
  const hoy = todayIso();
  const responsable = nombre(o.responsable);
  const cerrar = () => { elegir(null); fallo(''); };
  const solicitud = accion === 'Solicitar actualización';
  const comentario = accion === 'Añadir comentario';
  const registros = [...semanas,o].filter(s=>s.avances.length);
  return <div className="mt-3 border-t border-line pt-3">
    <div className="flex flex-wrap items-center gap-2">
      <details className="w-full">
        <summary className="cursor-pointer font-medium">Ver evidencias e historial de avances</summary>
        {!registros.length && <p className="mt-2 text-ink-soft">Todavía no hay registros.</p>}
        {registros.map(s=><div className="mt-3" key={s.id}>
          <strong>{s.frecuencia} del {fecha(s.inicio)}</strong>
          {s.avances.map((a,i)=><p key={i} className="mt-1 border-l-2 border-line pl-2">
            {fecha(a.fecha)} · {a.autor} · {a.valor} {s.unidad} {i>0 && '(anterior)'}<br/>
            {evidencia(a.nota) || 'Sin evidencia adjunta'}
          </p>)}
        </div>)}
      </details>
      {gerente && acciones.map(a=><button key={a} className={boton} onClick={()=>elegir(a)}>{a}</button>)}
    </div>
    {resultado && <p role="status" className="mt-2">{resultado} {reintento && <button className="underline" disabled={guardando} onClick={()=>void notificar(reintento)}>Reintentar solo el correo</button>}</p>}
    {historial.map(m=><div key={m.id} className="mt-2 rounded-lg bg-canvas p-3">
      <strong>{m.autor} · {m.tipo}</strong> · {fecha(m.fecha)}
      <p className="whitespace-pre-wrap">{m.texto}</p>
      {m.plazo && <span className={!m.atendido && m.plazo<hoy?'text-peligro':''}>Plazo {fecha(m.plazo)} · </span>}
      {m.atendido ? <span className="text-ok">Atendido el {fecha(m.atendido)}</span> :
        <span>{m.tipo==='Añadir comentario'?'Por leer':'Pendiente de actualización'}</span>}
      {!m.atendido && m.tipo==='Añadir comentario' && m.destinatario===usuario &&
        <button className="ml-2 underline" onClick={()=>atender(m.id,usuario).catch(err=>fallo(err.message))}>Marcar como leído</button>}
    </div>)}
    {!accion && error && <p role="alert">{error}</p>}
    <Modal abierto={!!accion} titulo={accion ?? ''} onCerrar={cerrar} ancho="max-w-xl">
      {accion && <form key={accion} className="grid gap-3" onSubmit={async e=>{
        e.preventDefault();
        const datos = new FormData(e.currentTarget);
        const texto = String(datos.get('texto')??'').trim();
        if (!texto) return fallo('Escriba un mensaje.');
        if (guardando) return;
        bloquear(true);
        try { const id=await enviar(o,gerente,nombre(usuario),accion,texto,String(datos.get('plazo')??''));
          cerrar();
          informar('');
          reintentar(null);
          if (id && datos.has('correo')) await notificar(id);
        } catch(err) { fallo((err as Error).message); } finally { bloquear(false); }
      }}>
        <p><strong>Para {responsable}</strong> · {o.nombre} · {fecha(o.inicio)} – {fecha(o.fin)}</p>
        <label>Mensaje<textarea className="bb-input mt-1 w-full" required name="texto" rows={3}
          defaultValue={comentario?'':solicitud?'Por favor, actualice el avance e indique si necesita apoyo.':'Recuerde registrar el avance de este objetivo.'}/></label>
        {!comentario && <label>Fecha límite<input className="bb-input mt-1 w-full" type="date" required
          name="plazo" min={hoy} defaultValue={o.fin<hoy?hoy:o.fin}/></label>}
        <p className="text-sm text-ink-soft">El aviso aparecerá ahora en Objetivos y Pendientes de {responsable}.</p>
        {!comentario && (correo.activo ? <label><input type="checkbox" name="correo"/> Enviar también por correo a {responsable}</label> :
          <p className="text-sm text-ink-soft">Este aviso se muestra en el sistema y no genera un correo inmediato.</p>)}
        {error && <p role="alert">{error}</p>}
        <button disabled={guardando} className={boton+' bg-ink text-paper'}>Enviar a {responsable}</button>
      </form>}
    </Modal>
  </div>;
}
