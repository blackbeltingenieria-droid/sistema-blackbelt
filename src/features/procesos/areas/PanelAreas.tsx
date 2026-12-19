import { Link } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { ArrowRight, ArrowLeft, CalendarDays, ChartColumn, LayoutGrid, ListChecks, PencilLine, Wallet, Clock, Target, type LucideIcon } from 'lucide-react';
import { todayIso } from '../../../lib/autofill';
import { MonthSelect } from '../../../components/ui/MonthSelect';
import { getAreas } from '../../catalogs/services/catalog-service';
import type { Area } from '../../catalogs/types';
import { getMovements } from '../../movements/services/movement-service';
import { getBudgets } from '../../budgets-allocation/services/budget-service';
import type { Indicador } from '../domain/indicadores';
import type { Registro as Fila } from '../domain/tablas';
import { NOMBRES } from '../domain/mapa';
import { formato } from '../components/presentacion';
import { periodo } from '../domain/objetivos';
import { Agenda } from './Agenda';
import { Semana } from './Semana';
import { asignaciones, demoRegistros, equipo, esPersona, fecha, finanzas, guardarSemana, numero, resumen, soles, tarifas, type Registro, type Encargo } from './modelo';
import './areas.css';

const dibujos=import.meta.glob<string>('./area*.svg',{eager:true,query:'?url',import:'default'});
const ilustracion=(area:Area)=>dibujos['./area'+([0,1,4,3,0,5,4,0,5,4,3,0,2,2,5,4,2,0,4,5,1][area.id-1]??0)+'.svg'];
const memoria=new Map<string,Registro[]>();
function cargarMes(mes:string){
  if(!memoria.has(mes))memoria.set(mes,mes>='2026-07'&&mes<='2026-12'?demoRegistros(mes,todayIso()):[]);
  return memoria.get(mes)!;
}
type Datos={areas:Area[];movimientos:Awaited<ReturnType<typeof getMovements>>;metas:Awaited<ReturnType<typeof getBudgets>>};
type Props={persona:string;gerente:boolean;mes:string;meses:string[];cambiarMes:(m:string)=>void;ir:(v:string)=>void;indicadores:Indicador[];seguimiento:Fila[]};
type Vista='Áreas'|'Comparar'|'Mi semana'|'Actividades'|'Reuniones';
const secciones:[Vista,LucideIcon][]=[['Áreas',LayoutGrid],['Comparar',ChartColumn],['Mi semana',PencilLine],['Actividades',ListChecks],['Reuniones',CalendarDays]];
export default function PanelAreas(props:Props){
  const [datos,cargar]=useState<Datos>();
  const [error,fallo]=useState(false);
  const [version,refrescar]=useState(0);
  const {gerente,persona}=props;
  useEffect(()=>{
    let vigente=true;
    Promise.all([getAreas(),gerente?getMovements():[],gerente?getBudgets():[]]).then(([areas,movimientos,metas])=>{
      if(vigente){cargar({areas,movimientos,metas});fallo(false)}
    }).catch(()=>{if(vigente)fallo(true)});
    return ()=>{vigente=false};
  },[gerente,version]);
  if(error)return <button onClick={()=>refrescar(version+1)}>No se pudieron leer las áreas. Reintentar</button>;
  if(!datos)return <p>Cargando áreas…</p>;
  if(!esPersona(persona))return <p>Seleccione un perfil de la demo.</p>;
  return <Panel {...props} persona={persona} datos={datos} refrescar={()=>refrescar(version+1)}/>;
}
function Panel({datos,gerente,persona,mes,meses,cambiarMes,ir,indicadores,seguimiento,refrescar}:Props&{persona:keyof typeof tarifas;datos:Datos;refrescar:()=>void}){
  const [vista,mostrar]=useState<Vista>(gerente?'Áreas':'Mi semana');
  const [area,filtrar]=useState('');
  const [responsable,porPersona]=useState('');
  const [codigo,porProceso]=useState('');
  const [semana,porSemana]=useState('');
  const [id,seleccionar]=useState('');
  const [,actualizar]=useState(0);
  const [orden,ordenar]=useState<'estimado'|'contable'>('estimado');
  const hoy=todayIso();
  const propias=asignaciones.filter(a=>a.persona===persona);
  const visibles=gerente?asignaciones:propias;
  const misAreas=datos.areas.filter(a=>propias.some(t=>t.area===a.code));
  const catalogo=vista==='Reuniones'?datos.areas:vista==='Mi semana'||!gerente?misAreas:datos.areas;
  const seleccion=catalogo.find(a=>a.code===area);
  const elegidas=catalogo.filter(a=>!seleccion||a.code===seleccion.code);
  const tareas=visibles.filter(a=>!seleccion||a.area===seleccion.code);
  const lista=cargarMes(mes).filter(r=>visibles.some(t=>t.id===r.id));
  const total=resumen(lista,tareas);
  const contable=(areas:Area[])=>finanzas(mes,areas.map(a=>a.id),datos.movimientos,datos.metas);
  const libro=contable(elegidas);
  const detalle=tareas.find(a=>a.id===id);
  const titulo=(c:string)=>datos.areas.find(a=>a.code===c)?.name;
  function navegar(v:Vista,c='',clave=''){
    mostrar(v);filtrar(c);seleccionar(clave);porPersona('');porProceso('');porSemana('');window.scrollTo(0,0);
  }
  function guardar(r:Registro){
    memoria.set(mes,guardarSemana(cargarMes(mes),r,persona,hoy));actualizar(v=>v+1);
  }
  const grupos=elegidas.map(a=>{
    const vinculadas=tareas.filter(t=>t.area===a.code);
    const resumenArea=resumen(lista,vinculadas);
    return {a,vinculadas,...resumenArea,contable:contable([a]).costo};
  });
  const tabs=secciones.filter(([k])=>gerente||!['Áreas','Comparar'].includes(k));
  const actividades=tareas.filter(a=>(!responsable||a.persona===responsable)&&(!codigo||a.codigo===codigo));
  const historial=total.registros.filter(r=>(!semana||!semana.startsWith(mes)||semana===r.semana)&&actividades.some(a=>a.id===r.id)).sort((a,b)=>b.semana.localeCompare(a.semana)||b.fecha.localeCompare(a.fecha));
  const pendientes=actividades.filter(a=>!total.registros.some(r=>r.id===a.id&&r.semana===periodo(hoy,'Semana').inicio));
  const semanaActual=periodo(hoy,'Semana').inicio.startsWith(mes);
  const esCosto=vista==='Áreas'||vista==='Comparar';
  const accesoAnterior=gerente?'equipo':'registro';
  return <section className="bb-areas" aria-label="Gestión por áreas">
    <nav aria-label="Vistas por área">{tabs.map(([v,Icono])=><button key={v} aria-current={v===vista?'page':undefined} onClick={()=>navegar(v,v==='Áreas'||v==='Comparar'||v==='Mi semana'?'':area)}><Icono size={20}/>{v}</button>)}
      <button className="enlace" onClick={()=>ir('objetivos')}>Objetivos</button>
      <button className="enlace" onClick={()=>ir(accesoAnterior)}>Panel anterior</button>
    </nav>
    <div className="fila filtros">
      <select aria-label="Filtrar por área" value={seleccion?.code??''} onChange={e=>navegar(vista,e.target.value)}>
        <option value="">{gerente&&vista!=='Mi semana'?'Todas las áreas':'Mis áreas'}</option>
        {catalogo.map(a=><option key={a.code} value={a.code}>{a.name}</option>)}
      </select>
      {vista!=='Reuniones'&&<MonthSelect id="areas-mes" label="Mes de seguimiento" value={mes} months={meses} onChange={m=>{cambiarMes(m);porSemana('')}} className="[&>label]:sr-only"/>}
    </div>
    {esCosto&&gerente&&<>
      {seleccion&&<button className="enlace" onClick={()=>navegar('Áreas',detalle?area:'')}><ArrowLeft size={18}/>{detalle?seleccion.name:'Todas las áreas'}</button>}
      <div className="fila"><h2>{detalle?detalle.codigo+' · '+NOMBRES[detalle.codigo]:seleccion?.name??(vista==='Áreas'?'Costo por área':'Comparar costos')}</h2>
        <button className="linea" onClick={()=>{navegar('Actividades',area);if(detalle)porProceso(detalle.codigo)}}>Ver actividades <ArrowRight size={18}/></button>
      </div>
      {detalle?<Detalle {...{lista,indicadores}} tarea={detalle} registrar={detalle.persona===persona?()=>navegar('Mi semana',area,id):undefined}/>:
      <>
        <div className="metricas">
          <Dato icono={Wallet} titulo="Costo validado" valor={libro.filas.length?soles(libro.costo):'Sin registros'}/>
          <Dato icono={Clock} titulo="Horas registradas" valor={numero(total.horas)+' h'}/>
          <Dato icono={Target} titulo="Presupuesto usado" valor={libro.uso===null?'Sin presupuesto':numero(libro.uso)+' %'}/>
        </div>
        <details className="panel fuente"><summary>Ver costos y presupuesto de Finanzas · {libro.filas.length} movimientos</summary>
          <p>Presupuesto de costos · {soles(libro.presupuesto)}. Se incluyen los costos reconocidos validados y con control correcto del mes, incluso si falta presupuesto.</p>
          <div className="acciones"><button className="enlace" onClick={refrescar}>Actualizar desde Finanzas</button>
            <Link className="enlace" to="/movements">Ingresos y egresos</Link><Link className="enlace" to="/budgets">Presupuesto</Link></div>
          {libro.filas.map(m=><div className="renglon" key={m.id}><span>{m.movement_code} · {m.detail}<small>{datos.areas.find(a=>a.id===m.area_id)?.name} · {fecha(m.movement_date)}</small></span><b>{soles(m.amount)}</b></div>)}
        </details>
        <div className="fila"><h3>{seleccion?'Procesos del área':vista==='Áreas'?'Áreas de trabajo · '+grupos.length:'Ordenar por costo'}</h3>
          {vista==='Comparar'&&!seleccion&&<select aria-label="Costo a comparar" value={orden} onChange={e=>ordenar(e.target.value==='contable'?'contable':'estimado')}><option value="estimado">Estimado semanal acumulado</option><option value="contable">Validado en Finanzas</option></select>}
          {seleccion&&<b>{soles(total.estimado)} estimados</b>}
        </div>
        <p className="suave">Estimado del mes = horas × tarifa de prueba + gastos informados. Se muestra aparte del costo validado.</p>
        {seleccion?<div className="panel">{tareas.map(t=>{
          const r=resumen(lista,[t]);
          return <button className="renglon" key={t.id} onClick={()=>navegar('Áreas',area,t.id)}>
            <span><b>{t.codigo} · {NOMBRES[t.codigo]}</b><small>{t.persona} · {t.resultado} · {r.registros.length?r.cantidad+' de '+t.meta:'Sin registro'}</small></span>
            <b>{soles(r.estimado)} <ArrowRight size={18}/></b>
          </button>
        })}</div>:vista==='Áreas'?<div className="tarjetas">{grupos.map(({a,vinculadas,estimado,horas,registros,contable})=>
          <button className="panel tarjeta" key={a.code} onClick={()=>navegar('Áreas',a.code)}>
            <img src={ilustracion(a)} alt=""/><h3>{a.name}</h3><strong>{registros.length?soles(estimado):'Sin registro'}</strong><small>Estimado · {contable?soles(contable)+' validados':'Sin costo validado'}</small>
            <div className="fila"><span>{vinculadas.length} {vinculadas.length===1?'proceso':'procesos'} · {numero(horas)} h</span><ArrowRight size={19}/></div>
          </button>)}</div>:
          <div className="panel">{[...grupos].sort((a,b)=>b[orden]-a[orden]).map(g=><button className="grafico" key={g.a.code} onClick={()=>navegar('Áreas',g.a.code)}>
            <span className="fila"><b>{g.a.name}</b><span>{g[orden]||orden==='estimado'?soles(g[orden]):'Sin registros'} <ArrowRight size={16}/></span></span>
            <progress value={g[orden]} max={Math.max(1,...grupos.map(x=>x[orden]))}/>
          </button>)}</div>}
      </>}
    </>}
    {vista==='Mi semana'&&<Semana key={area+mes+id} {...{lista,mes,hoy,guardar}} titulo={titulo} inicial={id} tareas={tareas.filter(t=>t.persona===persona)} ver={()=>navegar('Actividades',area)}/>}
    {vista==='Reuniones'&&<Agenda areas={datos.areas} area={area} gerente={gerente} actor={persona} revision={()=>ir('revision')}/>}
    {vista==='Actividades'&&<>
      <div className="fila"><h2>{gerente?'Actividades por área':'Mis actividades'}</h2>
        <button className="accion" onClick={()=>navegar('Mi semana',misAreas.some(a=>a.code===area)?area:'')}>Registrar mi semana</button></div>
      <div className="acciones">
        {gerente&&<select aria-label="Responsable de actividad" value={responsable} onChange={e=>porPersona(e.target.value)}><option value="">Todo el equipo</option>{equipo.map(n=><option key={n}>{n}</option>)}</select>}
        <select aria-label="Semana de actividad" value={semana} onChange={e=>porSemana(e.target.value)}><option value="">Todas las semanas</option>
          {[...new Set(lista.map(r=>r.semana).concat(semanaActual?[periodo(hoy,'Semana').inicio]:[]))].sort().reverse().map(d=><option key={d} value={d}>Desde el {fecha(d)}</option>)}</select>
        <select aria-label="Proceso de actividad" value={codigo} onChange={e=>porProceso(e.target.value)}><option value="">Todos los procesos</option>{[...new Set(tareas.map(a=>a.codigo))].map(c=><option key={c} value={c}>{c} · {NOMBRES[c]}</option>)}</select>
      </div>
      {semanaActual&&<details className="panel fuente"><summary>Sin registrar esta semana · {pendientes.length}</summary>
        {pendientes.map(t=><p key={t.id}>{t.persona} · {titulo(t.area)} · {NOMBRES[t.codigo]}</p>)}</details>}
      <h3>{historial.length} registros · {numero(historial.reduce((s,r)=>s+r.horas,0))} h</h3>
      {historial.map(r=>{
        const t=actividades.find(x=>x.id===r.id)!;
        return <article key={r.id+r.semana} className="panel historial">
          <div className="fila"><b>{titulo(t.area)} · {NOMBRES[t.codigo]}</b><span className="etiqueta">{t.persona}</span></div>
          <small>Semana del {fecha(r.semana)} · Actualizado el {fecha(r.fecha)}</small>
          <p>{r.actividades.join(' · ')||'Resumen del proceso'}</p>
          <div className="fila"><b>{numero(r.horas)} h · {t.resultado} · {r.cantidad}</b>
          {gerente&&<span>{soles(r.horas*tarifas[t.persona]+r.gasto)} estimados</span>}</div>
          <small>Gasto adicional · {soles(r.gasto)} {r.nota&&' · '+r.nota}</small>
        </article>
      })}
      {gerente&&<details className="panel fuente"><summary>Plan de trabajo anterior · tareas vinculadas por proceso</summary>
        <p>Las tareas anteriores no indican un área financiera. Se muestran por proceso y no se incluyen en las horas.</p>
        {seguimiento.filter(f=>String(f.inicio??'').slice(0,7)<=mes&&String(f.fecha_limite??'').slice(0,7)>=mes&&actividades.some(t=>String(f.indicador).startsWith(t.codigo+'.'))&&(!responsable||String(f.responsable).includes(responsable))).map(f=><p key={String(f.id)}>{String(f.titulo)} · {String(f.responsable)} · {Number(f.avance_pct)} %</p>)}
        <button className="enlace" onClick={()=>ir('equipo')}>Abrir seguimiento del equipo</button></details>}
    </>}
    <small>Demo local · Asignaciones, metas y tarifas provisionales. Los cambios se borran al recargar.</small>
  </section>
}
function Dato({icono:Icono,titulo,valor}:{icono:LucideIcon;titulo:string;valor:string}){
  return <div><Icono size={28}/><span><small>{titulo}</small><strong>{valor}</strong></span></div>
}
function Detalle({lista,tarea:t,registrar,indicadores}:{lista:Registro[];tarea:Encargo;registrar?:()=>void;indicadores:Indicador[]}){
  const r=resumen(lista,[t]);
  return <>
    <div className="fila"><h3>{t.resultado} · {r.registros.length?r.cantidad+' de '+t.meta:'Sin registro'}</h3><span className="etiqueta">{t.persona}</span></div>
    <div className="metricas">
      <Dato icono={Target} titulo="Cumplimiento mensual" valor={r.registros.length?numero(100*r.cantidad/t.meta)+' %':'Sin registro'}/>
      <Dato icono={Wallet} titulo={'Costo por '+t.unidad} valor={r.cantidad?soles(r.estimado/r.cantidad):'Sin resultado'}/>
      <Dato icono={Clock} titulo={'Tiempo por '+t.unidad} valor={r.cantidad?numero(r.horas/r.cantidad)+' h':'Sin resultado'}/>
    </div>
    <div className="doble"><article className="panel">
      <h3>Costo estimado · {soles(r.estimado)}</h3>
      <p>{numero(r.horas)} h × {soles(tarifas[t.persona])} por hora + {soles(r.gastos)} de gastos</p>
      <p>Productividad · {r.horas?numero(r.cantidad/r.horas)+' resultados por hora':'Sin horas'}</p>
      <h3>Actividades</h3>
      {t.actividades.map(x=><p key={x}>{x} · {r.registros.filter(f=>f.actividades.includes(x)).length} sem.</p>)}
      {registrar&&<button className="accion" onClick={registrar}>Registrar mi semana</button>}
    </article><article className="panel"><h3>Indicadores de calidad</h3><small>Datos de los formatos del proceso en toda la organización.</small>
      {indicadores.filter(i=>i.proceso===t.codigo).map(i=><div key={i.cod} className="renglon"><span>{i.nombre}</span><b>{formato(i)}</b></div>)}
    </article></div>
  </>
}
