import { BalanceObjetivos } from './components/BalanceObjetivos';
import { useSeguimiento } from './services/seguimiento-demo';
// features/procesos/ProcesosPage.tsx
// Página «Procesos y calidad»: los formatos del portafolio de procesos (procesos.blackbeltcorp.com)
// como registros, el avance manual de los indicadores que no se calculan solos, y el tablero con semáforo,
// los incumplidos y el historial que se llevan a la reunión mensual (E.01).

import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, CircleCheck, CircleDashed, CircleAlert, CircleX, Gauge, Bell, ClipboardList, Users, FolderOpen, ExternalLink, History, LayoutDashboard, PencilLine, Zap } from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { Cargando } from '../../components/ui/Cargando';
import { ErrorBanner } from '../../components/ui/ErrorBanner';
import { MonthSelect } from '../../components/ui/MonthSelect';
import { PageHeader } from '../../components/ui/PageHeader';
import { CIERRE_DEMO, DEMO_MODE, PRESENTACION } from '../../lib/demo-mode';
import { todayIso } from '../../lib/autofill';
import { currentMonth } from '../../lib/format';

import { useAuth } from '../auth/hooks/useAuth';
import { calcularIndicadores, mesesConDatos, resumenPorProceso, type Indicador } from './domain/indicadores';
import { TABLAS, type NombreTabla, type Registro } from './domain/tablas';
import { NOMBRES } from './domain/mapa';
import { NavProcesos } from './components/NavProcesos';
import { Metas, ResumenMetas } from './components/Metas';
import { Target } from 'lucide-react';
import { MiTrabajo } from './components/MiTrabajo';
import { pendientes } from './domain/avisos';
import { Recordatorios } from './components/Recordatorios';
import { Historial } from './components/Historial';
import { RevisionMensual } from './components/RevisionMensual';
import { Incumplidos } from './components/Incumplidos';
import { mesesHasta, COLOR, FICHA, ORDEN_SEMAFORO, formato, textoMeta } from './components/presentacion';
import { RegistroTabla } from './components/RegistroTabla';
import { ProcesosNoDisponible, cargarDatos } from './services/procesos-service';

type Datos = Awaited<ReturnType<typeof cargarDatos>>;

const PESTANAS: { id: string; texto: string; tablas: NombreTabla[] }[] = [
  { id: 'tablero', texto: 'Tablero', tablas: [] },
  { id: 'revision', texto: 'Revisión mensual', tablas: [] },
  { id: 'incumplidos', texto: 'Incumplidos', tablas: [] },
  { id: 'historial', texto: 'Historial', tablas: [] },
  { id: 'avance', texto: 'Registrar avance', tablas: ['mediciones'] },
  { id: 'comercial', texto: 'M.01 Comercial', tablas: ['contactos', 'casos'] },
  { id: 'investigacion', texto: 'M.02 Investigación', tablas: ['partes', 'entregas'] },
  { id: 'satisfaccion', texto: 'M.07 Satisfacción', tablas: ['encuestas'] },
  { id: 'calidad', texto: 'E.02 Calidad', tablas: ['muestreos', 'no_conformidades', 'reclamos', 'lecciones'] },
  { id: 'reuniones', texto: 'E.01 Reuniones', tablas: ['reuniones', 'acuerdos'] },
  { id: 'metas', texto: 'Metas', tablas: ['metas'] },
];

const PanelAreas=lazy(()=>import('./areas/PanelAreas'));
const secciones = [
  { id: 'registro', texto: 'Registrar', icono: PencilLine },
  { id: 'archivos', texto: 'Registros', icono: FolderOpen },
  { id: 'avisos', texto: 'Pendientes', icono: Bell },
  { id: 'equipo', texto: 'Equipo', icono: Users },
  { id: 'tablero', texto: 'Indicadores', icono: LayoutDashboard },
  { id: 'revision', texto: 'Revisión mensual', icono: ClipboardList },
  { id: 'historial', texto: 'Historial', icono: History },
];


