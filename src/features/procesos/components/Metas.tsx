import { persistir } from '../services/plan-remoto';
import { BalanceObjetivos } from './BalanceObjetivos';
import { resumenMensual } from '../domain/avance';
import { CATALOGO, CATALOGO_POR_COD } from '../domain/catalogo';
import type { Indicador } from '../domain/indicadores';
import { consolidar, semanasDe, vinculadas, sumable } from '../domain/acumulado';
import { notificarAvance, useSeguimiento } from '../services/seguimiento-demo';
import { SeguimientoMeta } from './SeguimientoMeta';
import { AvanceEquipo } from './AvanceEquipo';
import { fraccion, porcentaje } from '../domain/avance';
import { useState, type FormEvent } from 'react';
import { Modal } from '../../../components/ui/kit';
import { todayIso } from '../../../lib/autofill';
import { NOMBRES } from '../domain/mapa';
import { estado, periodo, registrarAvance, siguienteCodigo, validarObjetivo, type Frecuencia, type Objetivo, type Proceso } from '../domain/objetivos';
import { objetivos, procesos, personas, nombre } from '../services/plan-demo';

type Perfil = { usuario:number; gerente:boolean };
const boton = 'rounded-lg border border-line px-3 py-2 text-sm font-medium hover:border-gold';
const principal = boton + ' bg-ink text-paper';
const campo = 'bb-input mt-1 w-full';
const caja = 'rounded-xl border border-line bg-paper p-4';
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
  const [error,fallo] = useState('');
  const [mensaje,avisar] = useState('');
  const [tipo,tipoEn] = useState('E');
  const mensajes = useSeguimiento();
  const acceso = visibles({usuario,gerente});
  const pendientes = acceso.filter(o=>mensajes.some(m=>!m.atendido && m.objetivo===o.id && m.destinatario===usuario));
  function irA(o:Objetivo) {
    frecuenciaEn(o.frecuencia); fechaEn(o.inicio); filtrarPersona(o.responsable); filtrarProceso(o.proceso);
    filtrar(''); avisar(''); mostrar(false);
    requestAnimationFrame(()=>document.getElementById('objetivo-'+o.id)?.scrollIntoView({block:'center'}));
  }
  const disponibles = procesos.filter(p=>gerente || acceso.some(o=>o.proceso===p.codigo));
  const activos = disponibles.filter(p=>!p.archivado);
  const sinMetas = activos.filter(p=>!listaProceso(p.codigo));
  const lista = acceso.filter(o=>o.frecuencia===frecuencia && o.inicio===actual.inicio &&
    (!persona || o.responsable===persona) && (!codigo || codigo===o.proceso));
  function grupo(o:Objetivo) {
    if (!o.avances.length) return 'Sin dato';
    return estado(o,hoy)==='En meta'?'En meta':'Meta no alcanzada';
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

  return <section className="space-y-4 text-sm">
    <header className="flex flex-wrap items-center justify-between gap-3">
      <div><h2 className="bb-display text-2xl font-semibold">{directorio?'Configurar procesos':gerente?'Objetivos del equipo':'Mis objetivos'}</h2>
        <p className="text-ink-soft">{directorio?'El responsable se propone para las nuevas metas. Las asignaciones anteriores se conservan.':'Elija el período y registre el total alcanzado hasta hoy.'}</p></div>
      {gerente && <div className="flex flex-wrap gap-2">
        <button className={boton} onClick={()=>{mostrar(!directorio);avisar('')}}>{directorio?'Volver a objetivos':'Configurar procesos'}</button>
        {directorio ? <button className={principal} onClick={()=>{tipoEn('E');configurar({codigo:'',nombre:'',descripcion:'',responsable:usuario,archivado:false})}}>Nuevo proceso</button>
        : <button className={principal} onClick={()=>nuevo(activos.find(p=>p.codigo===codigo)??activos[0])}>Nuevo objetivo</button>}
      </div>}
    </header>
    {!directorio && pendientes.length>0 && <div className={caja}>
      <h3 className="font-semibold">Mensajes para usted</h3>
      {pendientes.map(o=><button key={o.id} className="mt-2 block w-full rounded-lg bg-canvas p-3 text-left" onClick={()=>irA(o)}>
        <strong>{o.nombre} · {o.frecuencia} del {fecha(o.inicio)} →</strong>
        {mensajes.filter(m=>!m.atendido && m.objetivo===o.id && m.destinatario===usuario).map(m=>
          <span className="block" key={m.id}>{m.autor} · {m.texto} {m.plazo && '· Hasta el '+fecha(m.plazo)}</span>)}
      </button>)}
    </div>}
    {mensaje && <p className="rounded-lg bg-canvas p-3" role="status">{mensaje}</p>}
    {gerente && sinMetas.length > 0 && <details className="rounded-lg border border-line px-4 py-3">
      <summary className="cursor-pointer font-medium">Cobertura general · {activos.length-sinMetas.length} de {activos.length} procesos con objetivos · {sinMetas.length} sin objetivo {frecuencia==='Semana'?'semanal':'mensual'}</summary>
      <p className="my-2 text-ink-soft">Todos los procesos activos del {rango(actual)}, sin aplicar filtros. Elija un proceso para definir su meta.</p>
      <div className="flex flex-wrap gap-2">{sinMetas.map(p=><button key={p.codigo} className={boton} onClick={()=>nuevo(p)}>+ {p.codigo} · {p.nombre}</button>)}</div>
    </details>}
    {directorio && gerente ? <div className="grid gap-3 lg:grid-cols-2">{procesos.map(p=><article className={caja} key={p.codigo}>
      <h3 className="text-base font-semibold">{p.codigo} · {p.nombre}{p.archivado?' · Archivado':''}</h3>
      <p className="mb-3 text-ink-soft">{nombre(p.responsable)} · {listaProceso(p.codigo)} objetivos en el período</p>
      <p className="mb-2">{p.descripcion}</p>
      <div className="flex flex-wrap gap-2">
        {!p.archivado && <button className={boton} onClick={()=>nuevo(p)}>Crear objetivo</button>}
        <button className={boton} onClick={()=>configurar(p)}>Editar proceso</button>
        {!originales.has(p.codigo) && <button className={boton} disabled={guardando} onClick={async()=>{
          guardarEstado(true);
          try { await persistir('proceso',{...p,archivado:!p.archivado}); }
          catch (err) { avisar((err as Error).message); return; }
          finally { guardarEstado(false); }
          p.archivado=!p.archivado; avisar(p.nombre+(p.archivado?' archivado. Se conservan los objetivos ya asignados.':' reactivado.'));
        }}>{p.archivado?'Reactivar':'Archivar'}</button>}
      </div>
    </article>)}</div> : <>
      <div className="flex flex-wrap items-center gap-2">
        {(['Semana','Mes'] as const).map(f=><button key={f} aria-pressed={frecuencia===f} className={frecuencia===f?principal:boton} onClick={()=>{frecuenciaEn(f);fechaEn(hoy);filtrar('');avisar('')}}>{f}</button>)}
        <button aria-label="Período anterior" className={boton} onClick={()=>mover(-1)}>←</button>
        <span className="font-medium">{rango(actual)}</span>
        <button aria-label="Período siguiente" className={boton} onClick={()=>mover(1)}>→</button>
        {!(actual.inicio<=hoy && hoy<=actual.fin) && <button className={boton} onClick={()=>mover(0)}>Hoy</button>}
        {gerente && <select aria-label="Filtrar responsable" className={boton} value={persona} onChange={e=>{filtrarPersona(+e.target.value);filtrar('')}}><option value="">Todo el equipo</option>{opciones}</select>}
        <select aria-label="Filtrar proceso" className={boton+' max-w-full'} value={codigo} onChange={e=>{filtrarProceso(e.target.value);filtrar('')}}><option value="">Todos los procesos</option>
          {disponibles.map(p=><option key={p.codigo} value={p.codigo}>{p.codigo} · {p.nombre}</option>)}</select>
      </div>
      {gerente && frecuencia==='Mes' && <BalanceObjetivos mes={actual.inicio.slice(0,7)} resumen={resumenMensual(objetivos,actual.inicio.slice(0,7))}/>}
      {gerente && <AvanceEquipo lista={lista} persona={persona} futuro={actual.inicio>hoy}
        elegir={id=>{filtrarPersona(id);filtrar('');avisar('')}} />}
      <div className="flex flex-wrap items-center gap-2" aria-label="Filtrar detalle por estado">
        {['','En meta','Meta no alcanzada','Sin dato',...(gerente?[esperando]:[])].map(g=>
          <button key={g} aria-pressed={g===filtro} className={g===filtro?principal:boton} onClick={()=>filtrar(g===filtro?'':g)}>
            {g||'Todos'} ({g?lista.filter(o=>coincide(o,g)).length:lista.length})
          </button>)}
      </div>
      <p className="text-xs text-ink-soft">Los totales semanales se suman al mes del lunes de cada semana si coinciden el proceso, el responsable, el indicador y la unidad. {gerente && frecuencia==='Mes' && 'Los filtros solo cambian el detalle. E.01.I01 se actualiza con todas las metas mensuales.'}</p>
      {!filas.length && <p className={caja}>{filtro||persona||codigo?<button className="underline" onClick={()=>{filtrar('');filtrarPersona(0);filtrarProceso('')}}>Sin coincidencias. Quitar filtros</button>:gerente?'No hay metas. Cree un objetivo o copie uno del período anterior.':'Aún no tiene objetivos asignados para este período.'}</p>}
      <div className="grid gap-3 lg:grid-cols-2">{filas.map(o=>{
        const ultimo=o.avances[0], situacion=estado(o,hoy), avanceObjetivo=fraccion(o);
        const semanas=semanasDe(o,acceso);
        const mensual=acceso.find(m=>vinculadas(m,o));
        const procesoActual=procesos.find(p=>p.codigo===o.proceso);
        return <article id={'objetivo-'+o.id} className={caja+' min-w-0 break-words'} key={o.id}>
          <div className="flex flex-wrap justify-between gap-1 text-ink-soft"><span>{o.proceso} · {NOMBRES[o.proceso]} · {nombre(o.responsable)}</span>
            <strong className={situacion==='En meta'?'text-ok':hoy>o.fin?'text-peligro':'text-ink'}>{situacion}</strong></div>
          <h3 className="mt-3 text-lg font-semibold">{o.nombre}</h3>
          {o.codigoIndicador && CATALOGO_POR_COD.has(o.codigoIndicador) && <p className="text-xs text-ink-soft">{o.codigoIndicador}{o.codigoIndicador==='E.01.I01'?' · Cumplimiento de objetivos':''}</p>}
          <p>{o.indicador} · {o.menor?'Máximo':'Mínimo'} {o.meta} {o.unidad}</p>
          <p className="my-3 text-base font-medium">{ultimo?'Actual · '+ultimo.valor+' '+o.unidad:'Sin avance registrado'}
            {ultimo && grupo(o)!=='En meta' && ' · '+(o.menor?'Exceso de ':'Faltan ')+Number(Math.abs(o.meta-ultimo.valor).toFixed(6))}</p>
          {!o.menor && avanceObjetivo !== null && <div className="mb-3 flex items-center gap-3">
            <progress aria-label="Avance" className="h-2 min-w-0 flex-1 accent-ink" max={1} value={avanceObjetivo}/>
            <strong>{porcentaje(avanceObjetivo)} %</strong>
          </div>}
          {semanas.length>0 && <div className="mb-3 rounded-lg bg-canvas p-3">
            <strong>Suma automática de semanas</strong>
            <span className="block text-xs">{semanas.filter(s=>s.avances.length).length} de {semanas.length} semanas con datos</span>
            <p className="mb-1 text-xs">Seleccione una semana para registrar o corregir su total.</p>
            {semanas.map(s=><button key={s.id} onClick={()=>irA(s)} className="flex w-full flex-wrap justify-between gap-1 py-1 text-left underline">
              <span>{rango(s)}</span><span>{s.avances[0]?.valor ?? (s.inicio>hoy?'Programada':'Sin registrar')} →</span>
            </button>)}
            {objetivos.find(m=>m.id===o.id)?.avances.length ? <p>La suma semanal sustituye el dato manual cuando hay avances. El historial conserva el dato anterior.</p> : null}
          </div>}
          {mensual && <button className="mb-3 block text-left underline" onClick={()=>irA(mensual)}>
            Ver mes del {fecha(mensual.inicio)} · {mensual.avances[0]?.valor ?? 'Sin dato'} de {mensual.meta} {o.unidad} →
          </button>}
          <div className="flex flex-wrap gap-2">
            {semanas.length===0 && hoy>=o.inicio && <button className={principal} onClick={()=>actualizar(o)}>{ultimo?'Actualizar avance':'Registrar avance'}</button>}
            {gerente && !procesoActual?.archivado && <>
              {!mensual && frecuencia==='Semana' && sumable(o) && <button className={boton} onClick={()=>definir({
                ...o,id:0,frecuencia:'Mes',...periodo(o.inicio,'Mes'),meta:o.meta*4,avances:[]
              })}>Crear meta mensual</button>}
              {!ultimo && !mensajes.some(m=>m.objetivo===o.id) && <button className={boton} onClick={()=>definir(o)}>Editar meta</button>}
              <button className={boton} onClick={()=>definir({...o,id:0,...periodo(o.inicio,frecuencia,1),avances:[]})}>{frecuencia==='Mes'?'Copiar al mes siguiente':'Copiar a la semana siguiente'}</button>
            </>}
          </div>
          <SeguimientoMeta o={o} usuario={usuario} gerente={gerente} semanas={semanas}/>
        </article>
      })}</div>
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
        {avance && <>
          <p className="sm:col-span-2"><strong>{avance.indicador} · {avance.menor?'Máximo':'Mínimo'} {avance.meta} {avance.unidad}</strong><br/>{rango(avance)} · {nombre(avance.responsable)}</p>
          <label className="sm:col-span-2">Total alcanzado en el período ({avance.unidad})<input required type="number" min="0" step="any" name="valor" className={campo} defaultValue={avance.avances[0]?.valor}/></label>
          <p className="sm:col-span-2">{procesos.find(p=>p.codigo===avance.proceso)?.descripcion}</p>
          <p className="sm:col-span-2">Si llevaba 3 y completó 2 más, escriba 5. El valor anterior se conserva en el historial.</p>
          <label className="sm:col-span-2">Nota o enlace de evidencia (opcional)<textarea name="nota" className={campo}/></label>
        </>}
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
const originales = new Set(Object.keys(NOMBRES));
