import { areaDe, estado as estadoDemo, registrarGastos, type Gasto as GastoDemo, movimientosPara, vinculado as vinculadoDemo } from './gastosDemo';
import { estado, preparar, vinculado, type Gasto as GastoReal } from './gastos';
import { cargarMes, guardarMes, vigentes, DERIVADO } from './semanas';
import { Link, useNavigate } from 'react-router-dom';
import { DEMO_MODE, PRESENTACION } from '../../../lib/demo-mode';
import { consultar, identificar, type Accion, type PanelRemoto, type Parametros } from './remoto';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { ArrowRight, ArrowLeft, CircleCheck, Clock, PencilLine, PiggyBank, Receipt, Target, Timer, TriangleAlert, Wallet } from 'lucide-react';
import { KpiCard } from '../../../components/ui/KpiCard';
import { Anillo, BarraDe, Cara, Monto, Vacio } from '../../../components/ui/visual';
import { Chip, plural } from '../../equipo/componentes/comun';
import { COLOR } from '../components/presentacion';
import { todayIso } from '../../../lib/autofill';
import { MonthSelect } from '../../../components/ui/MonthSelect';
import { getAreas } from '../../catalogs/services/catalog-service';
import type { Area } from '../../catalogs/types';
import { getMovements } from '../../movements/services/movement-service';
import { getBudgets } from '../../budgets-allocation/services/budget-service';
import type { Datos as Formatos, Indicador } from '../domain/indicadores';
import { IndicadoresClave } from '../components/IndicadoresClave';
import type { Registro as Fila } from '../domain/tablas';
import { NOMBRES } from '../domain/mapa';
import { formato } from '../components/presentacion';
import { periodo } from '../domain/objetivos';
import { Agenda } from './Agenda';
import { Semana, type AlgunGasto } from './Semana';
import { Actividades } from './Actividades';
import { RegistroDia } from './RegistroDia';
import { PorDia } from './PorDia';
import { HistorialAreas } from './HistorialAreas';
import { Flujo } from '../components/Flujo';
import { NavProcesos } from '../components/NavProcesos';
import { PROCESOS_EN_PAUSA, procesosActivos, procesosUnicos, avanceArea, estructura, grupoDe, asignaciones, esPersona, fecha, finanzas, guardarSemana, numero, resumen, ritmoEsperado, soles, tarifas, type Registro, type Encargo } from './modelo';
import './areas.css';