const GRUPO_PROCESO: Record<string, string> = { E: 'Estratégicos', M: 'Misionales', S: 'De soporte' };
const ESTADOS = {
  verde: { icono: CircleCheck, barra: 'bg-ok' }, amarillo: { icono: CircleAlert, barra: 'bg-alerta' },
  rojo: { icono: CircleX, barra: 'bg-peligro' }, sin_meta: { icono: Gauge, barra: 'bg-ink-soft' },
  sin_datos: { icono: CircleDashed, barra: 'bg-line' },
};

function fuente(cod: string) {
  if (['E.03.I01', 'S.04.I01', 'M.07.I03'].includes(cod)) return 'comercial';
  return PESTANAS.find((p) => p.texto.startsWith(cod.slice(0, 4)))?.id;
}

interface PropsTablero {
  indicadores: Indicador[];
  datos: Datos;
  mes: string;
  esAdmin: boolean;
  recargar: () => void;

}

function Tablero({ indicadores, datos, mes, esAdmin, recargar }: PropsTablero) {
  const resumen = resumenPorProceso(indicadores);
  const [filtro, setFiltro] = useState<Indicador['semaforo'] | null>(null);
  const [proceso, setProceso] = useState<string | null>(null);
  const [vista, setVista] = useState<NombreTabla | 'historial' | null>(null);
  const [nuevo, setNuevo] = useState<Registro | null>(null);
  const propios = indicadores.filter((i) => i.proceso === proceso);
  const pertenece = (fila: Registro) => String(fila.indicador).startsWith(proceso + '.');
  const plan = datos.seguimiento.filter(pertenece);
  const abiertos = plan.filter((fila) => Number(fila.avance_pct) < 100);
  const vencidos = abiertos.filter((fila) => String(fila.fecha_limite) < todayIso());
  const compartidas: NombreTabla[] = ['seguimiento', 'metas', 'mediciones'];
  const formatos = PESTANAS.find((p) => p.texto.startsWith(proceso + ' '))?.tablas ?? [];
  const abrir = (tabla: typeof vista, valores: Registro | null = null) => {
    setVista(tabla);
    setNuevo(valores);
    requestAnimationFrame(() => document.getElementById('detalle-proceso')?.scrollIntoView({ block: 'start' }));
  };
  const abrirFuente = (cod: string) => {
    const tablas = PESTANAS.find((p) => p.id === fuente(cod))?.tablas;
    if (!tablas) return;
    const origen: Record<string, NombreTabla> = {
      'E.01.I02': 'acuerdos', 'E.02.I03': 'no_conformidades', 'E.02.I05': 'reclamos',
      'M.01.I02': 'casos', 'M.01.I03': 'casos', 'M.07.I03': 'casos', 'S.04.I01': 'casos',
    };
    abrir(origen[cod] ?? (cod.startsWith('M.02.') ? 'entregas' : tablas[0]));
  };
  const boton = 'inline-flex min-h-10 items-center rounded-lg border border-line bg-paper px-3 text-sm font-medium hover:border-gold';
  const visibles = resumen.filter((r) => !filtro || r[filtro] > 0);
  const cambiarProceso = (codigo: string | null) => {
    setVista(null);
    setProceso(codigo);
    requestAnimationFrame(() => document.getElementById('mapa-procesos')?.scrollIntoView({ block: 'start' }));
  };

  return (
    <div id="mapa-procesos" className="scroll-mt-16">
      {!proceso ? (
        <>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="bb-display text-lg font-semibold">Cumplimiento por proceso</h2>
            <button type="button" onClick={() => setFiltro(null)} className="text-sm underline">Ver los {resumen.length} procesos</button>
          </div>
          <p className="mb-3 text-sm text-ink-soft">Seleccione un estado para filtrar los procesos. Abra una tarjeta para revisar valores, metas y responsables.</p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            {ORDEN_SEMAFORO.map((estado) => {
              const Icono = ESTADOS[estado].icono;
              return (
                <button key={estado} type="button" aria-pressed={filtro === estado}
                  onClick={() => setFiltro(filtro === estado ? null : estado)}
                  className={`rounded-xl border p-3 text-left transition hover:border-ink ${filtro === estado ? 'border-ink ring-1 ring-ink' : 'border-line'} ${COLOR[estado].fondo || 'bg-paper'} ${COLOR[estado].texto}`}>
                  <span className="flex items-center justify-between gap-1 text-2xl font-semibold">
                    {indicadores.filter((i) => i.semaforo === estado).length}<Icono size={19} aria-hidden />
                  </span>
                  <span className="text-sm">{COLOR[estado].etiqueta}</span>
                </button>
              );
            })}
          </div>
          <p className="my-4 text-sm text-ink-soft" aria-live="polite">
            {filtro ? `${COLOR[filtro].etiqueta} · ${visibles.length} de ${resumen.length} procesos` : `${indicadores.length} indicadores en ${resumen.length} procesos`} · Cada segmento representa un indicador.
          </p>
          {Object.entries(GRUPO_PROCESO).map(([prefijo, titulo]) => {
            const grupo = visibles.filter((r) => r.proceso.startsWith(prefijo));
            if (!grupo.length) return null;
            return (
              <section key={prefijo} className="mb-6">
                <h3 className="mb-2 flex items-center gap-3 font-semibold">{titulo}<span className="h-px flex-1 bg-line" /></h3>
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
                  {grupo.map((r) => (
                    <button type="button" key={r.proceso} onClick={() => cambiarProceso(r.proceso)}
                      className="flex flex-col rounded-xl border border-line bg-paper p-4 text-left transition hover:border-gold hover:shadow-md">
                      <span className="flex w-full items-center justify-between text-xs text-ink-soft">{r.proceso}<ArrowRight size={17} aria-hidden /></span>
                      <span className="mb-4 mt-1 flex-1 font-semibold">{NOMBRES[r.proceso]}</span>
                      <span className="mb-2 flex w-full gap-1" aria-hidden>
                        {ORDEN_SEMAFORO.flatMap((estado) => Array.from({ length: r[estado] }, (_, n) => (
                          <span key={estado + n} className={`h-2 flex-1 rounded-full ${ESTADOS[estado].barra}`} />
                        )))}
                      </span>
                      <span className="flex flex-wrap gap-x-3 gap-y-1 text-xs">
                        {ORDEN_SEMAFORO.filter((estado) => r[estado]).map((estado) => (
                          <span key={estado} className={COLOR[estado].texto}>{r[estado]} {COLOR[estado].etiqueta.toLowerCase()}</span>
                        ))}
                      </span>
                    </button>
                  ))}
                </div>
              </section>
            );
          })}
        </>
      ) : (
        <section>
          <button type="button" onClick={() => cambiarProceso(null)} className="mb-3 inline-flex items-center gap-2 text-sm underline">
            <ArrowLeft size={16} aria-hidden /> Volver a los procesos
          </button>
          <h2 id="detalle-proceso" className="bb-display mb-4 scroll-mt-16 text-xl font-semibold">{proceso} · {NOMBRES[proceso]}</h2>
          <Card className="mb-4" padding="p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-semibold">Plan de trabajo · Todos los plazos</h3>
              <button type="button" onClick={() => abrir('seguimiento')} className="text-sm underline">
                {plan.length - abiertos.length} completados · {abiertos.length} pendientes · {vencidos.length} vencidos
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="rounded-lg bg-ink px-4 py-2 text-sm text-paper" onClick={() => abrir('seguimiento', { tipo: 'objetivo' })}>+ Nuevo objetivo</button>
              <button type="button" className={boton} onClick={() => abrir('seguimiento', { tipo: 'actividad' })}>+ Actividad</button>
              <button type="button" className={boton} onClick={() => abrir('seguimiento')}>Ver plan</button>
              {formatos.map((tabla) => (
                <button key={tabla} type="button" className={boton} onClick={() => abrir(tabla)}>{TABLAS[tabla].titulo}</button>
              ))}
            </div>
          </Card>
          <div className="mb-4 flex flex-wrap gap-2">
            <button type="button" className={boton} onClick={() => abrir(null)}>Indicadores</button>
            <button type="button" className={boton} onClick={() => abrir('metas')}>Metas del proceso</button>
            <button type="button" className={boton} onClick={() => abrir('historial')}>Evolución</button>
          </div>
          {vista === 'historial' && <Historial datos={datos} mes={mes} hoy={todayIso()} inicial={proceso} />}
          {vista && vista !== 'historial' && (
            <RegistroTabla key={vista} tabla={vista}
              proceso={!compartidas.includes(vista) ? undefined : proceso}
              filas={!compartidas.includes(vista) ? (datos[vista] ?? []) : (datos[vista] ?? []).filter(pertenece)}
              casos={datos.casos} reuniones={datos.reuniones} esAdmin={esAdmin}
              abrirCon={nuevo} onAbierto={() => setNuevo(null)} onCambio={recargar} />
          )}
          {!vista && <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3">
            {propios.sort((a, b) => a.cod.localeCompare(b.cod)).map((i) => (
              <Card key={i.cod} padding="p-4" className={`border-l-4 ${COLOR[i.semaforo].borde}`}>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="bb-label-xs text-ink-soft">{i.cod}</p>
                    {i.origen === 'manual' ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-line bg-canvas px-2 py-0.5 text-xs font-medium">
                        <PencilLine size={12} aria-hidden /> Manual
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full border border-line px-2 py-0.5 text-xs text-ink-soft">
                        <Zap size={12} aria-hidden /> Automático
                      </span>
                    )}
                  </div>
                  <a className="text-ink-soft hover:text-ink" href={FICHA(i.cod)} target="_blank" rel="noreferrer" aria-label={`Ficha del indicador ${i.cod}`}><ExternalLink size={14} aria-hidden /></a>
                </div>
                <p className="bb-body font-medium">{i.nombre}</p>
                <p className={`bb-mono text-2xl mt-1 ${COLOR[i.semaforo].texto}`}>{formato(i)}</p>
                <p className="text-xs text-ink-soft mt-1">{i.detalle}</p>
                <p className={`text-xs mt-1 ${COLOR[i.semaforo].texto}`}>
                  {COLOR[i.semaforo].etiqueta}{i.sentido === 'menor' ? ' · más bajo es mejor' : ''}
                </p>
                {i.meta && <p className="text-xs text-ink-soft">Meta: {textoMeta(i)}{i.metaProvisional && <span className="ml-1 rounded px-1 bg-alerta-bg text-alerta">provisional</span>}</p>}
                <div className="flex flex-wrap items-center justify-between gap-2 mt-3 border-t border-line pt-2">
                  <p className="text-xs text-ink-soft">Responsable: {i.responsable}</p>
                  {(!i.meta || esAdmin || i.metaProvisional) && (
                    <button type="button" className={boton} onClick={() => abrir('metas',
                      datos.metas.find((m) => m.indicador === i.cod) ?? { indicador: i.cod, sentido: i.sentido })}>
                      {i.meta ? 'Editar meta' : 'Nueva meta'}
                    </button>
                  )}
                  {(i.semaforo === 'rojo' || i.semaforo === 'amarillo') && (
                    <button type="button" className={boton} onClick={() => abrir('seguimiento', {
                      tipo: 'accion', periodo: mes, indicador: i.cod, responsable: i.responsable === 'Por definir' ? '' : i.responsable,
                      notas: mes + ' · ' + formato(i) + ' · ' + textoMeta(i),
                    })}>Acción correctiva</button>
                  )}
                  {i.origen === 'auto' && fuente(i.cod) && (
                    <button type="button" onClick={() => abrirFuente(i.cod)} className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-line px-3 text-xs font-medium hover:bg-canvas">
                      Ver registros <ArrowRight size={14} aria-hidden />
                    </button>
                  )}
                  {i.origen === 'manual' && (
                    <button type="button" onClick={() => abrir('mediciones',
                      datos.mediciones?.find((m) => m.indicador === i.cod && m.periodo === mes) ?? { indicador: i.cod, periodo: mes })} className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-line px-3 text-xs font-medium hover:bg-canvas">
                      <PencilLine size={13} aria-hidden />
                      {i.valor === null ? 'Registrar valor' : 'Editar valor'}
                    </button>
                  )}
                </div>
              </Card>
            ))}
          </div>}
        </section>
      )}
    </div>
  );
}

