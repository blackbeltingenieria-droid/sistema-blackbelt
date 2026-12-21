import { areaDe, registrarGastos, vinculado, estado, type Gasto, movimientosPara } from './gastosDemo';
import { cargarMes, guardarMes, vigentes, DERIVADO } from './semanas';
import { Link, useNavigate } from 'react-router-dom';
import { DEMO_MODE, PRESENTACION } from '../../../lib/demo-mode';
import { consultar, identificar, type Accion, type PanelRemoto, type Parametros } from './remoto';
import { useEffect, useRef, useState } from 'react';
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
import { procesosDemo, avanceArea, estructura, grupoDe, asignaciones, equipo, esPersona, fecha, finanzas, guardarSemana, numero, resumen, ritmoEsperado, soles, tarifas, type Registro, type Encargo } from './modelo';
import './areas.css';

const dibujos=import.meta.glob<string>('./area*.svg',{eager:true,query:'?url',import:'default'});
const ilustracion=(area:Area)=>dibujos['./area'+([0,1,4,3,0,5,4,0,5,4,3,0,2,2,5,4,2,0,4,5,1][area.id-1]??0)+'.svg'];
type Datos={areas:Area[];movimientos:Awaited<ReturnType<typeof getMovements>>;metas:Awaited<ReturnType<typeof getBudgets>>};
type Props={usuario:number;pendientes:number;persona:string;gerente:boolean;mes:string;meses:string[];cambiarMes:(m:string)=>void;ir:(v:string)=>void;indicadores:Indicador[];seguimiento:Fila[]};
type Vista='Áreas'|'Comparar'|'Mi semana'|'Actividades'|'Reuniones';
const secciones:[Vista,LucideIcon][]=[['Áreas',LayoutGrid],['Comparar',ChartColumn],['Mi semana',PencilLine],['Actividades',ListChecks],['Reuniones',CalendarDays]];
export default function PanelAreas(props:Props){
  const [datos,cargar]=useState<Datos>();
  const [error,fallo]=useState(false);
  const [version,refrescar]=useState(0);
  const {gerente,usuario,mes}=props;
  const persona=DEMO_MODE?props.persona:identificar(usuario);
  const [panel,cambiar]=useState<PanelRemoto>();
  const [mesListo,listo]=useState('');
  const turno=useRef(0);
  const volver=<button className="underline" onClick={()=>props.ir('registro')}>Abrir registros y objetivos</button>;
  async function persistir(accion:Accion,datos:object){
    if(!persona||!esPersona(persona)||DEMO_MODE)throw Error('Cuenta no habilitada.');
    const n=++turno.current;
    const nuevo=await consultar(mes,persona,gerente,accion,datos);
    if(n===turno.current)cambiar(nuevo);
  }
  useEffect(()=>{
    if(DEMO_MODE||!persona||!esPersona(persona))return;
    let vigente=true;
    const n=++turno.current;
    consultar(mes,persona,gerente).then(resultado=>{
      if(vigente&&n===turno.current){cambiar(resultado);listo(mes)}
    }).catch(()=>{if(vigente&&n===turno.current)fallo(true)});
    return ()=>{vigente=false};
  },[mes,persona,gerente,version]);
  useEffect(()=>{
    let vigente=true;
    Promise.all([getAreas(),PRESENTACION?movimientosPara(usuario):gerente?getMovements():[],gerente?getBudgets():[]]).then(([areas,movimientos,metas])=>{
      if(vigente){cargar({areas,movimientos,metas})}
    }).catch(()=>{if(vigente)fallo(true)});
    return ()=>{vigente=false};
  },[gerente,usuario,version]);
  if(!persona||!esPersona(persona))return volver;
  if(error)return <div role="alert">No se pudieron leer las áreas. <button className="underline" onClick={()=>{fallo(false);refrescar(version+1)}}>Reintentar</button> · {volver}</div>;
  if(!datos)return <p>Cargando áreas…</p>;
  return <Panel {...props} remoto={panel} persistir={persistir} esperando={!DEMO_MODE&&mesListo!==mes} persona={persona} datos={datos} refrescar={()=>refrescar(version+1)}/>;
}
function Panel({usuario,datos,pendientes:numeroAvisos,remoto,persistir,esperando,gerente,persona,mes,meses,cambiarMes,ir,indicadores,seguimiento,refrescar}:Props&{remoto?:PanelRemoto;esperando:boolean;persistir:(accion:Accion,datos:object)=>Promise<void>;persona:keyof typeof tarifas;datos:Datos;refrescar:()=>void}){
  const [vista,mostrar]=useState<Vista>(gerente?'Áreas':'Mi semana');
  const [area,filtrar]=useState('');
  const [responsable,porPersona]=useState('');
  const [codigo,porProceso]=useState('');
  const [semana,porSemana]=useState('');
  const [id,seleccionar]=useState('');
  const [,actualizar]=useState(0);
  const [orden,ordenar]=useState<'estimado'|'contable'>(DEMO_MODE?'estimado':'contable');
  const hoy=todayIso();
  const irA=useNavigate();
  if(esperando)return <p>Cargando registros del mes…</p>;
  const definiciones=PRESENTACION?procesosDemo:DEMO_MODE?asignaciones:asignaciones.map(a=>{
    const config=remoto?.parametros.find(p=>p.id===a.id);
    return {...a,meta:config?.meta??0,tarifa:config?.tarifa??null};
  });
  const agrupar=(c:string)=>PRESENTACION?grupoDe(c):c;
  const areas=PRESENTACION?estructura.map(g=>({...datos.areas.find(a=>a.code===g.code)!,code:g.code,name:g.name})):datos.areas;
  const propias=definiciones.filter(a=>a.persona===persona);
  const visibles=gerente?definiciones:propias;
  const misAreas=areas.filter(a=>propias.some(t=>agrupar(t.area)===a.code));
  const catalogo=vista==='Reuniones'?areas:vista==='Mi semana'||!gerente?misAreas:areas;
  const seleccion=catalogo.find(a=>a.code===area);
  const elegidas=catalogo.filter(a=>!seleccion||a.code===seleccion.code);
  const tareas=visibles.filter(a=>!seleccion||agrupar(a.area)===seleccion.code);
  const lista=(DEMO_MODE?cargarMes(mes):remoto?.semanas??[]).filter(r=>visibles.some(t=>t.id===r.id));
  const total=resumen(lista,tareas);
  const contable=(areas:Area[])=>finanzas(mes,datos.areas.filter(a=>areas.some(g=>g.code===agrupar(a.code))).map(a=>a.id),datos.movimientos,datos.metas);
  const libro=contable(elegidas);
  const detalle=tareas.find(a=>a.id===id);
  const titulo=(c:string)=>areas.find(a=>a.code===agrupar(c))?.name;
  const origen=(c:string)=>datos.areas.find(a=>a.code===c)?.name;
  function navegar(v:Vista,c='',clave=''){
    mostrar(v);filtrar(c);seleccionar(clave);porPersona('');porProceso('');porSemana('');window.scrollTo(0,0);
  }
  async function guardar(r:Registro,gastos:Gasto[]){
    if(!DEMO_MODE){
      guardarSemana(lista,r,persona,hoy);
      return persistir('semana',r);
    }
    const guardados=guardarSemana(vigentes(mes,r),{...r,version:(r.version??0)+1},persona,hoy);
    if(PRESENTACION&&gastos.length){
      const tarea=propias.find(t=>t.id===r.id);
      if(!tarea)throw Error('Proceso no asignado.');
      registrarGastos(usuario,tarea,r.semana,gastos,hoy);
      refrescar();
    }
    guardarMes(mes,guardados);actualizar(v=>v+1);
  }
  const borradores=PRESENTACION?datos.movimientos.filter(m=>m.procesoDemo&&m.mes===mes&&m.status==='BORRADOR'&&(!seleccion||areaDe(m)===seleccion.code)):[];
  const grupos=elegidas.map(a=>{
    const vinculadas=tareas.filter(t=>agrupar(t.area)===a.code);
    const resumenArea=resumen(lista,vinculadas);
    const completo=resumenArea.registros.every(r=>vinculadas.find(t=>t.id===r.id)?.tarifa!=null);
    return {a,vinculadas,completo,pendiente:borradores.filter(m=>areaDe(m)===a.code).reduce((s,m)=>s+m.amount,0),...resumenArea,contable:contable([a]).costo};
  });
  const tabs=secciones.filter(([k])=>gerente||!['Áreas','Comparar'].includes(k));
  const actividades=tareas.filter(a=>(!responsable||a.persona===responsable)&&(!codigo||a.codigo===codigo));
  const historial=total.registros.filter(r=>(!semana||!semana.startsWith(mes)||semana===r.semana)&&actividades.some(a=>a.id===r.id)).sort((a,b)=>b.semana.localeCompare(a.semana)||b.fecha.localeCompare(a.fecha));
  const pendientes=actividades.filter(a=>!(PRESENTACION&&a.codigo===DERIVADO)&&!total.registros.some(r=>r.id===a.id&&r.semana===periodo(hoy,'Semana').inicio));
  const semanaActual=periodo(hoy,'Semana').inicio.startsWith(mes);
  const esCosto=vista==='Áreas'||vista==='Comparar';
  const control=avanceArea(tareas,lista,semanaActual?periodo(hoy,'Semana').inicio:'');
  const faltanSemana=tareas.filter(t=>!(PRESENTACION&&t.codigo===DERIVADO)&&!lista.some(r=>r.id===t.id&&r.semana===periodo(hoy,'Semana').inicio)).length;
  const accesoAnterior=gerente?'equipo':'registro';
  return <section className="bb-areas" aria-label="Gestión por áreas">
    <nav aria-label="Vistas por área">{tabs.map(([v,Icono])=><button key={v} aria-current={v===vista?'page':undefined} onClick={()=>v==='Reuniones'&&PRESENTACION?irA('/reuniones'):navegar(v,v==='Áreas'||v==='Comparar'||v==='Mi semana'?'':area)}><Icono size={20}/>{v}</button>)}
      <button className="enlace" onClick={()=>ir('objetivos')}>Objetivos</button>
      <button className="enlace" onClick={()=>ir('avisos')}>Pendientes{numeroAvisos>0?' ('+numeroAvisos+')':''}</button>
      <button className="enlace" onClick={()=>ir(accesoAnterior)}>{DEMO_MODE?'Panel anterior':'Más opciones'}</button>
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
      <div className="fila"><h2>{detalle?detalle.codigo+' · '+NOMBRES[detalle.codigo]:seleccion?.name??(vista==='Áreas'?(PRESENTACION?'Costos y cumplimiento por área':'Costo por área'):'Comparar costos')}</h2>
        <button className="linea" onClick={()=>{navegar('Actividades',area);if(detalle)porProceso(detalle.codigo)}}>Ver actividades <ArrowRight size={18}/></button>
      </div>
      {detalle?<Detalle {...{lista,indicadores}} parametros={remoto?.parametros.find(p=>p.id===detalle.id)} configurar={p=>persistir('parametros',p)} tarea={detalle} registrar={detalle.persona===persona?()=>navegar('Mi semana',area,id):undefined}/>:
      <>
        <div className="metricas">
          <Dato icono={Wallet} titulo="Costo validado" valor={libro.filas.length?soles(libro.costo):'Sin registros'}/>
          <Dato icono={Clock} titulo="Horas registradas" valor={numero(total.horas)+' h'}/>
          <Dato icono={Target} titulo="Presupuesto usado" valor={libro.uso===null?'Sin presupuesto':Math.round(libro.uso)+' %'}/>
        </div>
        {PRESENTACION&&<Link className="linea" to={'/movements?procesos='+mes}>Revisar gastos en Finanzas · {borradores.filter(m=>!m.procesoDemo?.observacion).length} por validar{borradores.some(m=>m.procesoDemo?.observacion)?', '+borradores.filter(m=>m.procesoDemo?.observacion).length+' en corrección':''} <ArrowRight size={18}/></Link>}
        {vista==='Áreas'&&<div className="resumen-desempeno">
          <div><small>Metas cumplidas</small><b>{control.total?control.cumplidas+' de '+control.total:'Sin metas'}</b></div>
          <div><small>Procesos sin meta</small><b>{tareas.length-control.total}</b></div>
          {semanaActual&&<button className="linea" onClick={()=>{navegar('Actividades',area);porSemana(periodo(hoy,'Semana').inicio)}}>{faltanSemana?'Sin registrar esta semana · '+faltanSemana:'Semana completa · Ver registros'} →</button>}
        </div>}
        <details className="panel fuente"><summary>Ver costos y presupuesto de Finanzas · {libro.filas.length} movimientos</summary>
          <p>Presupuesto de costos · {soles(libro.presupuesto)}. Se incluyen los costos reconocidos validados y con control correcto del mes, incluso si falta presupuesto.</p>
          <div className="acciones"><button className="enlace" onClick={refrescar}>Actualizar desde Finanzas</button>
            <Link className="enlace" to="/movements">Ingresos y egresos</Link><Link className="enlace" to="/budgets">Presupuesto</Link></div>
          {libro.filas.map(m=><div className="renglon" key={m.id}><span>{m.movement_code} · {m.detail}<small>{datos.areas.find(a=>a.id===m.area_id)?.name} · {fecha(m.movement_date)}</small></span><b>{soles(m.amount)}</b></div>)}
        </details>
        <div className="fila"><h3>{seleccion?'Procesos del área':vista==='Áreas'?'Áreas de trabajo · '+grupos.length:'Ordenar por costo'}</h3>
          {vista==='Comparar'&&!seleccion&&<select aria-label="Costo a comparar" value={orden} onChange={e=>ordenar(e.target.value==='contable'?'contable':'estimado')}><option value="estimado">Estimado semanal acumulado</option><option value="contable">Validado en Finanzas</option></select>}
          {seleccion&&total.registros.length>0&&grupos[0]?.completo&&<b>{soles(total.estimado)} estimados</b>}
        </div>
        <p className="suave">{DEMO_MODE?'Estimado del mes = horas × tarifa de prueba + gastos informados.':'El costo validado viene de Finanzas. Para estimar por proceso, defina su meta y tarifa mensual.'}</p>
        {PRESENTACION&&!seleccion&&vista==='Áreas'&&<small>Avance promedio · Cada proceso con registro aporta hasta el 100 %. No es lo mismo que «metas cumplidas», que cuenta solo las logradas por completo.</small>}
        {seleccion?<div className="panel">{tareas.map(t=>{
          const r=resumen(lista,[t]);
          return <button className="renglon" key={t.id} onClick={()=>navegar('Áreas',area,t.id)}>
            <span><b>{t.codigo+' · '+NOMBRES[t.codigo]}</b><small>{t.persona} · {t.resultado} · {r.registros.length?r.cantidad+(t.meta?' de '+t.meta:''):'Sin registro'}</small></span>
            <b>{!t.tarifa?'Definir meta y tarifa':soles(r.estimado)} <ArrowRight size={18}/></b>
          </button>
        })}</div>:vista==='Áreas'?<div className={PRESENTACION?'tarjetas principales':'tarjetas'}>{grupos.map(({a,vinculadas,pendiente,estimado,horas,registros,contable,completo})=>
          <button className="panel tarjeta" key={a.code} onClick={()=>navegar('Áreas',a.code)}>
            <img src={ilustracion(a)} alt=""/><h3>{a.name}</h3><strong>{contable?soles(contable):'Sin costo validado'}</strong><small>{contable?'Validado · ':''}{registros.length?(completo?soles(estimado)+' estimados':'Falta tarifa'):'Sin registro semanal'}</small>
            {PRESENTACION&&<small className={pendiente?'por-validar':''}>{pendiente?soles(pendiente)+' pendientes en Finanzas':'Sin gastos pendientes de Procesos'}</small>}
            {PRESENTACION&&<Avance ritmo={ritmoEsperado(mes,hoy)} datos={avanceArea(vinculadas,registros,semanaActual?periodo(hoy,'Semana').inicio:'')}/>}
            <div className="fila"><span>{vinculadas.length} {vinculadas.length===1?'proceso':'procesos'} · {numero(horas)} h</span><ArrowRight size={19}/></div>
          </button>)}</div>:
          <div className="panel">{[...grupos].sort((a,b)=>b[orden]-a[orden]).map(g=><button className="grafico" key={g.a.code} onClick={()=>navegar('Áreas',g.a.code)}>
            <span className="fila"><b>{g.a.name}</b><span>{orden==='estimado'&&!g.completo?'Falta tarifa':g[orden]?soles(g[orden]):'Sin registros'} <ArrowRight size={16}/></span></span>
            <progress value={orden==='estimado'&&!g.completo?0:g[orden]} max={Math.max(1,...grupos.map(x=>x[orden]))}/>
          </button>)}</div>}
      </>}
    </>}
    {vista==='Mi semana'&&<Semana usuario={usuario} refrescar={refrescar} movimientos={datos.movimientos} key={area+mes+id} {...{lista,mes,hoy,guardar}} titulo={PRESENTACION?titulo:origen} unificado={PRESENTACION} inicial={id} tareas={tareas.filter(t=>t.persona===persona&&!(PRESENTACION&&t.codigo===DERIVADO))} derivado={PRESENTACION&&tareas.some(t=>t.persona===persona&&t.codigo===DERIVADO)} ver={()=>navegar('Actividades',area)}/>}
    {vista==='Reuniones'&&<Agenda agenda={remoto?.reuniones??[]} persistir={r=>persistir('agenda',r)} areas={areas} area={area} gerente={gerente} actor={persona} revision={()=>ir('revision')}/>}
    {vista==='Actividades'&&<>
      <div className="fila"><h2>{gerente?'Actividades por área':'Mis actividades'}</h2>
        <button className="accion" onClick={()=>navegar('Mi semana',misAreas.some(a=>a.code===area)?area:'')}>Registrar mi semana</button></div>
      <div className="acciones">
        {gerente&&<select aria-label="Responsable de actividad" value={responsable} onChange={e=>porPersona(e.target.value)}><option value="">Todo el equipo</option>{equipo.map(n=><option key={n}>{n}</option>)}</select>}
        <select aria-label="Semana de actividad" value={semana} onChange={e=>porSemana(e.target.value)}><option value="">Todas las semanas</option>
          {[...new Set(lista.map(r=>r.semana).concat(semanaActual?[periodo(hoy,'Semana').inicio]:[]))].sort().reverse().map(d=><option key={d} value={d}>Desde el {fecha(d)}</option>)}</select>
        <select aria-label="Proceso de actividad" value={codigo} onChange={e=>porProceso(e.target.value)}><option value="">Todos los procesos</option>{[...new Set(tareas.map(a=>a.codigo))].map(c=><option key={c} value={c}>{c} · {NOMBRES[c]}</option>)}</select>
      </div>
      {semanaActual&&<details open={!!pendientes.length} className="panel fuente"><summary>Sin registrar esta semana · {pendientes.length}</summary>
        {pendientes.map(t=><p key={t.id}>{t.persona} · {titulo(t.area)} · {NOMBRES[t.codigo]}</p>)}</details>}
      <h3>{historial.length} registros · {numero(historial.reduce((s,r)=>s+r.horas,0))} h</h3>
      {historial.map(r=>{
        const t=actividades.find(x=>x.id===r.id)!;
        return <article key={r.id+r.semana} className="panel historial">
          <div className="fila"><b>{titulo(t.area)} · {NOMBRES[t.codigo]}</b><span className="etiqueta">{t.persona}</span></div>
          <small>Semana del {fecha(r.semana)} · Actualizado el {fecha(r.fecha)}</small>
          <p>{r.actividades.join(' · ')||'Resumen del proceso'}</p>
          <div className="fila"><b>{numero(r.horas)} h · {t.resultado} · {r.cantidad}</b>
          {gerente&&t.tarifa!=null&&<span>{soles((r.costo??r.horas*t.tarifa)+r.gasto)} estimados</span>}</div>
          {PRESENTACION&&datos.movimientos.filter(m=>vinculado(m,r.id,r.semana)).map(m=><small key={m.id}>{m.detail} · {soles(m.amount)} · {estado(m)}</small>)}
          <small>{PRESENTACION?'Gasto previo de prueba':'Gasto adicional'} · {soles(r.gasto)} {r.nota&&' · '+r.nota}</small>
        </article>
      })}
      {gerente&&<details className="panel fuente"><summary>Plan de trabajo anterior · tareas vinculadas por proceso</summary>
        <p>Las tareas anteriores no indican un área financiera. Se muestran por proceso y no se incluyen en las horas.</p>
        {seguimiento.filter(f=>String(f.inicio??'').slice(0,7)<=mes&&String(f.fecha_limite??'').slice(0,7)>=mes&&actividades.some(t=>String(f.indicador).startsWith(t.codigo+'.'))&&(!responsable||String(f.responsable).includes(responsable))).map(f=><p key={String(f.id)}>{String(f.titulo)} · {String(f.responsable)} · {Number(f.avance_pct)} %</p>)}
        <button className="enlace" onClick={()=>ir('equipo')}>Abrir seguimiento del equipo</button></details>}
    </>}
    {DEMO_MODE?<small>Demo local · Asignaciones, metas y tarifas provisionales. Los cambios se guardan solo en este navegador.</small>:<button className="enlace" onClick={refrescar}>Actualizar datos</button>}
  </section>
}
function Dato({icono:Icono,titulo,valor}:{icono:LucideIcon;titulo:string;valor:string}){
  return <div><Icono size={28}/><span><small>{titulo}</small><strong>{valor}</strong></span></div>
}
function Detalle({lista,tarea:t,registrar,indicadores,parametros,configurar}:{parametros?:Parametros;configurar:(p:Parametros)=>Promise<void>;lista:Registro[];tarea:Encargo;registrar?:()=>void;indicadores:Indicador[]}){
  const r=resumen(lista,[t]);
  return <>
    <div className="fila"><h3>{t.resultado} · {r.registros.length?r.cantidad+(t.meta?' de '+t.meta:''):'Sin registro'}</h3><span className="etiqueta">{t.persona}</span></div>
    <div className="metricas">
      <Dato icono={Target} titulo="Avance de la meta" valor={!t.meta?'Sin meta':r.registros.length?Math.round(100*r.cantidad/t.meta)+' %':'Sin registro'}/>
      <Dato icono={Wallet} titulo={'Estimado por '+t.unidad} valor={!t.tarifa?'Sin tarifa':r.cantidad?soles(r.estimado/r.cantidad):'Sin resultado'}/>
      <Dato icono={Clock} titulo={'Tiempo por '+t.unidad} valor={r.cantidad?numero(r.horas/r.cantidad)+' h':'Sin resultado'}/>
    </div>
    <div className="doble"><article className="panel">
      {!DEMO_MODE&&<Ajustes key={t.id+(parametros?.version??0)} tarea={t} parametros={parametros} guardar={configurar}/>}
      {t.tarifa!=null&&<><h3>Costo estimado · {soles(r.estimado)}</h3>
      <p>{PRESENTACION&&t.codigo===DERIVADO?numero(r.horas)+' h del equipo, cada una con el costo de quien la trabajó. Los gastos se ven en cada proyecto.':numero(r.horas)+' h × '+soles(t.tarifa)+' por hora + '+soles(r.gastos)+' de gastos'}</p></>}
      <p>Productividad · {r.horas?numero(r.cantidad/r.horas)+' resultados por hora':'Sin horas'}</p>
      <h3>Actividades</h3>
      {t.actividades.map(x=><p key={x}>{x} · {r.registros.filter(f=>f.actividades.includes(x)).length} sem.</p>)}
      {registrar&&<button className="accion" onClick={registrar}>Registrar mi semana</button>}
    </article><article className="panel"><h3>Indicadores de calidad</h3><small>Datos de los formatos del proceso en toda la organización.</small>
      {indicadores.filter(i=>i.proceso===t.codigo).map(i=><div key={i.cod} className="renglon"><span>{i.nombre}</span><b>{formato(i)}</b></div>)}
    </article></div>
  </>
}

