import { GastosSemana } from './GastosSemana';
import { MisGastos } from './MisGastos';
import type { Gasto } from './gastosDemo';
import type { EnrichedMovement } from '../../movements/types';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, CircleCheck, Clock, Pencil } from 'lucide-react';
import { periodo } from '../domain/objetivos';
import { NOMBRES } from '../domain/mapa';
import { fecha, numero, resumen, semanas, type Encargo, type Registro } from './modelo';

type Props={derivado?:boolean;usuario:number;refrescar:()=>void;movimientos?:EnrichedMovement[];unificado?:boolean;titulo:(area:string)=>string|undefined;tareas:Encargo[];lista:Registro[];mes:string;hoy:string;inicial:string;guardar:(r:Registro,gastos:Gasto[])=>Promise<void>;ver:()=>void};
export function Semana({derivado,usuario,refrescar,movimientos,unificado,titulo,tareas,lista,mes,hoy,inicial,guardar,ver}:Props){
  const opciones=semanas(mes).filter(d=>d<=hoy);
  const [semana,cambiar]=useState(opciones.at(-1)??'');
  const existe=(a:Encargo)=>lista.find(r=>r.semana===semana&&r.id===a.id);
  const [id,elegir]=useState(inicial||tareas.find(a=>!existe(a))?.id||'');
  const actual=tareas.find(a=>a.id===id)??tareas[0];
  if(!actual)return <p className="panel">No tiene procesos asignados en esta área. Seleccione otra área.</p>;
  if(!semana)return <p className="panel">Aún no ha empezado ninguna semana de este mes. Seleccione otro mes.</p>;
  const registrados=tareas.filter(existe).length;
  const siguiente=tareas.find(t=>!existe(t)&&t.id!==actual.id);
  const avanzar=()=>{if(siguiente){elegir(siguiente.id);document.querySelector('.bb-areas .doble')?.scrollIntoView({block:'start'})}};
  return <>
    <div className="fila"><h2>Mi registro semanal</h2>
    <select aria-label="Semana de registro" value={semana} onChange={e=>cambiar(e.target.value)}>
      {opciones.map(s=><option key={s} value={s}>{fecha(s)} – {fecha(periodo(s,'Semana').fin)}</option>)}
    </select></div>
    <div className="doble">
      <div className="panel">
        <div className="fila"><h3>1. Elija el proceso</h3><span className="etiqueta">{registrados} de {tareas.length} registrados</span></div>
        <small>{registrados===tareas.length?'Semana completa. Puede revisar sus registros.':'Elija un pendiente y anote solo lo realizado esta semana.'}</small>
        {tareas.map(a=><button key={a.id} className="renglon" aria-pressed={actual===a} onClick={()=>elegir(a.id)}>
          <span><b>{a.codigo} · {NOMBRES[a.codigo]}</b><small>{titulo(a.area)}</small></span>
          <span className={existe(a)?'positivo':'suave'}>{existe(a)?<><CircleCheck size={18}/> Listo</>:<><Clock size={18}/> Pendiente</>}</span>
        </button>)}
      </div>
      <Ficha avanzar={siguiente?avanzar:undefined} movimientos={movimientos} unificado={unificado} key={semana+actual.id} {...{semana,a:actual,registro:existe(actual),lista,hoy,guardar,ver}}/>
    </div>
    {derivado&&<p className="panel">M.02 Investigación no se registra aquí: sus horas y resultados se toman de lo que el equipo anota en <Link to="/investigacion">Investigación</Link>.</p>}
    {unificado&&<MisGastos usuario={usuario} movimientos={movimientos??[]} refrescar={refrescar}/>}
    <p className="suave">La semana se suma al mes del lunes. Si corrige un registro, se reemplaza el anterior.</p>
  </>
}
function Ficha({avanzar,movimientos,unificado,a,semana,registro,lista,hoy,guardar,ver}:{avanzar?:(()=>void);movimientos?:EnrichedMovement[];unificado?:boolean;a:Encargo;semana:string;registro?:Registro;lista:Registro[];hoy:string;guardar:Props['guardar'];ver:Props['ver']}){
  const [gastos,cambiar]=useState<Gasto[]>([]);
  const [cantidad,poner]=useState(registro?.cantidad.toString()??'');
  const [version,fijar]=useState(registro?.version);
  const [ocupado,bloquear]=useState(false);
  const [mensaje,informar]=useState('');
  const [error,fallo]=useState('');
  const anteriores=resumen(lista.filter(r=>r.semana!==semana),[a]).cantidad;
  const valor=anteriores+Number(cantidad);
  return <form className="panel formulario" onChange={()=>{informar('');fallo('')}} onSubmit={async e=>{
    e.preventDefault();
    const datos=new FormData(e.currentTarget);
    if(ocupado)return;
    bloquear(true);
    try{
      await guardar({version:unificado?version:registro?.version,semana,id:a.id,cantidad:Number(cantidad),horas:Number(datos.get('horas')),gasto:unificado?registro?.gasto??0:Number(datos.get('gasto')),
        actividades:datos.getAll('actividad').map(String),nota:String(datos.get('nota')).trim(),fecha:hoy},gastos);
      cambiar([]);fijar((version??0)+1);
      informar('Semana guardada. Los indicadores ya se actualizaron.');
    }catch(err){fallo((err as Error).message)}finally{bloquear(false)}
  }}>
    <div className="fila"><h3>2. Anote la semana</h3><span className="etiqueta">{!unificado&&a.area+' · '}{a.codigo}</span></div>
    <p>{NOMBRES[a.codigo]} · {a.persona}</p>
    <div className="paso-meta" aria-live="polite"><b>{!a.meta?'Meta mensual por definir':valor>=a.meta?'Meta mensual alcanzada':'Pendiente del mes · '+numero(Math.max(0,a.meta-valor))}</b><small>{a.resultado} · {numero(anteriores)} de otras semanas. Anote 0 si aún no obtuvo resultados.</small></div>
    <label>Horas trabajadas<input type="number" min="0" max="168" step="0.25" name="horas" placeholder="Ej. 8" required defaultValue={registro?.horas}/></label>
    <label>{a.resultado}<input type="number" required min="0" step="1" name="cantidad" placeholder="Ej. 4" value={cantidad} onChange={e=>poner(e.target.value)}/></label>
    <fieldset><legend>Actividades realizadas (opcional)</legend>
      {a.actividades.map(t=><label key={t} className="casilla"><input type="checkbox" name="actividad" value={t} defaultChecked={registro?.actividades.includes(t)}/> {t}</label>)}
    </fieldset>
    {unificado&&<GastosSemana {...{a,semana,hoy,gastos,cambiar}} movimientos={movimientos??[]}/>}
    <details open={!!(registro?.gasto||registro?.nota)}><summary>{unificado?'Nota o evidencia':'Gasto adicional o evidencia'}</summary>
      {!unificado&&<label>Gasto sin registrar en Finanzas (S/)<input type="number" min="0" step=".01" name="gasto" defaultValue={registro?.gasto||''} placeholder="0"/></label>}
      <label>Nota o enlace<input name="nota" maxLength={300} defaultValue={registro?.nota}/></label>
    </details>
    {a.meta>0?<><div className="fila"><span>Meta del mes</span><b>{numero(valor)} de {a.meta}</b></div>
    <progress max={a.meta} value={Math.min(a.meta,Math.max(0,valor))}/>
    <small>{Math.round(100*valor/a.meta)} % de la meta mensual</small></>:<small>Acumulado mensual · {valor}. Meta pendiente de definir.</small>}
    {error&&<p role="alert">{error}</p>}
    <button className="accion" type="submit" disabled={ocupado}>{registro?<Pencil size={19}/>:<Check size={20}/>}{registro?'Actualizar semana':'Guardar semana'}</button>
    {mensaje&&<div className="aviso" role="status">{mensaje} {avanzar&&<button type="button" className="accion" onClick={avanzar}>Siguiente pendiente →</button>} <button type="button" className="enlace" onClick={ver}>Ver actividades</button></div>}
  </form>
}