export function ProcesosPage() {
  const { user } = useAuth();
  return user ? <EspacioProcesos key={user.id} /> : null;
}

function EspacioProcesos() {
  const { user } = useAuth();
  const [datos, setDatos] = useState<Datos | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const esAdmin = datos?.gerente === true;
  const [pestana, setPestana] = useState<string>(() => {
    const vista=new URLSearchParams(location.search).get('vista');
    if (vista==='avisos'||vista==='objetivos') return vista;
    if (['actividades','historial','indicadores','flujo'].includes(vista??'')) return 'areas';
    return !DEMO_MODE||CIERRE_DEMO||vista==='areas'?'areas':'registro';
  });
  const [vistaAreas, setVistaAreas] = useState(new URLSearchParams(location.search).get('vista')==='actividades'?'Actividades':new URLSearchParams(location.search).get('vista')==='historial'?'Historial':new URLSearchParams(location.search).get('vista')==='indicadores'?'Indicadores':new URLSearchParams(location.search).get('vista')==='flujo'?'Flujo':'');
  const navegar = (v:string) => {
    const destino = ({Objetivos:'objetivos',Pendientes:'avisos','Panel anterior':esAdmin?'equipo':'registro','Más opciones':esAdmin?'equipo':'registro'} as Record<string,string>)[v];
    if (!destino) setVistaAreas(v);
    setPestana(destino ?? 'areas');
    window.scrollTo(0,0);
  };
  const [soloAlertas, setSoloAlertas] = useState(false);
  const [mes, setMes] = useState(new URLSearchParams(location.search).get('mes')?.match(/^\d{4}-(0[1-9]|1[0-2])$/)?.[0] || (CIERRE_DEMO && !PRESENTACION ? '2026-12' : currentMonth()));


  const cargar = useCallback(async () => {
    setError(null); setAviso(null);
    try { if (user) setDatos(await cargarDatos(user)); }
    catch (e) { if (e instanceof DOMException && e.name==='AbortError') return; if (e instanceof ProcesosNoDisponible) setAviso(e.message); else setError((e as Error).message); }
  }, [user]);
  useEffect(() => {
    void cargar();
    if (DEMO_MODE) return;
    const refrescar = () => {
      if (document.visibilityState === 'visible' && !document.querySelector('[role="dialog"]')) void cargar();
    };
    const intervalo = window.setInterval(refrescar, 60000);
    document.addEventListener('visibilitychange', refrescar);
    return () => {
      window.clearInterval(intervalo);
      document.removeEventListener('visibilitychange', refrescar);
    };
  }, [cargar]);

  const meses = useMemo(() => (datos ? [...new Set([...mesesConDatos(datos, currentMonth()), ...mesesHasta(currentMonth(), 13), mes])].sort().reverse() : [currentMonth()]), [datos, mes]);
  const indicadores = useMemo(() => (datos ? calcularIndicadores(datos, mes, todayIso()) : []), [datos, mes]);
  const avisos = datos ? pendientes(datos, todayIso()).filter((a) => esAdmin || a.fila.responsable_id === user?.id) : [];
  const mensajes = useSeguimiento();
  const totalAvisos = avisos.length + mensajes.filter(m=>!m.atendido && m.destinatario===user?.id).length;
  const opciones = esAdmin ? [...secciones] : secciones.slice(0, 3);
  opciones.splice(1, 0, { id: 'objetivos', texto: 'Objetivos', icono: Target });
  const conAreas=DEMO_MODE || (!!user && (esAdmin || [3,4].includes(user.id)));
  if(conAreas) opciones.unshift({id:'areas', texto:'Áreas y costos', icono:LayoutDashboard});
  const vista = opciones.find((opcion) => opcion.id === pestana)?.id ?? 'registro';
  return (
    <div className="mx-auto max-w-[1240px] px-4 py-5 sm:px-6 lg:px-10 lg:py-8" data-testid="procesos">
      <PageHeader title="Procesos y calidad" subtitle={undefined}
        actions={vista !== 'areas' && vista !== 'objetivos' && vista !== 'avisos' && (vista !== 'archivos' || !esAdmin) && <MonthSelect id="procesos-mes" label="Mes de seguimiento" value={mes} months={meses} onChange={setMes} className="flex items-center gap-2 [&>label]:sr-only" />} />
      {error && <ErrorBanner message={error} onRetry={() => void cargar()} />}
      {aviso && <Card className="mb-4"><p className="bb-body text-sm text-ink-soft">{aviso}</p></Card>}
      {!datos && !error && !aviso && <Cargando />}
      {datos && vista==='areas' && user && <Suspense fallback={<Cargando/>}>
        <PanelAreas usuario={user.id} pendientes={totalAvisos} persona={user.email.split('@')[0].replace(/^./,s=>s.toUpperCase())} gerente={esAdmin} mes={mes} meses={meses} cambiarMes={setMes} ir={setPestana} navegarA={navegar} inicial={vistaAreas} formatos={datos} indicadores={indicadores} seguimiento={datos.seguimiento} recargar={()=>void cargar()}/>
      </Suspense>}
      {datos && vista!=='areas' && (
        <>
          {conAreas && ['objetivos','avisos'].includes(vista) ? <NavProcesos actual={vista==='objetivos'?'Objetivos':'Pendientes'} gerente={esAdmin} avisos={totalAvisos} ir={navegar}/> :
          <nav aria-label="Secciones de procesos" className="mb-6 flex flex-wrap gap-1 border-b border-line pb-2">
            {opciones.map(({ id, texto, icono: Icono }) => (
              <button key={id} type="button" aria-current={vista === id ? 'page' : undefined}
                onClick={() => setPestana(id)}
                className={`inline-flex min-h-10 items-center gap-1.5 rounded-lg px-2 text-sm sm:px-3 ${vista === id ? 'bg-ink font-medium text-paper' : 'text-ink-soft hover:bg-paper hover:text-ink'}`}>
                <Icono size={16} aria-hidden />{texto}
                {id === 'avisos' && totalAvisos > 0 && ' '}{id === 'avisos' && totalAvisos > 0 && <span className="rounded-full bg-alerta-bg px-1.5 text-xs text-alerta">{totalAvisos}</span>}
              </button>
            ))}
            {!DEMO_MODE && vista==='objetivos' && <button className="ml-auto text-sm underline" onClick={()=>void cargar()}>Actualizar datos</button>}
          </nav>}
          {user && (vista === 'objetivos'
            ? <Metas usuario={user.id} gerente={esAdmin} indicadores={indicadores} alCambiar={plan=>setDatos(prev=>prev && {...prev,plan})} />
            : ['registro','equipo','tablero','avisos'].includes(vista) && <ResumenMetas usuario={user.id} gerente={esAdmin} abrir={() => setPestana('objetivos')} />)}
          {esAdmin && ['registro','equipo','tablero'].includes(vista) &&
            <BalanceObjetivos mes={mes} resumen={indicadores.find(i=>i.cod==='E.01.I01')?.resumen}/>}
          {['registro', 'archivos', 'equipo'].includes(vista) && (
            <MiTrabajo ir={setPestana} cambiarMes={setMes} key={vista + mes + user?.id} vista={vista} datos={datos} indicadores={indicadores} mes={mes} esAdmin={esAdmin} recargar={() => void cargar()} />
          )}
          {vista === 'avisos' && <Recordatorios datos={datos} esAdmin={esAdmin} recargar={() => void cargar()} />}
          {esAdmin && vista === 'tablero' && <>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 text-sm">
              <button type="button" className="underline" onClick={() => setSoloAlertas(!soloAlertas)}>
                {soloAlertas ? 'Ver todos los procesos' : 'Ver solo incumplidos y alertas'}
              </button>
              <a className="inline-flex items-center gap-1 text-ink-soft" href="https://procesos.blackbeltcorp.com" target="_blank" rel="noreferrer">Portafolio de procesos <ExternalLink size={14} aria-hidden /></a>
            </div>
            {soloAlertas ? <Incumplidos indicadores={indicadores} /> :
              <Tablero indicadores={indicadores} datos={datos} mes={mes} esAdmin={esAdmin} recargar={() => void cargar()} />}
          </>}
          {esAdmin && vista === 'revision' && user && <RevisionMensual indicadores={indicadores} key={mes} datos={datos} mes={mes} usuario={user} esAdmin={esAdmin} recargar={() => void cargar()} />}
          {esAdmin && vista === 'historial' && <Historial datos={datos} mes={mes} hoy={todayIso()} />}
        </>
      )}
    </div>
  );
}