function Ajustes({tarea,parametros,guardar}:{tarea:Encargo;parametros?:Parametros;guardar:(p:Parametros)=>Promise<void>}){
  const [error,fallo]=useState('');
  const [ocupado,bloquear]=useState(false);
  return <details open={!parametros}>
    <summary>{parametros?'Editar meta y tarifa del mes':'Definir meta y tarifa del mes'}</summary>
    <form className="formulario" onSubmit={async e=>{
      e.preventDefault();
      const f=new FormData(e.currentTarget);
      bloquear(true);
      try{await guardar({id:tarea.id,meta:Number(f.get('meta')),tarifa:Number(f.get('tarifa')),version:parametros?.version})}
      catch(err){fallo((err as Error).message)}finally{bloquear(false)}
    }}>
      <small>Se aplica a todas las semanas del mes seleccionado. La tarifa solo es visible para Gerencia.</small>
      <label>Meta · {tarea.resultado}<input required min="1" max="2147483647" type="number" name="meta" defaultValue={parametros?.meta}/></label>
      <label>Costo por hora (S/)<input required min="0.01" step="0.01" type="number" name="tarifa" defaultValue={parametros?.tarifa??''}/></label>
      {error&&<p role="alert">{error}</p>}
      <button className="accion" disabled={ocupado}>Guardar meta y tarifa</button>
    </form>
  </details>
}

