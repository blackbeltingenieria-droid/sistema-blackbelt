// Historial total por área: una tarjeta por área con sus meses en barras. Tocar una barra abre ese mes; tocar «Ver detalle», sus resultados.
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { ArrowRight, Check, CircleCheck, Clock, Minus, Target, TrendingDown, TrendingUp, TriangleAlert, Wallet, X, type LucideIcon } from 'lucide-react';
import { KpiCard } from '../../../components/ui/KpiCard';
import { Cara, Monto, Vacio } from '../../../components/ui/visual';
import { monthLabel } from '../../../lib/format';
import type { DbBudget } from '../../../types/database';
import type { Area } from '../../catalogs/types';
import { Chip } from '../../equipo/componentes/comun';
import type { EnrichedMovement } from '../../movements/types';
import { NOMBRES } from '../domain/mapa';
import { desdeElPrimero, historiaArea, resultados, tendencia, totales, type DatosMes, type MesArea, type Nivel } from './historia';
import { numero, soles, type Encargo } from './modelo';

type Medida = 'avance' | 'costo' | 'horas';
const MEDIDAS: [Medida, string][] = [['avance', 'Metas'], ['costo', 'Costo'], ['horas', 'Horas']];
const NIVEL: Record<Nivel, { texto: string; icono: LucideIcon }> = { bien: { texto: 'Bien', icono: Check }, regular: { texto: 'Regular', icono: Minus }, bajo: { texto: 'Bajo', icono: X }, sin_dato: { texto: 'Sin registro', icono: Clock } };
const corto = (mes: string) => monthLabel(mes).slice(0, 3).toLowerCase();
const breve = (n: number) => (n >= 1000 ? `${(n / 1000).toLocaleString('es-PE', { maximumFractionDigits: 1 })}k` : String(Math.round(n)));

export interface Grupo { area: Area; ids: number[]; esSuya: (t: Encargo) => boolean; estilo: CSSProperties; dibujo: string }
interface Props { grupos: Grupo[]; meses: string[]; cargar: (mes: string) => Promise<DatosMes>; movimientos: EnrichedMovement[]; presupuestos: DbBudget[]; hoy: string; abrirMes: (area: string, mes: string) => void }

function Barras({ historia, medida, max, elegir }: { historia: MesArea[]; medida: Medida; max: number; elegir: (mes: string) => void }) {
  const caja = useRef<HTMLDivElement>(null);
  useEffect(() => { if (caja.current) caja.current.scrollLeft = caja.current.scrollWidth; }, [historia.length]);
  return <div className="hi-barras" ref={caja} role="group" aria-label="Elegir mes">{historia.map((m) => {
    const v = medida === 'avance' ? m.avance : m[medida]; const N = NIVEL[m.nivel]; const texto = v === null ? '–' : medida === 'avance' ? `${Math.round(v)}%` : breve(v);
    const completo = v === null ? 'sin registro' : medida === 'avance' ? `${Math.round(v)} % de avance, ${N.texto.toLowerCase()}` : medida === 'costo' ? soles(v) : `${numero(v)} horas`;
    return <button type="button" key={m.mes} title={`${monthLabel(m.mes)}: ${completo}`} onClick={() => elegir(m.mes)}>
      <b>{texto}</b><span className="riel" aria-hidden>{!!v && <i className={`${medida === 'avance' ? m.nivel : 'neutro'}${m.enCurso ? ' curso' : ''}`} style={{ height: `${Math.max(6, Math.min(100, (100 * v) / max))}%` }}>{medida === 'avance' && <N.icono size={16} strokeWidth={3} />}</i>}</span>
      <span>{corto(m.mes)}</span><span className="sr-only">, {monthLabel(m.mes)}: {completo}{m.enCurso ? ', mes en curso' : ''}</span></button>;
  })}</div>;
}

function Frase({ historia }: { historia: MesArea[] }) {
  const t = tendencia(historia); if (!t) return historia.some((m) => m.total) ? <Chip icono={Clock}>Aún sin comparación</Chip> : <Chip icono={Target}>Metas sin definir</Chip>;
  if (t.sentido === 'igual') return <Chip icono={Minus}>Se mantiene en {Math.round(t.a.avance!)} %</Chip>;
  return <Chip tono={t.sentido === 'mejora' ? 'ok' : 'peligro'} icono={t.sentido === 'mejora' ? TrendingUp : TrendingDown}>{t.sentido === 'mejora' ? 'Mejoró' : 'Bajó'} de {Math.round(t.de.avance!)} a {Math.round(t.a.avance!)} %</Chip>;
}