/** Cuatro áreas, un registro por proceso y gastos enlazados con Finanzas. Los otros modos locales conservan la versión de práctica. */
const integrado=PRESENTACION||!DEMO_MODE;
const dibujos=import.meta.glob<string>('./area*.svg',{eager:true,query:'?url',import:'default'});
const lugar=(area:Area)=>[0,1,4,3,0,5,4,0,5,4,3,0,2,2,5,4,2,0,4,5,1][area.id-1]??0;
const ilustracion=(area:Area)=>dibujos['./area'+lugar(area)+'.svg'];
const fondo=(area:Area)=>({'--fondo':['#fff2cd','#e1efff','#d9f6ee','#efeaff','#ffe9e0','#e0f3fb'][lugar(area)]}) as CSSProperties;
type Datos={areas:Area[];movimientos:Awaited<ReturnType<typeof getMovements>>;metas:Awaited<ReturnType<typeof getBudgets>>};
type Props={usuario:number;pendientes:number;persona:string;gerente:boolean;mes:string;meses:string[];cambiarMes:(m:string)=>void;ir:(v:string)=>void;navegarA:(v:string)=>void;inicial:string;formatos:Formatos;indicadores:Indicador[];seguimiento:Fila[];recargar:()=>void};
/** La demo registra por día; producción sigue por semana hasta que la base tenga la tabla de días. */
const REGISTRO=PRESENTACION?'Mi día':'Mi semana';
type Vista='Áreas'|'Indicadores'|'Historial'|'Flujo'|'Comparar'|'Mi semana'|'Mi día'|'Actividades'|'Reuniones';
const esVista=(v:string):v is Vista=>['Áreas','Indicadores','Historial',...(PRESENTACION?['Flujo']:[]),'Comparar',REGISTRO,'Actividades','Reuniones'].includes(v);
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
function Panel({usuario,datos,pendientes:numeroAvisos,remoto,persistir,esperando,gerente,persona,mes,meses,cambiarMes,ir,navegarA,inicial,formatos,indicadores,seguimiento,recargar,refrescar}:Props&{remoto?:PanelRemoto;esperando:boolean;persistir:(accion:Accion,datos:object)=>Promise<void>;persona:keyof typeof tarifas;datos:Datos;refrescar:()=>void}){
  const [vista,mostrar]=useState<Vista>(inicial&&esVista(inicial)&&(gerente||!['Áreas','Historial','Comparar'].includes(inicial))?inicial:gerente?'Áreas':REGISTRO);
  const [porMes,alternar]=useState(!PRESENTACION);
  const [area,filtrar]=useState('');
  const [codigo,porProceso]=useState('');
  const [semana,porSemana]=useState('');
  const [id,seleccionar]=useState('');
  const [,actualizar]=useState(0);
  const [orden,ordenar]=useState<'estimado'|'contable'>(DEMO_MODE?'estimado':'contable');
  const hoy=todayIso();
  const irA=useNavigate();
  if(esperando)return <p>Cargando registros del mes…</p>;
  // Una línea en pausa con semanas ya registradas sigue visible: no se pierden horas del historial.
  const definir=(parametros:Parametros[]=[],semanas:Registro[]=[])=>PRESENTACION?procesosActivos:DEMO_MODE?asignaciones:procesosUnicos.filter(a=>!PROCESOS_EN_PAUSA.has(a.codigo)||semanas.some(r=>r.id===a.id)).map(a=>{
    const config=parametros.find(p=>p.id===a.id);
    return {...a,meta:config?.meta??0,tarifa:config?.tarifa??null};
  });
  const definiciones=definir(remoto?.parametros,remoto?.semanas);
  const agrupar=(c:string)=>integrado?grupoDe(c):c;
  const areas=integrado?estructura.map(g=>({...datos.areas.find(a=>a.code===g.code)!,code:g.code,name:g.name})):datos.areas;
  const propias=definiciones.filter(a=>a.persona===persona);
  const visibles=gerente?definiciones:propias;
  const misAreas=areas.filter(a=>propias.some(t=>agrupar(t.area)===a.code));
  const catalogo=vista==='Reuniones'?areas:vista===REGISTRO||!gerente?misAreas:areas;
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
    mostrar(v);filtrar(c);seleccionar(clave);porProceso('');porSemana('');window.scrollTo(0,0);
  }
  async function guardar(r:Registro,gastos:AlgunGasto[]){
    if(!DEMO_MODE){
      guardarSemana(lista,r,persona,hoy);
      await persistir('semana',{...r,gastos:await preparar(gastos as GastoReal[])});
      if(gastos.length)refrescar();
      return;
    }
    const mesDe=r.semana.slice(0,7);
    const guardados=guardarSemana(vigentes(mesDe,r),{...r,version:(r.version??0)+1},persona,hoy);
    if(PRESENTACION&&gastos.length){
      const tarea=propias.find(t=>t.id===r.id);
      if(!tarea)throw Error('Proceso no asignado.');
      registrarGastos(usuario,tarea,r.semana,gastos as GastoDemo[],hoy);
      refrescar();
    }
    guardarMes(mesDe,guardados);actualizar(v=>v+1);
  }
  const reales=remoto?.gastos??[];
  const borradores=(PRESENTACION?datos.movimientos.filter(m=>m.procesoDemo&&m.mes===mes&&m.status==='BORRADOR').map(m=>({area:areaDe(m),monto:m.amount,observado:!!m.procesoDemo?.observacion}))
    :reales.filter(m=>m.vinculo&&m.status==='BORRADOR').map(m=>({area:grupoDe(m.area),monto:m.amount,observado:!!m.vinculo?.observacion}))).filter(m=>!seleccion||m.area===seleccion.code);
  const gastosDe=(r:Registro)=>PRESENTACION?datos.movimientos.filter(m=>vinculadoDemo(m,r.id,r.semana)).map(m=>({id:m.id,detail:m.detail,amount:m.amount,estado:estadoDemo(m)}))
    :reales.filter(m=>vinculado(m,r.id,r.semana)).map(m=>({id:m.id,detail:m.detail,amount:m.amount,estado:estado(m)}));
  const grupos=elegidas.map(a=>{
    const vinculadas=tareas.filter(t=>agrupar(t.area)===a.code);
    const resumenArea=resumen(lista,vinculadas);
    const completo=resumenArea.registros.every(r=>vinculadas.find(t=>t.id===r.id)?.tarifa!=null);
    return {a,vinculadas,completo,pendiente:borradores.filter(m=>m.area===a.code).reduce((s,m)=>s+m.monto,0),...resumenArea,contable:contable([a]).costo};
  });
  const porDecidir=borradores.filter(m=>!m.observado).length;
  const sinMeta=DEMO_MODE?[]:tareas.filter(t=>!t.meta);
  const semanaActual=periodo(hoy,'Semana').inicio.startsWith(mes);
  const esCosto=vista==='Áreas'||vista==='Comparar';
  const control=avanceArea(tareas,lista,semanaActual?periodo(hoy,'Semana').inicio:'');
  const faltanSemana=tareas.filter(t=>!(PRESENTACION&&t.codigo===DERIVADO)&&!lista.some(r=>r.id===t.id&&r.semana===periodo(hoy,'Semana').inicio)).length;
  return <section className="bb-areas eq" aria-label="Gestión por áreas">
    <NavProcesos actual={vista} gerente={gerente} avisos={numeroAvisos} ir={v=>v==='Reuniones'&&PRESENTACION?irA('/reuniones'):!esVista(v)?navegarA(v):navegar(v,v==='Actividades'?area:'')}/>
    {vista==='Historial'?<HistorialAreas meses={meses} hoy={hoy} movimientos={datos.movimientos} presupuestos={datos.metas}
      grupos={areas.map(a=>({area:a,ids:datos.areas.filter(x=>agrupar(x.code)===a.code).map(x=>x.id),esSuya:t=>agrupar(t.area)===a.code,estilo:fondo(a),dibujo:ilustracion(a)}))}
      cargar={async m=>{if(DEMO_MODE)return{mes:m,tareas:definir(),registros:cargarMes(m)};const r=m===mes&&remoto?remoto:await consultar(m,persona,gerente);return{mes:m,tareas:definir(r.parametros,r.semanas),registros:r.semanas}}}
      abrirMes={(c,m)=>{cambiarMes(m);navegar('Áreas',c)}}/>:vista==='Flujo'?<Flujo {...{gerente,persona,hoy,recargar}} datos={formatos}/>:<div className="fila">
      {esCosto?(seleccion||vista==='Comparar'?<button className="enlace" onClick={()=>navegar('Áreas',detalle?area:'')}><ArrowLeft size={18} aria-hidden/>{detalle&&seleccion?seleccion.name:'Todas las áreas'}</button>:<h2>¿Cómo va cada área?</h2>):vista==='Mi semana'?<h2>¿Qué hizo esta semana?</h2>:vista==='Mi día'?<h2>¿Qué hizo?</h2>:vista==='Actividades'&&!porMes?<h2>{gerente?'¿Quién registró?':'Mis actividades'}</h2>:vista==='Indicadores'?<h2>¿Cómo vamos?</h2>:
      <select aria-label="Filtrar por área" className="ar-mes" value={seleccion?.code??''} onChange={e=>navegar(vista,e.target.value)}>
        <option value="">{gerente?'Todas las áreas':'Mis áreas'}</option>
        {catalogo.map(a=><option key={a.code} value={a.code}>{a.name}</option>)}
      </select>}
      {vista==='Actividades'&&PRESENTACION&&<div className="bt-tabs" role="group" aria-label="Ver actividades"><button type="button" aria-pressed={!porMes} onClick={()=>alternar(false)}>Por día</button><button type="button" aria-pressed={porMes} onClick={()=>alternar(true)}>Por mes</button></div>}
      {vista!=='Reuniones'&&vista!=='Mi día'&&<MonthSelect id="areas-mes" label="Mes de seguimiento" value={mes} months={meses} onChange={m=>{cambiarMes(m);porSemana('')}} className="ar-mes [&>label]:sr-only"/>}
    </div>}
    {vista==='Indicadores'&&<IndicadoresClave datos={formatos} mes={mes} hoy={hoy} gerente={gerente} persona={persona} registrar={()=>ir('registro')}/>}
    {esCosto&&gerente&&(detalle?<Detalle {...{lista,indicadores}} nombreArea={seleccion?.name} parametros={remoto?.parametros.find(p=>p.id===detalle.id)} configurar={p=>persistir('parametros',p)} tarea={detalle}
      registrar={detalle.persona===persona?()=>navegar(REGISTRO,area,id):undefined} actividades={()=>{alternar(true);navegar('Actividades',area);porProceso(detalle.codigo)}}/>:<>
      {seleccion&&<header className="ar-cabeza" style={fondo(seleccion)}><img src={ilustracion(seleccion)} alt=""/><div><h2>{seleccion.name}</h2><span>{plural(tareas.length,'proceso','procesos')}</span></div></header>}
      {vista==='Comparar'?<section className="eq-panel"><div className="eq-cab"><h2>¿Qué área cuesta más?</h2>
          <div className="bt-tabs" role="group" aria-label="Costo a comparar">{(['contable','estimado'] as const).map(o=><button type="button" key={o} aria-pressed={orden===o} onClick={()=>ordenar(o)}>{o==='contable'?'Pagado':'Estimado'}</button>)}</div></div>
          <ul className="ar-lista">{[...grupos].sort((a,b)=>b[orden]-a[orden]).map(g=><li key={g.a.code}><button type="button" onClick={()=>navegar('Áreas',g.a.code)}>
            <span className="fila"><b>{g.a.name}</b><b>{orden==='estimado'&&!g.completo?'Falta tarifa':g[orden]?<Monto valor={g[orden]}/>:'Sin registros'}</b></span>
            <BarraDe valor={orden==='estimado'&&!g.completo?0:g[orden]} max={Math.max(1,...grupos.map(x=>x[orden]))}/></button></li>)}</ul>
          <small>{orden==='contable'?'Costos ya validados en Finanzas.':'Horas por su tarifa, más gastos informados.'}</small></section>
      :<>
      <div className="metricas ar-kpis">
        <KpiCard icono={Wallet} tono="dorado" label="Costo del mes" value={libro.filas.length?soles(libro.costo):'Sin registros'}/>
        <KpiCard icono={PiggyBank} tono="rojo" label="Presupuesto usado" value={libro.uso===null?'Sin definir':Math.round(libro.uso)+' %'}/>
        <KpiCard icono={Clock} tono="azul" label="Horas trabajadas" value={numero(total.horas)+' h'}/>
        <KpiCard icono={Target} tono="verde" label="Metas cumplidas" value={control.total?control.cumplidas+' de '+control.total:'Sin metas'}/>
      </div>
      {(integrado||semanaActual)&&<div className="acciones">
        {porDecidir>0&&<Link className="linea" to={'/movements?procesos='+mes}><Receipt size={20} aria-hidden/>{plural(porDecidir,'gasto por validar','gastos por validar')}</Link>}
        {sinMeta.length>0&&<button className="linea" onClick={()=>navegar('Áreas',agrupar(sinMeta[0].area),sinMeta[0].id)}><Target size={20} aria-hidden/>{plural(sinMeta.length,'proceso sin meta','procesos sin meta')}: definir</button>}
        {semanaActual&&<button className="linea" onClick={()=>{alternar(true);navegar('Actividades',area);porSemana(periodo(hoy,'Semana').inicio)}}>{faltanSemana?<><PencilLine size={20} aria-hidden/>{plural(faltanSemana,'proceso sin registrar','procesos sin registrar')} esta semana</>:<><CircleCheck size={20} aria-hidden/>Semana completa</>}</button>}
        {seleccion&&!semanaActual&&<button className="linea" onClick={()=>{alternar(true);navegar('Actividades',area)}}>Ver actividades</button>}
      </div>}
      {seleccion?<><div className="pr-fichas">{tareas.map(t=>{
          const r=resumen(lista,[t]);
          return <button type="button" className="pr-ficha ar-ficha" key={t.id} onClick={()=>navegar('Áreas',area,t.id)}>
            <span className="fila"><b>{NOMBRES[t.codigo]}</b><ArrowRight size={20} aria-hidden/></span>
            <span className="pr-logro"><Anillo valor={t.meta&&r.registros.length?100*r.cantidad/t.meta:null} nombre="Avance de la meta"/><span><span className="cifra">{r.registros.length?numero(r.cantidad):'–'}{t.meta?<small> de {t.meta}</small>:null}</span><small>{t.resultado}</small></span></span>
            <span className="fila"><span className="acciones"><Cara nombre={t.persona}/>{t.persona}</span><b>{!t.tarifa?'Definir meta y tarifa':soles(r.estimado)}</b></span>
          </button>
        })}</div>
        <details className="eq-panel"><summary>{plural(libro.filas.length,'gasto validado','gastos validados')} este mes</summary>
          <ul className="ar-gastos">{libro.filas.map(m=><li key={m.id}><span>{m.detail}<small>{fecha(m.movement_date)}</small></span><b>{soles(m.amount)}</b></li>)}</ul>
          <div className="acciones"><Link className="linea" to="/movements">Abrir ingresos y egresos</Link><Link className="linea" to="/budgets">Abrir presupuesto</Link></div></details></>
      :<div className="ar-areas">{grupos.map(({a,vinculadas,pendiente,registros,contable})=>{
          const av=avanceArea(vinculadas,registros,semanaActual?periodo(hoy,'Semana').inicio:''); const ritmo=ritmoEsperado(mes,hoy); const lento=ritmo&&av.promedio!==null&&av.promedio+0.5<ritmo.pct;
          return <button type="button" className="ar-area" key={a.code} onClick={()=>navegar('Áreas',a.code)} style={fondo(a)}>
            <span className="tapa"><h3>{a.name}</h3><img src={ilustracion(a)} alt=""/></span>
            <span className="cuerpo"><span><small>Costo del mes</small><span className="costo">{contable?<Monto valor={contable}/>:'Sin costo'}</span></span>
              <Anillo tam={78} valor={av.promedio} nombre="Avance de sus metas"><span className="ar-metas">{av.promedio===null?'–':Math.round(av.promedio)+'%'}<small>metas</small></span></Anillo>
              <BarraDe valor={contable} max={Math.max(1,...grupos.map(g=>g.contable))}/>
              <span className="gente">{av.personas.map(p=><span key={p.persona}><Cara nombre={p.persona}/>{p.persona}{p.sinSemana.length?<Chip tono="alerta" icono={Clock}>{p.sinSemana.length===1?'Falta 1':'Faltan '+p.sinSemana.length}</Chip>:semanaActual?<Chip tono="ok">Al día</Chip>:null}</span>)}</span></span>
            <span className="pie">{pendiente?<Chip tono="alerta" icono={Receipt}>{soles(pendiente)} por validar</Chip>:lento?<Chip tono="alerta" icono={TriangleAlert}>Va lento</Chip>:av.total?<span>{av.cumplidas} de {av.total} metas</span>:<span>Sin metas</span>}<ArrowRight size={20} aria-hidden/></span>
          </button>})}</div>}
      {!seleccion&&<details><summary>Cómo se calcula</summary><p className="eq-suave eq-intro">El costo suma los gastos validados en Finanzas. El anillo es el avance promedio de las metas del área: cada una cuenta hasta 100 % y las que no tienen registro no se incluyen. «Va lento» aparece cuando el avance es menor que la parte del mes ya transcurrida.</p></details>}
      </>}
    </>)}
    {vista==='Mi semana'&&<Semana reales={reales} usuario={usuario} refrescar={refrescar} movimientos={datos.movimientos} key={area+mes+id} {...{lista,mes,hoy,guardar}} titulo={integrado?titulo:origen} unificado={integrado} inicial={id} tareas={tareas.filter(t=>t.persona===persona&&!(PRESENTACION&&t.codigo===DERIVADO))} derivado={PRESENTACION&&tareas.some(t=>t.persona===persona&&t.codigo===DERIVADO)} ver={()=>navegar('Actividades',area)}/>}
    {vista==='Reuniones'&&<Agenda agenda={remoto?.reuniones??[]} persistir={r=>persistir('agenda',r)} areas={areas} area={area} gerente={gerente} actor={persona} revision={()=>ir('revision')}/>}
    {vista==='Mi día'&&<RegistroDia key={id} {...{persona,usuario,hoy,refrescar,guardar}} movimientos={datos.movimientos} inicial={id} ver={()=>{alternar(false);navegar('Actividades')}}/>}
    {vista==='Actividades'&&!porMes&&<PorDia {...{gerente,persona,mes,hoy,cambiarMes}} registrar={()=>navegar(REGISTRO)}/>}
    {vista==='Actividades'&&porMes&&<Actividades key={area+mes} {...{gerente,persona,mes,hoy,tareas,lista,titulo,codigo,semana,seguimiento}} gastosDe={gastosDe} elegirCodigo={porProceso} elegirSemana={porSemana}
      registrar={t=>navegar(REGISTRO,t?agrupar(t.area):misAreas.some(a=>a.code===area)?area:'',t?.id)} abrirEquipo={()=>ir('equipo')}/>}
    {!DEMO_MODE&&<button className="enlace" onClick={refrescar}>Actualizar datos</button>}
  </section>
}
function Detalle({lista,tarea:t,nombreArea,registrar,actividades,indicadores,parametros,configurar}:{nombreArea?:string;parametros?:Parametros;configurar:(p:Parametros)=>Promise<void>;lista:Registro[];tarea:Encargo;registrar?:()=>void;actividades:()=>void;indicadores:Indicador[]}){
  const r=resumen(lista,[t]); const calidad=indicadores.filter(i=>i.proceso===t.codigo);
  const hechas=t.actividades.map(x=>({x,n:r.registros.filter(f=>f.actividades.includes(x)).length})).sort((a,b)=>b.n-a.n);
  return <>
    <section className="pr-resumen"><Anillo tam={112} valor={t.meta&&r.registros.length?100*r.cantidad/t.meta:null} nombre="Avance de la meta"/>
      <div><h2>{NOMBRES[t.codigo]}</h2><p>{r.registros.length?<><b>{numero(r.cantidad)}</b>{t.meta?' de '+t.meta:''} {t.resultado.toLowerCase()}</>:'Sin registro este mes'}</p><span className="acciones"><Cara nombre={t.persona}/>{t.persona}{nombreArea?', '+nombreArea:''}</span></div>
      <span className="acciones">{registrar&&<button className="accion" onClick={registrar}>{PRESENTACION?'Registrar mi día':'Registrar mi semana'}</button>}<button className="linea" onClick={actividades}>Ver actividades</button></span></section>
    <div className="ar-kpis tres">
      <KpiCard icono={Wallet} tono="dorado" label="Costo estimado" value={!t.tarifa?'Sin tarifa':soles(r.estimado)}/>
      <KpiCard icono={Target} tono="verde" label={'Costo por '+t.unidad} value={!t.tarifa?'Sin tarifa':r.cantidad?soles(r.estimado/r.cantidad):'Sin resultado'}/>
      <KpiCard icono={Timer} tono="azul" label={'Tiempo por '+t.unidad} value={r.cantidad?numero(r.horas/r.cantidad)+' h':'Sin resultado'}/>
    </div>
    <div className="eq-dos-col"><section className="eq-panel"><h3>En qué se trabajó</h3>
      {r.registros.length?<ul className="ar-lista">{hechas.map(({x,n})=><li key={x}><span className="fila"><span>{x}</span><b>{plural(n,'semana','semanas')}</b></span><BarraDe valor={n} max={Math.max(1,r.registros.length)}/></li>)}</ul>:<Vacio de="semana" titulo="Aún no hay registros"/>}
      {!DEMO_MODE&&<Ajustes key={t.id+(parametros?.version??0)} tarea={t} parametros={parametros} guardar={configurar}/>}
      {t.tarifa!=null&&<details><summary>Cómo se calcula el costo</summary><p>{PRESENTACION&&t.codigo===DERIVADO?numero(r.horas)+' h del equipo, cada una con el costo de quien la trabajó. Los gastos se ven en cada proyecto.':numero(r.horas)+' h por '+soles(t.tarifa)+' cada hora, más '+soles(r.gastos)+' de gastos.'}</p></details>}
    </section>{calidad.length>0&&<section className="eq-panel"><h3>Calidad del proceso</h3>
      <ul className="eq-filas">{calidad.map(i=><li key={i.cod}><div>{i.nombre}<small>{COLOR[i.semaforo].etiqueta}</small></div><b className={COLOR[i.semaforo].texto}>{i.valor===null?'Sin dato':formato(i)}</b></li>)}</ul>
    </section>}</div>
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