function Avance({datos,ritmo}:{ritmo:ReturnType<typeof ritmoEsperado>;datos:ReturnType<typeof avanceArea>}){
  const {promedio,sinDatos,personas,cumplidas,total}=datos;
  if(!total)return <small>Sin metas definidas</small>;
  if(promedio===null)return <small>Sin registro este mes · {total} {total===1?'proceso':'procesos'} por registrar</small>;
  return <div className="avance-area">
    <div><b>{Math.round(promedio)} %</b> de avance promedio</div>
    <progress aria-label="Avance promedio" value={promedio} max={100}/>
    <small>{cumplidas} de {total} metas cumplidas{sinDatos?' · '+sinDatos+' sin registro este mes':''}</small>
    {ritmo&&<small className={promedio+0.5<ritmo.pct?'por-validar':''}>{promedio+0.5<ritmo.pct?'Por debajo de lo esperado':'En ritmo'} · {Math.round(ritmo.pct)} % esperado con {ritmo.cerradas} de {ritmo.total} semanas terminadas</small>}
    {personas.map(({persona,pendientes,sinSemana})=><div className="avance-persona" key={persona}>
      <b>{persona}</b>
      {pendientes.length?<span>Por completar · {pendientes.map(({t,faltan})=>faltan+' '+(faltan===1?t.unidad:t.resultado.split(' ')[0].toLowerCase())).join(', ')}</span>
        :<span className="positivo">Metas cumplidas</span>}
      {!!sinSemana.length&&<span className="sin-semana">Sin registrar esta semana · {sinSemana.map(({t})=>NOMBRES[t.codigo]).join(', ')}</span>}
    </div>)}
  </div>;
}
