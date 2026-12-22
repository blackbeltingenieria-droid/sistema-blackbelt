// features/equipo/componentes/Empresa.tsx — cómo va la empresa: entra, sale, queda y qué falta decidir. Lo usan el Inicio de la demo y el de producción.
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDownLeft, ArrowUpRight, ChevronLeft, ChevronRight, PiggyBank, TrendingDown, TrendingUp, type LucideIcon } from 'lucide-react';
import { Monto } from '../../../components/ui/visual';
import { addMonths } from '../../../lib/autofill';
import { monthLabel } from '../../../lib/format';
import type { EnrichedMovement } from '../../movements/types';
import { soles } from '../../procesos/areas/modelo';
import { corteAnterior, mesesDesdeInicio, mesesHasta, resumenMes, resumenTotal, variacion, type MesEmpresa } from '../dominio/empresa';
import { Chip, Hecho, Panel, pct } from './comun';

export interface Asunto { id: string; orden: number; icono: LucideIcon; titulo: string; detalle: string; a: string }
const mesCorto = (m: string) => monthLabel(m).slice(0, 3).toLowerCase();
const ancho = (v: number, max: number) => ({ '--v': `${max ? Math.max(v ? 2 : 0, (100 * v) / max) : 0}%` }) as CSSProperties;

/** Subir es bueno en ingresos y ganancia, pero no en egresos: el color acompaña el sentido y el texto lo dice. */
function Cambio({ v, bueno, que }: { v: number | null; bueno: 'sube' | 'baja'; que: string }) {
  if (v === null) return <small>Aún sin comparación</small>;
  const n = Math.round(v); if (!n) return <small>Igual que en {que}</small>;
  const I = n > 0 ? TrendingUp : TrendingDown;
  return <span className={`em-cambio ${(n > 0) === (bueno === 'sube') ? 'bien' : 'mal'}`}><I size={18} aria-hidden />{Math.abs(n)} % {n > 0 ? 'más' : 'menos'} que en {que}</span>;
}

function Meses({ lista, elegido, elegir }: { lista: MesEmpresa[]; elegido: string; elegir: (m: string) => void }) {
  const caja = useRef<HTMLDivElement>(null); const nombre = (x: string) => (lista.length > 12 ? `${mesCorto(x)} ${x.slice(2, 4)}` : mesCorto(x));
  // Con muchos meses se desliza: se empieza por los más recientes.
  useEffect(() => { if (caja.current) caja.current.scrollLeft = caja.current.scrollWidth; }, [lista.length]);
  const max = Math.max(1, ...lista.flatMap((m) => [m.ingresos, m.egresos]));
  return <>
    <p className="em-leyenda"><span><i className="entra" />Ingresos</span><span><i className="sale" />Egresos</span></p>
    <div ref={caja} className={`em-meses${lista.length > 6 ? ' larga' : ''}`} style={{ '--n': lista.length } as CSSProperties} role="group" aria-label="Elegir mes">{lista.map((m) => <button type="button" key={m.mes} aria-pressed={m.mes === elegido} onClick={() => elegir(m.mes)}
      aria-label={`${nombre(m.mes)}, ${monthLabel(m.mes)}: ingresos ${soles(m.ingresos)}, egresos ${soles(m.egresos)}, ${m.ganancia < 0 ? 'pérdida' : 'ganancia'} ${soles(Math.abs(m.ganancia))}`}>
      <span className="barras" aria-hidden><i className="entra" style={ancho(m.ingresos, max)} /><i className="sale" style={ancho(m.egresos, max)} /></span>
      <b aria-hidden>{nombre(m.mes)}</b>
      <span className="globo" aria-hidden><b>{monthLabel(m.mes)}</b><span>Ingresos {soles(m.ingresos)}</span><span>Egresos {soles(m.egresos)}</span><span>{m.ganancia < 0 ? 'Pérdida' : 'Ganancia'} {soles(Math.abs(m.ganancia))}</span></span>
    </button>)}</div>
    <details><summary>Ver en tabla</summary><table className="eq-tabla"><thead><tr><th>Mes</th><th className="num">Ingresos</th><th className="num">Egresos</th><th className="num">Ganancia</th></tr></thead>
      <tbody>{[...lista].reverse().map((m) => <tr key={m.mes}><th scope="row">{monthLabel(m.mes)}</th><td className="num" data-t="Ingresos">{soles(m.ingresos)}</td><td className="num" data-t="Egresos">{soles(m.egresos)}</td><td className="num" data-t="Ganancia">{m.ganancia < 0 && '−'}{soles(Math.abs(m.ganancia))}</td></tr>)}</tbody></table></details>
  </>;
}


