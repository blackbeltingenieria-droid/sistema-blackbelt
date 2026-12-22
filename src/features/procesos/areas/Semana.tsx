// Mi semana: elegir la semana y el proceso, anotar horas y resultado, y ver al momento cómo queda la meta del mes.
import { GastosSemana } from './GastosSemana';
import { GastosSemanaDemo } from './GastosSemanaDemo';
import { MisGastos } from './MisGastos';
import { MisGastosReal } from './MisGastosReal';
import type { Gasto as GastoDemo } from './gastosDemo';
import type { Gasto as GastoReal, GastoPanel } from './gastos';
import { PRESENTACION } from '../../../lib/demo-mode';
import type { EnrichedMovement } from '../../movements/types';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, CircleCheck, Clock, FlaskConical } from 'lucide-react';
import { Dibujo } from '../../../components/ui/Dibujo';
import { Anillo, Paso, Vacio } from '../../../components/ui/visual';
import { rangoCorto } from '../components/fechas';
import { periodo } from '../domain/objetivos';
import { NOMBRES } from '../domain/mapa';
import { numero, resumen, semanas, soles, type Encargo, type Registro } from './modelo';

/** La demo guarda el comprobante en el navegador; producción lo envía a la base. Nunca se mezclan. */
export type AlgunGasto=GastoDemo|GastoReal;
type Props={reales?:GastoPanel[];derivado?:boolean;usuario:number;refrescar:()=>void;movimientos?:EnrichedMovement[];unificado?:boolean;titulo:(area:string)=>string|undefined;tareas:Encargo[];lista:Registro[];mes:string;hoy:string;inicial:string;guardar:(r:Registro,gastos:AlgunGasto[])=>Promise<void>;ver:()=>void};
export function Semana({reales=[],derivado,usuario,refrescar,movimientos,unificado,titulo,tareas,lista,mes,hoy,inicial,guardar,ver}:Props){
  const opciones=semanas(mes).filter(d=>d<=hoy);
  const [semana,cambiar]=useState(opciones.at(-1)??'');
  const enSemana=(s:string)=>(a:Encargo)=>lista.find(r=>r.semana===s&&r.id===a.id);
  const existe=enSemana(semana);
  const [id,elegir]=useState(inicial||tareas.find(a=>!existe(a))?.id||'');
  const actual=tareas.find(a=>a.id===id)??tareas[0];
  if(!actual)return <div className="panel"><Vacio titulo="No tiene procesos para registrar aquí"/></div>;
  if(!semana)return <div className="panel"><Vacio de="reuniones" titulo="Este mes todavía no empieza"/></div>;
  const siguiente=tareas.find(t=>!existe(t)&&t.id!==actual.id);
  const avanzar=()=>{if(siguiente){elegir(siguiente.id);document.querySelector('.se-form')?.scrollIntoView({block:'start'})}};
  return <>
    <div className="se-semanas" role="group" aria-label="Semana de registro">{opciones.map(s=>{
      const faltan=tareas.filter(t=>!enSemana(s)(t)).length;
      return <button type="button" key={s} aria-pressed={s===semana} onClick={()=>cambiar(s)}><span>{s===periodo(hoy,'Semana').inicio?'Esta semana':rangoCorto(periodo(s,'Semana'))}</span>
        <small className={faltan?'falta':'ok'}>{faltan?<><Clock size={16} aria-hidden/>{faltan===1?'Falta 1':'Faltan '+faltan}</>:<><CircleCheck size={16} aria-hidden/>Lista</>}</small></button>;
    })}</div>
    <div className="se-dos">
      <div className="se-procesos" role="group" aria-label="Elegir proceso">{tareas.map(a=>{
        const total=resumen(lista,[a]);
        return <button type="button" key={a.id} className="renglon" aria-pressed={actual===a} onClick={()=>elegir(a.id)}>
          <Anillo tam={54} valor={a.meta&&total.registros.length?100*total.cantidad/a.meta:null} nombre={'Meta del mes'}/>
          <span><b>{NOMBRES[a.codigo]}</b><small className={existe(a)?'ok':'falta'}>{existe(a)?<><CircleCheck size={16} aria-hidden/>Listo</>:<><Clock size={16} aria-hidden/>Por registrar</>}</small></span>
        </button>;
      })}
      {derivado&&<Link className="linea" to="/investigacion"><FlaskConical size={20} aria-hidden/>Registrar investigación</Link>}</div>
      <Ficha avanzar={siguiente?avanzar:undefined} area={titulo(actual.area)} movimientos={movimientos} reales={reales} unificado={unificado} key={semana+actual.id} {...{semana,a:actual,registro:existe(actual),lista,hoy,guardar,ver}}/>
    </div>
    {unificado&&(PRESENTACION?<MisGastos usuario={usuario} movimientos={movimientos??[]} refrescar={refrescar}/>:<MisGastosReal movimientos={reales} refrescar={refrescar}/>)}
  </>
}
function Ficha({reales,avanzar,area,movimientos,unificado,a,semana,registro,lista,hoy,guardar,ver}:{reales:GastoPanel[];avanzar?:(()=>void);area?:string;movimientos?:EnrichedMovement[];unificado?:boolean;a:Encargo;semana:string;registro?:Registro;lista:Registro[];hoy:string;guardar:Props['guardar'];ver:Props['ver']}){
  const [gastos,cambiar]=useState<AlgunGasto[]>([]);
  const [cantidad,poner]=useState(registro?.cantidad.toString()??'');
  const [horas,ponerHoras]=useState(registro?.horas.toString()??'');
  const [version,fijar]=useState(registro?.version);
  const [ocupado,bloquear]=useState(false);
  const [listo,informar]=useState(false);
  const [error,fallo]=useState('');
  const anteriores=resumen(lista.filter(r=>r.semana!==semana),[a]).cantidad;
  const valor=anteriores+Number(cantidad);
  const sinTocar=()=>{informar(false);fallo('')};
  return <form className="se-form" onChange={sinTocar} onSubmit={async e=>{
    e.preventDefault();
    const datos=new FormData(e.currentTarget);
    if(ocupado)return;
    bloquear(true);
    try{
      await guardar({version:unificado?version:registro?.version,semana,id:a.id,cantidad:Number(cantidad),horas:Number(horas),gasto:unificado?registro?.gasto??0:Number(datos.get('gasto')),
        actividades:datos.getAll('actividad').map(String),nota:String(datos.get('nota')).trim(),fecha:hoy},gastos);
      cambiar([]);fijar((version??0)+1);
      informar(true);
    }catch(err){fallo((err as Error).message)}finally{bloquear(false)}
  }}>
    <div><h3>{NOMBRES[a.codigo]}</h3><small>{area}</small></div>
    <div className="se-pasos">
      <Paso id="se-horas" nombre="Horas trabajadas" valor={horas} poner={v=>{ponerHoras(v);sinTocar()}} max={168} step="0.25"/>
      <Paso id="se-cantidad" nombre={a.resultado} valor={cantidad} poner={v=>{poner(v);sinTocar()}} step="1" unidad="Ponga 0 si no hubo."/>
    </div>
    <div className="se-meta" aria-live="polite"><Anillo tam={88} valor={a.meta?100*valor/a.meta:null} nombre="Meta del mes con esta semana"/>
      <span><b>{!a.meta?'Meta por definir':valor>=a.meta?'Meta del mes lograda':(a.meta-valor===1?'Falta ':'Faltan ')+numero(a.meta-valor)+' para la meta'}</b><small>{numero(valor)}{a.meta?' de '+a.meta:''} en el mes</small></span></div>
    <fieldset><legend>¿Qué hizo?</legend><div className="se-fichas">
      {a.actividades.map(t=><label key={t} className="casilla"><input type="checkbox" name="actividad" value={t} defaultChecked={registro?.actividades.includes(t)}/>{t}</label>)}
    </div></fieldset>
    {unificado&&(PRESENTACION?<GastosSemanaDemo {...{a,semana,hoy,cambiar}} gastos={gastos as GastoDemo[]} movimientos={movimientos??[]}/>:<GastosSemana {...{a,semana,hoy,cambiar}} gastos={gastos as GastoReal[]} movimientos={reales}/>)}
    {unificado&&!!registro?.gasto&&<small>Esta semana ya incluye {soles(registro.gasto)} de gastos anotados antes.</small>}
    {!unificado&&<label>Gasto sin registrar en Finanzas (S/)<input type="number" min="0" step=".01" name="gasto" defaultValue={registro?.gasto||''} placeholder="0"/></label>}
    <label>Nota o enlace (opcional)<input name="nota" maxLength={300} defaultValue={registro?.nota}/></label>
    {error&&<p role="alert">{error}</p>}
    {listo?<div className="se-listo" role="status"><Dibujo de="listo" tam={64}/><div><b>Semana guardada.</b></div>
      {avanzar&&<button type="button" className="accion" onClick={avanzar}>Siguiente pendiente<ArrowRight size={20} aria-hidden/></button>}<button type="button" className="linea" onClick={ver}>Ver mis actividades</button></div>
    :<button className="accion" type="submit" disabled={ocupado}><Check size={20} aria-hidden/>{registro?'Actualizar semana':'Guardar semana'}</button>}
  </form>
}
