import { persistir } from '../services/plan-remoto';
import { CATALOGO } from '../domain/catalogo';
import type { Indicador } from '../domain/indicadores';
import { consolidar, semanasDe, vinculadas, sumable } from '../domain/acumulado';
import { notificarAvance, useSeguimiento } from '../services/seguimiento-demo';
import { SeguimientoMeta } from './SeguimientoMeta';
import { fraccion, porcentaje, resumenAvance } from '../domain/avance';
import { useState, type FormEvent } from 'react';
import { ChevronLeft, ChevronRight, CircleDot, Minus, Plus } from 'lucide-react';
import { Modal } from '../../../components/ui/kit';
import { Anillo, Cara } from '../../../components/ui/visual';
import { monthLabel } from '../../../lib/format';
import { Chip, dia, plural } from '../../equipo/componentes/comun';
import { rangoCorto as corto } from './fechas';
import './procesos.css';
import { todayIso } from '../../../lib/autofill';
import { NOMBRES, ORIGINALES } from '../domain/mapa';
import { estado, periodo, registrarAvance, siguienteCodigo, validarObjetivo, type Frecuencia, type Objetivo, type Proceso } from '../domain/objetivos';
import { objetivos, procesos, personas, nombre } from '../services/plan-demo';

type Perfil = { usuario:number; gerente:boolean };
const boton = 'rounded-lg border border-line px-3 py-2 text-sm font-medium hover:border-gold';
const principal = boton + ' bg-ink text-paper';
const campo = 'bb-input mt-1 w-full';
const fecha = (v:string) => v.split('-').reverse().join('/');
const rango = (p:{inicio:string;fin:string}) => fecha(p.inicio)+' – '+fecha(p.fin);

const visibles = ({usuario,gerente}:Perfil) => consolidar(objetivos).filter(o=>gerente || o.responsable===usuario);

export function ResumenMetas(props:Perfil & {abrir:()=>void}) {
  const hoy = todayIso();
  const pendientes = useSeguimiento().filter(m=>m.destinatario===props.usuario && !m.atendido);
  const actuales = visibles(props).filter(o=>o.inicio<=hoy && o.fin>=hoy);
  const faltan = actuales.filter(o=>!o.avances.length).length;
  return <>
    {pendientes.length>0 && <button className="mb-3 w-full rounded-xl bg-alerta-bg p-3 text-left text-sm" onClick={props.abrir}>
      <strong>{pendientes.length} avisos de objetivos · Ver mensajes →</strong>
      <span className="block">{pendientes[0].autor} · {pendientes[0].texto}</span>
    </button>}
    <button onClick={props.abrir} className="mb-4 flex w-full flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-paper px-4 py-3 text-left text-sm hover:border-gold">
    <span><strong>{props.gerente?'Objetivos del equipo':'Mis objetivos'}</strong> · Semana y mes actuales · {faltan} sin registrar</span>
    <span className="font-medium">{props.gerente?'Ver metas y configurar procesos':'Actualizar avance'} →</span>
  </button></>;
}