interface Props {
  movimientos: EnrichedMovement[]; hoy: string; areasDe: (mes: string) => { code: string; nombre: string; costo: number; uso: number | null }[]; asuntos: Asunto[];
  anillos: ReactNode; personal?: ReactNode; equipo?: ReactNode;
}
export function Empresa({ movimientos, hoy, areasDe, asuntos, anillos, personal, equipo }: Props) {
  const [todos, verTodos] = useState(false); const [elegido, elegirMes] = useState(''); const [vista, ver] = useState<'mes' | 'anio' | 'todo'>('mes'); const [anioElegido, elegirAnio] = useState('');
  const actual = hoy.slice(0, 7); const historia = mesesDesdeInicio(movimientos, actual);
  const mes = elegido && elegido < actual ? elegido : actual; const recientes = mesesHasta(actual, 6); const alDia = recientes.includes(mes);
  const anios = [...new Set(historia.map((x) => x.slice(0, 4)))]; const anio = anios.includes(anioElegido) ? anioElegido : actual.slice(0, 4); const varios = vista !== 'mes';
  const meses = vista === 'todo' ? historia : vista === 'anio' ? historia.filter((x) => x.startsWith(anio)) : alDia ? recientes : mesesHasta(mes, 6);
  const porMes = meses.map((x) => resumenMes(movimientos, x)); const m = varios ? resumenTotal(porMes) : resumenMes(movimientos, mes); const antes = resumenMes(movimientos, mesesHasta(mes, 2)[0], corteAnterior(movimientos, mes, hoy)); const mayor = Math.max(m.ingresos, m.egresos);
  const delMes = areasDe(mes);
  const areas = (varios ? delMes.map((a) => ({ ...a, uso: null, costo: Math.round(meses.reduce((s, x) => s + 100 * areasDe(x).find((y) => y.code === a.code)!.costo, 0)) / 100 })) : delMes).sort((a, b) => b.costo - a.costo);
  const elegir = (x: string) => { ver('mes'); elegirMes(x); };
  const quedan = m.quedan === null ? null : Math.round(m.quedan);
  return <>
      <section className="em-empresa" aria-label="Cómo va la empresa">
        <div className="em-mes"><h2>{vista === 'anio' ? `Año ${anio}` : vista === 'todo' ? `Desde ${monthLabel(meses[0]).toLowerCase()}` : monthLabel(mes)}</h2><div className="eq-acciones">
          <div className="bt-tabs" role="group" aria-label="Período">{([['mes', 'Mes'], ['anio', 'Año'], ['todo', 'Todo el tiempo']] as const).map(([v, t]) => <button type="button" key={t} aria-pressed={vista === v} onClick={() => ver(v)}>{t}</button>)}</div>
          {vista === 'anio' && anios.length > 1 && <><button type="button" className="eq-btn" aria-label="Año anterior" disabled={anio <= anios[0]} onClick={() => elegirAnio(String(+anio - 1))}><ChevronLeft size={20} aria-hidden /></button>
          <button type="button" className="eq-btn" aria-label="Año siguiente" disabled={anio >= anios[anios.length - 1]} onClick={() => elegirAnio(String(+anio + 1))}><ChevronRight size={20} aria-hidden /></button></>}
          {!varios && <><button type="button" className="eq-btn" aria-label="Mes anterior" disabled={mes <= recientes[0] && mes <= historia[0]} onClick={() => elegirMes(mesesHasta(mes, 2)[0])}><ChevronLeft size={20} aria-hidden /></button>
          <button type="button" className="eq-btn" aria-label="Mes siguiente" disabled={mes === actual} onClick={() => elegirMes(addMonths(`${mes}-01`, 1).slice(0, 7))}><ChevronRight size={20} aria-hidden /></button></>}</div></div>
        <dl aria-live="polite">
          <div className="gana"><dt>{m.ganancia < 0 ? <><TrendingDown size={22} aria-hidden />Pérdida</> : <><PiggyBank size={22} aria-hidden />Ganancia</>}</dt><dd><Monto valor={m.ganancia} />
            <p>{quedan === null ? 'Todavía no hay ingresos validados.' : quedan < 0 ? <>Por cada S/ 100 que entran, salen <b>S/{'\u00a0'}{100 - quedan}</b></> : <>De cada S/ 100 que entran, quedan <b>S/{'\u00a0'}{quedan}</b></>}</p></dd></div>
          <div className="flujo"><dt><ArrowDownLeft size={22} className="entra" aria-hidden />Ingresos</dt><dd><Monto valor={m.ingresos} /><i className="barra entra" style={ancho(m.ingresos, mayor)} aria-hidden />{varios ? <small>{soles(m.ingresos / meses.length)} al mes en promedio</small> : <Cambio v={variacion(m.ingresos, antes.ingresos)} bueno="sube" que={mesCorto(antes.mes)} />}</dd></div>
          <div className="flujo"><dt><ArrowUpRight size={22} className="sale" aria-hidden />Egresos</dt><dd><Monto valor={m.egresos} /><i className="barra sale" style={ancho(m.egresos, mayor)} aria-hidden />{varios ? <small>{soles(m.egresos / meses.length)} al mes en promedio</small> : <Cambio v={variacion(m.egresos, antes.egresos)} bueno="baja" que={mesCorto(antes.mes)} />}</dd></div>
        </dl>
      </section>
      <div className="eq-dos-col">
        <Panel titulo={varios ? 'Mes a mes' : alDia ? 'Últimos 6 meses' : 'Seis meses'} accion={varios ? <Link className="eq-btn liso" to="/dashboard">Ver dashboard</Link> : <Link className="eq-btn liso" to="/results-cash">Ver resultados</Link>}><Meses lista={porMes} elegido={varios ? '' : mes} elegir={elegir} /></Panel>
        <Panel titulo="Por atender" id="decidir">{!asuntos.length ? <Hecho>No hay nada pendiente.</Hecho> : <>
          <ul className="em-asuntos">{(todos ? asuntos : asuntos.slice(0, 4)).map(({ id, icono: I, titulo, detalle, a }) => <li key={id}><Link to={a}><I size={22} aria-hidden /><span><b>{titulo}</b><small>{detalle}</small></span><ChevronRight size={20} aria-hidden /></Link></li>)}</ul>
          {asuntos.length > 4 && <button type="button" className="eq-btn liso" onClick={() => verTodos(!todos)}>{todos ? 'Ver menos' : `Ver ${asuntos.length - 4} más`}</button>}</>}</Panel>
      </div>
      {anillos}
      <div className="eq-dos-col">
        <Panel titulo="En qué se gasta" accion={<Link className="eq-btn liso" to="/procesos?vista=areas">Ver áreas</Link>}>
          <ul className="em-areas">{areas.map((a) => <li key={a.code}><div><b>{a.nombre}</b><Monto valor={a.costo} /></div><i className="barra sale" style={ancho(a.costo, areas[0].costo)} aria-hidden />
            <small>{m.egresos ? `${Math.round((100 * a.costo) / m.egresos)} % del gasto` : 'Sin gasto'}{a.uso !== null && a.uso >= 85 && <Chip tono={a.uso > 100 ? 'peligro' : 'alerta'}>{pct(a.uso)} de su presupuesto</Chip>}</small></li>)}</ul>
          {!varios && mes === actual && personal}
        </Panel>
        {equipo}
      </div>
  </>;
}