export function HistorialAreas({ grupos, meses, cargar, movimientos, presupuestos, hoy, abrirMes }: Props) {
  const [elegida, medir] = useState<Medida>(); const [abierta, abrir] = useState(''); const [datos, poner] = useState<DatosMes[]>(); const [error, fallo] = useState(false); const [intento, reintentar] = useState(0);
  const pedir = useRef(cargar); pedir.current = cargar; const lista = meses.join();
  useEffect(() => { let vigente = true; fallo(false); Promise.all(lista.split(',').map((m) => pedir.current(m))).then((d) => { if (vigente) poner(d); }).catch(() => { if (vigente) fallo(true); }); return () => { vigente = false; }; }, [lista, intento]);
  const visibles = useMemo(() => { if (!datos) return []; const conCosto = new Set(movimientos.filter((m) => m.record_type === 'COSTO_RECONOCIDO').map((m) => m.mes)); const orden = desdeElPrimero(datos.map((d) => d.mes), (mes) => conCosto.has(mes) || !!datos.find((d) => d.mes === mes)?.registros.length); return orden.map((mes) => datos.find((d) => d.mes === mes)!); }, [datos, movimientos]);
  if (error) return <div role="alert" className="panel">No se pudo leer el historial. <button type="button" className="enlace" onClick={() => reintentar(intento + 1)}>Reintentar</button></div>;
  if (!datos) return <p>Cargando el historial…</p>;
  if (!visibles.length) return <Vacio de="semana" titulo="Todavía no hay historial" />;
  const filas = grupos.map((g) => ({ g, historia: historiaArea(visibles, g.esSuya, g.ids, movimientos, presupuestos, hoy) }));
  // Sin metas ni semanas registradas, lo único con historia es el costo.
  const medida = elegida ?? (filas.some((f) => f.historia.some((m) => m.avance !== null)) ? 'avance' : 'costo');
  const max = medida === 'avance' ? 100 : Math.max(1, ...filas.flatMap((f) => f.historia.map((m) => m[medida]))); const t = totales(filas.flatMap((f) => f.historia)); const una = filas.find((f) => f.g.area.code === abierta);
  return <>
    <div className="fila"><h2>{una ? una.g.area.name : '¿Cómo ha ido cada área?'}</h2>
      <div className="bt-tabs" role="group" aria-label="Qué comparar">{MEDIDAS.map(([m, texto]) => <button type="button" key={m} aria-pressed={medida === m} onClick={() => medir(m)}>{texto}</button>)}</div></div>
    {medida === 'avance' && <p className="hi-leyenda">{(['bien', 'regular', 'bajo'] as const).map((n) => { const I = NIVEL[n].icono; return <span key={n}><i className={n}><I size={14} strokeWidth={3} aria-hidden /></i>{NIVEL[n].texto}</span>; })}<span><i className="curso" />Mes en curso</span></p>}
    {una ? <Detalle fila={una} datos={visibles} medida={medida} max={max} volver={() => abrir('')} abrirMes={abrirMes} /> : <>
      <div className="ar-areas">{filas.map(({ g, historia }) => { const s = totales(historia); return <article className="ar-area hi-area" key={g.area.code} style={g.estilo} aria-label={g.area.name}>
        <div className="tapa"><div><h3>{g.area.name}</h3><Frase historia={historia} /></div><img src={g.dibujo} alt="" /></div>
        <Barras historia={historia} medida={medida} max={max} elegir={(m) => abrirMes(g.area.code, m)} />
        <dl><div><dt>Metas</dt><dd>{s.total ? `${s.cumplidas} de ${s.total}` : '–'}</dd></div><div><dt>Costo</dt><dd><Monto valor={s.costo} /></dd></div><div><dt>Horas</dt><dd>{numero(s.horas)}</dd></div></dl>
        <button type="button" className="pie" aria-label={`Ver detalle de ${g.area.name}`} onClick={() => { abrir(g.area.code); window.scrollTo(0, 0); }}>Ver detalle<ArrowRight size={20} aria-hidden /></button></article>; })}</div>
      <p className="hi-total"><b>Desde {monthLabel(visibles[0].mes).toLowerCase()}:</b> {t.total > 0 && `${t.cumplidas} metas cumplidas, `}{soles(t.costo)} de costo y {numero(t.horas)} horas.</p>
    </>}
  </>;
}

function Detalle({ fila: { g, historia }, datos, medida, max, volver, abrirMes }: { fila: { g: Grupo; historia: MesArea[] }; datos: DatosMes[]; medida: Medida; max: number; volver: () => void; abrirMes: Props['abrirMes'] }) {
  const s = totales(historia); const filas = resultados(datos, g.esSuya); const presupuesto = historia.reduce((x, m) => x + m.presupuesto, 0);
  return <>
    <header className="ar-cabeza" style={g.estilo}><img src={g.dibujo} alt="" /><div><Frase historia={historia} /></div><button type="button" className="linea" onClick={volver}>Todas las áreas</button></header>
    <div className="ar-kpis"><KpiCard icono={Target} tono="verde" label="Metas cumplidas" value={s.total ? `${s.cumplidas} de ${s.total}` : 'Sin definir'} /><KpiCard icono={Wallet} tono="dorado" label="Costo total" value={soles(s.costo)} />
      <KpiCard icono={TriangleAlert} tono="rojo" label="Presupuesto usado" value={presupuesto ? `${Math.round((100 * s.costo) / presupuesto)} %` : 'Sin definir'} /><KpiCard icono={Clock} tono="azul" label="Horas trabajadas" value={`${numero(s.horas)} h`} /></div>
    <section className="eq-panel hi-grande" aria-label="Mes a mes"><Barras historia={historia} medida={medida} max={max} elegir={(m) => abrirMes(g.area.code, m)} /></section>
    <section className="eq-panel"><h3>Qué se logró</h3><ul className="hi-logros">{filas.map(({ tarea, porMes, total }) => <li key={tarea.id}>
      <span className="que"><Cara nombre={tarea.persona} /><span><b>{NOMBRES[tarea.codigo]}</b><small>{tarea.resultado}</small></span></span><strong>{numero(total)}</strong>
      <span className="meses">{porMes.map((m) => { const listo = m.cantidad !== null && m.meta > 0 && m.cantidad >= m.meta; return <span key={m.mes} className={listo ? 'listo' : ''} aria-label={`${monthLabel(m.mes)}: ${m.cantidad === null ? 'sin registro' : `${m.cantidad}${m.meta ? ` de ${m.meta}` : ''}${listo ? ', meta cumplida' : ''}`}`} role="img"><small>{corto(m.mes)}</small><b>{m.cantidad ?? '–'}</b>{listo ? <CircleCheck size={16} aria-hidden /> : <span className="hueco" />}</span>; })}</span>
    </li>)}</ul></section>
  </>;
}