export function Metas({usuario,gerente,indicadores,alCambiar}:Perfil & { indicadores:Indicador[]; alCambiar:(plan:Objetivo[])=>void }) {
  const opciones = personas.map(p => <option key={p.id} value={p.id}>{p.nombre}</option>);
  const hoy = todayIso();
  const [frecuencia,frecuenciaEn] = useState<Frecuencia>('Semana');
  const [base,fechaEn] = useState(hoy);
  const actual = periodo(base,frecuencia);
  const [persona,filtrarPersona] = useState(0);
  const [codigo,filtrarProceso] = useState('');
  const [filtro,filtrar] = useState('');
  const [directorio,mostrar] = useState(false);
  const [proceso,configurar] = useState<Proceso|null>(null);
  const [meta,definir] = useState<Objetivo|null>(null);
  const catalogo = CATALOGO.filter(i=>i.proceso===meta?.proceso);
  const seleccionado = catalogo.find(i=>i.cod===meta?.codigoIndicador);
  const general = seleccionado?.cod==='E.01.I01';
  const fijo = !!seleccionado && !general;
  const referencia = indicadores.find(i=>i.cod===seleccionado?.cod);
  function escoger(codigo:string) {
    if (!meta) return;
    const ficha = catalogo.find(i=>i.cod===codigo);
    const ref = indicadores.find(i=>i.cod===codigo);
    const directo = ficha && codigo!=='E.01.I01';
    const titular = personas.find(p=>p.nombre.split(' ')[0]===ficha?.responsable.split(' (')[0]);
    definir({...meta, codigoIndicador:codigo, indicador:directo?ficha.nombre:'',
      unidad:directo?ficha.unidad:'unidades', menor:directo ? (ref?.sentido ?? ficha.sentido)==='menor' : false,
      responsable:titular?.id || procesos.find(p=>p.codigo===meta.proceso)?.responsable || usuario,
      meta:directo ? ref?.meta?.verde ?? 1 : 1, noSumar:false });
    fallo('');
  }
  const [avance,actualizar] = useState<Objetivo|null>(null);
  const [valor,valorEn] = useState('');
  const [error,fallo] = useState('');
  const [mensaje,avisar] = useState('');
  const [tipo,tipoEn] = useState('E');
  const mensajes = useSeguimiento();
  const acceso = visibles({usuario,gerente});
  const pendientes = acceso.filter(o=>mensajes.some(m=>!m.atendido && m.objetivo===o.id && m.destinatario===usuario));
  function irA(o:Objetivo) {
    frecuenciaEn(o.frecuencia); fechaEn(o.inicio); filtrarPersona(o.responsable); filtrarProceso(o.proceso);
    filtrar(''); avisar(''); mostrar(false);
    requestAnimationFrame(()=>{ const el=document.getElementById('objetivo-'+o.id); const plegado=el?.closest('details'); if (plegado) plegado.open=true; el?.scrollIntoView({block:'center'}); });
  }
  const disponibles = procesos.filter(p=>gerente || acceso.some(o=>o.proceso===p.codigo));
  const activos = disponibles.filter(p=>!p.archivado);
  const sinMetas = activos.filter(p=>!listaProceso(p.codigo));
  const lista = acceso.filter(o=>o.frecuencia===frecuencia && o.inicio===actual.inicio &&
    (!persona || o.responsable===persona) && (!codigo || codigo===o.proceso));
  function grupo(o:Objetivo) {
    const e = estado(o,hoy);
    if (e==='Programado') return 'Por iniciar';
    if (!o.avances.length) return 'Sin registrar';
    return e==='En meta'?'Cumplido':e==='Fuera de meta'?'No cumplido':'En camino';
  }
  const esperando = 'Por responder';
  const coincide = (o:Objetivo, g:string) => g===esperando
    ? mensajes.some(m=>m.objetivo===o.id && !m.atendido && m.tipo!=='Añadir comentario')
    : !g || grupo(o)===g;
  const filas = lista.filter(o=>coincide(o,filtro));
  const cerrar = () => { configurar(null); definir(null); actualizar(null); fallo(''); };
  function nuevo(p:Proceso) {
    definir({id:0, codigoIndicador:CATALOGO.some(i=>i.proceso===p.codigo)?'':'otro', nombre:'', indicador:'', proceso:p.codigo, frecuencia, ...actual,
      responsable:persona || p.responsable || usuario, unidad:'unidades', meta:1, menor:false,avances:[]});
  }
  const [guardando,guardarEstado] = useState(false);
  async function guardar(e:FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (guardando) return;
    guardarEstado(true);
    try { await guardarCambios(e); }
    catch (err) { fallo((err as Error).message); }
    finally { guardarEstado(false); }
  }
  async function guardarCambios(e:FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const dato = (k:string)=>String(form.get(k)??'').trim();
    if (avance) {
      try {
        const actualizado = registrarAvance(avance,{fecha:hoy,autor:nombre(usuario),valor:Number(dato('valor')),nota:dato('nota')},usuario,gerente);
        await persistir('avance',{id:avance.id,version:avance.avances.length,valor:actualizado.avances[0].valor,nota:dato('nota')});
        objetivos[objetivos.findIndex(o=>o.id===avance.id)] = actualizado;
        notificarAvance(actualizado,objetivos,usuario);
        avisar(avance.indicador+' · '+dato('valor')+' '+avance.unidad+' · '+estado(actualizado,hoy)+'. Avance guardado.');
        filtrar('');
      } catch(err) { return fallo((err as Error).message); }
    } else if (gerente && proceso) {
      const p = {...proceso, codigo:proceso.codigo || siguienteCodigo(tipo,procesos), nombre:dato('nombre'), descripcion:dato('descripcion'), responsable:Number(dato('responsable'))};
      if (!p.nombre || procesos.some(x=>x.codigo!==p.codigo && x.nombre.toLowerCase()===p.nombre.toLowerCase())) return fallo('Indique un nombre único para el proceso.');
      await persistir('proceso',{...p,crear:!proceso.codigo});
      if (proceso.codigo) procesos[procesos.findIndex(x=>x.codigo===p.codigo)] = p;
      else procesos.unshift(p);
      NOMBRES[p.codigo]=p.nombre;
      avisar(p.codigo+' · '+p.nombre+' guardado. Use «Crear objetivo» para asignar la primera meta.');
    } else if (gerente && meta) {
      const o = {...meta, noSumar:form.has('noSumar'), nombre:dato('nombre'), indicador:dato('indicador'), unidad:dato('unidad'), meta:Number(dato('meta')), menor:dato('sentido')==='max', responsable:Number(dato('responsable'))};
      if (general && o.indicador.toLowerCase()===seleccionado?.nombre.toLowerCase()) return fallo('Especifique un resultado concreto para evitar contar el indicador general dentro de sí mismo.');
      const problema = validarObjetivo(o,objetivos);
      if (problema) return fallo(problema);
      const id = await persistir('objetivo',o);
      if (o.id) objetivos[objetivos.findIndex(x=>x.id===o.id)] = o;
      else objetivos.unshift({...o,id:id ?? objetivos.length+1});
      frecuenciaEn(o.frecuencia); fechaEn(o.inicio); filtrarProceso(o.proceso); filtrarPersona(0); filtrar(''); mostrar(false);
      avisar('Objetivo asignado a '+nombre(o.responsable)+'. El filtro muestra el proceso elegido.');
    }
    if (gerente && (avance || meta)) alCambiar([...objetivos]);
    cerrar();
  }

  const resumenLista = resumenAvance(lista);
  const orden = ['Sin registrar','No cumplido','En camino','Por iniciar','Cumplido'];
  const ordenadas = [...filas].sort((a,b)=>orden.indexOf(grupo(a))-orden.indexOf(grupo(b)));
  const estados = [...orden.filter(g=>lista.some(o=>grupo(o)===g)), ...(gerente && lista.some(o=>coincide(o,esperando))?[esperando]:[])];
  const futuro = actual.inicio>hoy;
  const vista = avance && valor.trim()!=='' ? fraccion({...avance,avances:[{valor:Number(valor),nota:'',fecha:hoy,autor:''}]}) : null;

  const abiertos=ordenadas.filter(o=>grupo(o)!=='Cumplido'), listos=ordenadas.filter(o=>grupo(o)==='Cumplido');
  const ficha=(o:Objetivo)=>{
    const ultimo=o.avances[0], situacion=grupo(o), parte=fraccion(o);
    const semanas=semanasDe(o,acceso);
    const mensual=acceso.find(m=>vinculadas(m,o));
    const archivado=procesos.find(p=>p.codigo===o.proceso)?.archivado;
    const falta=ultimo && Number(Math.abs(o.meta-ultimo.valor).toFixed(6));
    const registro=semanas.length===0 && hoy>=o.inicio && <button className={'eq-btn'+(ultimo?'':' pri')} onClick={()=>{actualizar(o);valorEn(String(ultimo?.valor ?? 0))}}>{ultimo?'Actualizar avance':'Registrar avance'}</button>;
    return <article id={'objetivo-'+o.id} className="pr-ficha" key={o.id}>
      <header><span><Cara nombre={nombre(o.responsable)}/>{nombre(o.responsable)}</span>
        <Chip tono={situacion==='Cumplido'?'ok':situacion==='No cumplido'?'peligro':situacion==='Sin registrar'?'alerta':''} icono={situacion==='En camino'?CircleDot:undefined}>{situacion}</Chip></header>
      <div><h3>{o.nombre}</h3><small>{NOMBRES[o.proceso]}</small></div>
      <div className="pr-logro"><Anillo valor={parte===null?null:100*parte} nombre="Avance">{o.menor && parte!==null?(parte?'✓':'!'):parte===null?undefined:porcentaje(parte)+'%'}</Anillo>
        <div><span className="cifra">{ultimo?ultimo.valor.toLocaleString('es-PE'):'–'}<small> {o.menor?'de máximo':'de'} {o.meta.toLocaleString('es-PE')}</small></span>
          <small>{o.indicador}{o.unidad==='%'?' (%)':''}</small>
          {ultimo && situacion!=='Cumplido' && <b>{o.menor?'Se pasó por':falta===1?'Falta':'Faltan'} {falta?.toLocaleString('es-PE')}</b>}</div></div>
      {semanas.length>0 && <div className="pr-semanas" role="group" aria-label="Semanas que suman a este mes">{[...semanas].reverse().map(s=>
        <button key={s.id} className={!s.avances.length && s.inicio<=hoy?'falta':''} onClick={()=>irA(s)} aria-label={'Semana del '+corto(s)+': '+(s.avances[0]?.valor ?? (s.inicio>hoy?'programada':'sin registrar'))}>
          <b>{s.avances[0]?.valor ?? '–'}</b><small>{dia(s.inicio).split(' ').slice(1).join(' ')}</small></button>)}</div>}
      {o.responsable===usuario && registro}
      <details><summary>Ver más{mensajes.some(m=>m.objetivo===o.id && !m.atendido && (gerente||m.destinatario===usuario))?' (hay mensajes)':''}</summary>
        {mensual && <button className="eq-btn liso" onClick={()=>irA(mensual)}>Ver el mes: {mensual.avances[0]?.valor ?? 'sin dato'} de {mensual.meta}</button>}
        {semanas.length>0 && <small>El total del mes es la suma de sus semanas. Toque una semana para registrarla.</small>}
        {o.responsable!==usuario && registro}
        {gerente && !archivado && <div className="pr-gestion">
          {!mensual && frecuencia==='Semana' && sumable(o) && <button className="eq-btn" onClick={()=>definir({
            ...o,id:0,frecuencia:'Mes',...periodo(o.inicio,'Mes'),meta:o.meta*4,avances:[]
          })}>Crear meta mensual</button>}
          {!ultimo && !mensajes.some(m=>m.objetivo===o.id) && <button className="eq-btn" onClick={()=>definir(o)}>Editar meta</button>}
          <button className="eq-btn" onClick={()=>definir({...o,id:0,...periodo(o.inicio,frecuencia,1),avances:[]})}>{frecuencia==='Mes'?'Copiar al mes siguiente':'Copiar a la semana siguiente'}</button>
        </div>}
        <SeguimientoMeta o={o} usuario={usuario} gerente={gerente} semanas={semanas}/>
      </details>
    </article>
  };

  return <section className="eq pr">
    <header className="eq-cab">
      <div><h2>{directorio?'Configurar procesos':gerente?'Objetivos del equipo':'Mis objetivos'}</h2></div>
      {gerente && <div className="eq-acciones">
        <button className="eq-btn" onClick={()=>{mostrar(!directorio);avisar('')}}>{directorio?'Volver a objetivos':'Configurar procesos'}</button>
        {directorio ? <button className="eq-btn pri" onClick={()=>{tipoEn('E');configurar({codigo:'',nombre:'',descripcion:'',responsable:usuario,archivado:false})}}>Nuevo proceso</button>
        : <button className="eq-btn pri" onClick={()=>nuevo(activos.find(p=>p.codigo===codigo)??activos[0])}>Nuevo objetivo</button>}
      </div>}
    </header>
    {mensaje && <p className="eq-nota ok" role="status">{mensaje}</p>}
    {!directorio && pendientes.length>0 && <div className="eq-panel">
      <h3>Mensajes para usted</h3>
      <ul className="eq-filas">{pendientes.map(o=><li key={o.id}><div><b>{o.nombre}</b>
        {mensajes.filter(m=>!m.atendido && m.objetivo===o.id && m.destinatario===usuario).map(m=>
          <small key={m.id}>{m.autor}: {m.texto} {m.plazo && 'Hasta el '+dia(m.plazo)+'.'}</small>)}</div>
        <button className="eq-btn" onClick={()=>irA(o)}>Responder</button></li>)}</ul>
    </div>}
    {directorio && gerente ? <div className="pr-fichas">{procesos.map(p=><article className="pr-ficha" key={p.codigo}>
      <h3>{p.nombre}{p.archivado?' · Archivado':''}</h3>
      <small>{p.codigo}. {nombre(p.responsable)}. {plural(listaProceso(p.codigo),'objetivo','objetivos')} en el período</small>
      {p.descripcion && <p>{p.descripcion}</p>}
      <div className="eq-acciones">
        {!p.archivado && <button className="eq-btn" onClick={()=>nuevo(p)}>Crear objetivo</button>}
        <button className="eq-btn liso" onClick={()=>configurar(p)}>Editar</button>
        {!ORIGINALES.has(p.codigo) && <button className="eq-btn liso" disabled={guardando} onClick={async()=>{
          guardarEstado(true);
          try { await persistir('proceso',{...p,archivado:!p.archivado}); }
          catch (err) { avisar((err as Error).message); return; }
          finally { guardarEstado(false); }
          p.archivado=!p.archivado; avisar(p.nombre+(p.archivado?' archivado. Se conservan los objetivos ya asignados.':' reactivado.'));
        }}>{p.archivado?'Reactivar':'Archivar'}</button>}
      </div>
    </article>)}</div> : <>
      <div className="pr-periodo">
        <div className="pr-pares">{(['Semana','Mes'] as const).map(f=><button key={f} aria-pressed={frecuencia===f} onClick={()=>{frecuenciaEn(f);fechaEn(hoy);filtrar('');avisar('')}}>{f}</button>)}</div>
        <div className="pr-fecha">
          <button aria-label="Período anterior" className="eq-btn" onClick={()=>mover(-1)}><ChevronLeft size={20} aria-hidden/></button>
          <b>{frecuencia==='Mes'?monthLabel(actual.inicio.slice(0,7)):corto(actual)}</b>
          <button aria-label="Período siguiente" className="eq-btn" onClick={()=>mover(1)}><ChevronRight size={20} aria-hidden/></button>
          {!(actual.inicio<=hoy && hoy<=actual.fin) && <button className="eq-btn hoy" onClick={()=>mover(0)}>Hoy</button>}
        </div>
        <select aria-label="Filtrar proceso" value={codigo} onChange={e=>{filtrarProceso(e.target.value);filtrar('')}}><option value="">Todos los procesos</option>
          {disponibles.map(p=><option key={p.codigo} value={p.codigo}>{p.nombre}</option>)}</select>
      </div>
      {lista.length>0 && <div className="pr-resumen" role="region" aria-label="Resumen de objetivos">
        <Anillo tam={112} valor={futuro||resumenLista.total===resumenLista.sinDato?null:100*resumenLista.cumplidos/resumenLista.total} nombre="Objetivos cumplidos">{resumenLista.cumplidos}/{resumenLista.total}</Anillo>
        <div><h3>{futuro?'Por iniciar':resumenLista.cumplidos===resumenLista.total?'Todos cumplidos':plural(resumenLista.cumplidos,'objetivo cumplido','objetivos cumplidos')}</h3>
          <div className="pr-filtros" role="group" aria-label="Filtrar por estado">{estados.map(g=>
            <button key={g} aria-pressed={g===filtro} onClick={()=>filtrar(g===filtro?'':g)}>{g} <span>{lista.filter(o=>coincide(o,g)).length}</span></button>)}</div></div>
      </div>}
      {gerente && <div className="pr-gente" role="group" aria-label="Avance por responsable">{personas.map(p=>{
        const r=resumenAvance(acceso.filter(o=>o.frecuencia===frecuencia && o.inicio===actual.inicio && o.responsable===p.id && (!codigo || codigo===o.proceso)));
        return <button key={p.id} aria-pressed={persona===p.id} onClick={()=>{filtrarPersona(persona===p.id?0:p.id);filtrar('');avisar('')}}>
          <Anillo tam={52} valor={futuro?null:r.avance} nombre={'Avance de '+p.nombre}>{p.nombre[0]}{p.nombre[1]}</Anillo>
          <span><b>{p.nombre}</b><small>{r.total?r.cumplidos+' de '+r.total:'Sin objetivos'}</small></span></button>;
      })}</div>}
      {!filas.length && <p className="eq-panel">{filtro||persona||codigo?<button className="eq-btn" onClick={()=>{filtrar('');filtrarPersona(0);filtrarProceso('')}}>Sin coincidencias. Quitar filtros</button>:gerente?'No hay objetivos en este período. Cree uno o cópielo del período anterior.':'Aún no tiene objetivos en este período.'}</p>}
      {abiertos.length>0 && <div className="pr-fichas">{abiertos.map(ficha)}</div>}
      {listos.length>0 && <details className="ac-grupo" key={frecuencia+actual.inicio+persona+filtro} open={!abiertos.length}><summary>{plural(listos.length,'cumplido','cumplidos')}</summary><div className="pr-fichas">{listos.map(ficha)}</div></details>}
      {gerente && sinMetas.length > 0 && <details>
        <summary>{plural(sinMetas.length,'proceso','procesos')} sin objetivo {frecuencia==='Semana'?'esta semana':'este mes'}</summary>
        <div className="pr-gestion">{sinMetas.map(p=><button key={p.codigo} className="eq-btn" onClick={()=>nuevo(p)}>+ {p.nombre}</button>)}</div>
      </details>}
      <details><summary>Cómo se calcula</summary>
        <p className="eq-suave eq-intro">Cada objetivo pesa igual y cuenta hasta el 100 % de su meta. Los que faltan registrar no suman avance. Las semanas se suman al mes en que cae su lunes, si coinciden el proceso, la persona, el indicador y la unidad. {gerente && 'El resultado de todos los objetivos del mes alimenta el indicador E.01.I01.'}</p></details>
    </>}
    <Modal abierto={!!(proceso||meta||avance)} titulo={proceso?proceso.codigo?'Editar proceso':'Nuevo proceso':meta?meta.id?'Editar meta':'Nuevo objetivo':'Registrar avance'} onCerrar={()=>{if (!guardando) cerrar()}} ancho="max-w-xl">
      <form onSubmit={guardar} className="grid gap-3 text-sm sm:grid-cols-2 [&>*]:min-w-0">
        {proceso && <>
          {!proceso.codigo && <label className="sm:col-span-2">Tipo de proceso<select className={campo} value={tipo} onChange={e=>tipoEn(e.target.value)}>
            <option value="E">Estratégico</option><option value="M">Misional</option><option value="S">Soporte</option></select></label>}
          <label>Nombre del proceso<input required name="nombre" className={campo} defaultValue={proceso.nombre}/></label>
          <label>Responsable del proceso<select required className={campo} name="responsable" defaultValue={proceso.responsable||''}><option value="">Seleccione</option>{opciones}</select></label>
          <label className="sm:col-span-2">Qué hace el proceso<textarea className={campo} name="descripcion" defaultValue={proceso.descripcion}/></label>
        </>}
        {meta && <>
          <label>Proceso<select className={campo} value={meta.proceso} onChange={e=>{
            const p=activos.find(x=>x.codigo===e.target.value)!;
            definir({...meta,proceso:p.codigo,responsable:p.responsable||usuario,
              codigoIndicador:CATALOGO.some(i=>i.proceso===p.codigo)?'':'otro',
              indicador:'',unidad:'unidades',menor:false,meta:1,noSumar:false});
            fallo('');
          }}>{activos.map(p=><option key={p.codigo} value={p.codigo}>{p.codigo} · {p.nombre}</option>)}</select></label>
          <label className="sm:col-span-2">Indicador del proceso
            <select className={campo} required value={meta.codigoIndicador ?? 'otro'} onChange={e=>escoger(e.target.value)}>
              <option value="" disabled>Seleccione un indicador</option>
              {catalogo.map(i=><option key={i.cod} value={i.cod}>{i.cod} · {i.nombre}</option>)}
              <option value="otro">Otro · Definir una medida específica</option>
            </select>
          </label>
          {seleccionado && <div className="rounded-lg bg-canvas p-3 sm:col-span-2">
            <strong>{seleccionado.nombre} · {seleccionado.frecuencia}</strong>
            <p>{seleccionado.formula}</p>
            {general ? <p className="mt-1">Este porcentaje resume todos los objetivos del mes. Registre aquí la cantidad que debe lograr el responsable, por ejemplo, fichas completadas.</p>
              : <p className="mt-1 text-ink-soft">Fuente · {seleccionado.fuente}. {referencia?.meta && (referencia.metaProvisional?'Meta provisional':'Meta de referencia')+' · '+referencia.meta.verde+' '+seleccionado.unidad+'.'} El avance de este objetivo se registra por separado del indicador oficial.</p>}
          </div>}
          {!catalogo.length && <p className="sm:col-span-2">Este proceso aún no tiene indicadores en el catálogo. Defina una medida para el objetivo.</p>}
          <label>Responsable<select name="responsable" className={campo} value={meta.responsable} onChange={e=>definir({...meta,responsable:+e.target.value})}>{opciones}</select></label>
          <label className="sm:col-span-2">¿Qué se quiere conseguir?<input className={campo} required name="nombre" placeholder="Ej. Ampliar la red de aliados" defaultValue={meta.nombre}/></label>
          {fijo ? <input type="hidden" name="indicador" value={meta.indicador}/> :
            meta.codigoIndicador!=='' && <label className="sm:col-span-2">{general?'Resultado que se contará':'Indicador que va a medir'}
              <input key={meta.proceso+meta.codigoIndicador} className={campo} required name="indicador" placeholder={general?'Ej. Fichas completadas':'Ej. Convenios firmados'} defaultValue={meta.indicador}/>
            </label>}
          <label>Frecuencia<select className={campo} value={meta.frecuencia} onChange={e=>{
            const f=e.target.value as Frecuencia;
            definir({...meta,frecuencia:f,...periodo(meta.inicio<=hoy && hoy<=meta.fin?hoy:meta.inicio,f)});
          }}><option value="Semana">Semanal</option><option value="Mes">Mensual</option></select></label>
          <label>Fecha dentro del período<input type="date" required className={campo} value={meta.inicio} onChange={e=>{if(e.target.value) definir({...meta,...periodo(e.target.value,meta.frecuencia)})}}/></label>
          <p className="sm:col-span-2">Período completo · {rango(meta)}</p>
          <div key={meta.proceso+meta.codigoIndicador} className="contents">
          <label>Se cumple con<select name="sentido" className={campo} defaultValue={meta.menor?'max':'min'}>{(!fijo || !meta.menor) && <option value="min">Al menos</option>}{(!fijo || meta.menor) && <option value="max">Como máximo</option>}</select></label>
          <label>Meta<input className={campo} required name="meta" type="number" min="0" step="any" defaultValue={meta.meta}/></label>
          <label className="sm:col-span-2">Unidad de medida<input required name="unidad" readOnly={fijo} className={campo} defaultValue={meta.unidad} placeholder="Ej. convenios, % o S/"/></label>
          <label className="sm:col-span-2"><input type="checkbox" name="noSumar" defaultChecked={meta.noSumar}/> Usar registro independiente para valores que no se suman, como saldos o promedios.</label>
          </div>
          <p className="sm:col-span-2 text-xs">Revise la meta sugerida antes de guardar. La suma automática usa la última cifra de cada semana. Los porcentajes y límites máximos se registran por separado.</p>
          <p className="sm:col-span-2">La meta queda fija tras el primer avance. Para repetirla, copie el objetivo al siguiente período.</p>
        </>}
        {avance && <div className="eq eq-form sm:col-span-2">
          <p><b>{avance.nombre}</b><small>{nombre(avance.responsable)}, {corto(avance)}</small></p>
          <label htmlFor="total-alcanzado">¿Cuánto lleva en total? ({avance.unidad})</label>
          <div className="pr-paso">
            <button type="button" className="eq-btn" aria-label="Restar uno" disabled={!(Number(valor)>0)} onClick={()=>valorEn(String(Math.max(0,Number(valor)-1)))}><Minus size={24} aria-hidden/></button>
            <input id="total-alcanzado" required type="number" inputMode="decimal" min="0" step="any" name="valor" value={valor} onChange={e=>valorEn(e.target.value)} onFocus={e=>e.target.select()}/>
            <button type="button" className="eq-btn" aria-label="Sumar uno" onClick={()=>valorEn(String(Number(valor)+1))}><Plus size={24} aria-hidden/></button>
          </div>
          <div className="pr-vista" aria-live="polite"><Anillo valor={vista===null?null:100*vista} nombre="Avance con este total">{vista===null?undefined:avance.menor?(vista?'✓':'!'):porcentaje(vista)+'%'}</Anillo>
            <span><b>{vista===1?'Cumple la meta':vista===null?'Escriba el total':avance.menor?'Pasa el máximo':'En camino'}</b><small>{avance.menor?'Máximo':'Meta'}: {avance.meta} {avance.unidad}</small></span></div>
          <label>Nota o enlace (opcional)<textarea name="nota" rows={2}/></label>
        </div>}
        {error && <p role="alert" className="text-peligro sm:col-span-2">{error}</p>}
        <button className={principal+' sm:col-span-2'} type="submit" disabled={guardando}>{guardando?'Guardando…':avance?'Guardar avance':meta?'Guardar objetivo':'Guardar proceso'}</button>
      </form>
    </Modal>
  </section>;

  function mover(n:number) {
    fechaEn(n?periodo(base,frecuencia,n).inicio:hoy); filtrar(''); avisar('');
  }
  function listaProceso(c:string) {
    return acceso.filter(o=>o.proceso===c && o.inicio===actual.inicio && o.frecuencia===frecuencia).length;
  }
}
