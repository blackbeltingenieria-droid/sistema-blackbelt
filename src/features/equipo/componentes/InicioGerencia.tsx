// features/equipo/componentes/InicioGerencia.tsx — de un vistazo: cuánto entra, cuánto sale, cuánto queda y qué hay que decidir.
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDownLeft, ArrowUpRight, CalendarClock, ChevronLeft, ChevronRight, FolderClock, Handshake, PiggyBank, PencilLine, Receipt, TrendingDown, TrendingUp, UserRoundX, Wallet, type LucideIcon } from 'lucide-react';
import { Anillo, Cara, Monto } from '../../../components/ui/visual';
import { addDays, addMonths } from '../../../lib/autofill';
import { monthLabel } from '../../../lib/format';
import { soles } from '../../procesos/areas/modelo';
import { resumenMensual } from '../../procesos/domain/avance';
import { objetivos } from '../../procesos/services/plan-demo';
import { corteAnterior, mesesDesdeInicio, mesesHasta, resumenMes, resumenTotal, variacion, type MesEmpresa } from '../dominio/empresa';
import { actividadesActivas, sinRegistro, situacion, vencida } from '../dominio/indicadores';
import { accesoVigente } from '../dominio/permisos';
import { useGerencia } from './useGerencia';
import { Chip, Dato, dia, diasHasta, Hecho, horas, Pagina, Panel, pct, plural, primerNombre, useYo, nombreDe } from './comun';

interface Asunto { id: string; orden: number; icono: LucideIcon; titulo: string; detalle: string; a: string }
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

export function InicioGerencia() {
  const { yo, e, hoy } = useYo(); const { calculo: c, areasDe, movimientos, error, refrescar } = useGerencia(); const [todos, verTodos] = useState(false); const [elegido, elegirMes] = useState(''); const [vista, ver] = useState<'mes' | 'anio' | 'todo'>('mes'); const [anioElegido, elegirAnio] = useState('');
  const actual = hoy.slice(0, 7); const historia = mesesDesdeInicio(movimientos, actual);
  const mes = elegido && elegido < actual ? elegido : actual; const recientes = mesesHasta(actual, 6); const alDia = recientes.includes(mes);
  const anios = [...new Set(historia.map((x) => x.slice(0, 4)))]; const anio = anios.includes(anioElegido) ? anioElegido : actual.slice(0, 4); const varios = vista !== 'mes';
  const meses = vista === 'todo' ? historia : vista === 'anio' ? historia.filter((x) => x.startsWith(anio)) : alDia ? recientes : mesesHasta(mes, 6);
  const semana = { inicio: addDays(hoy, -7), fin: hoy };
  const activos = e.proyectos.filter((p) => p.estado === 'activo'); const atrasados = activos.filter((p) => situacion(e, p, hoy) === 'atrasado');

  const asuntos: Asunto[] = [];
  if (c?.decidir.length) asuntos.push({ id: 'gastos', orden: 1, icono: Receipt, titulo: plural(c.decidir.length, 'gasto por validar', 'gastos por validar'), detalle: soles(c.datos.importePorValidar), a: '/movements' });
  c?.areas.filter((a) => a.uso !== null && a.uso >= 85).forEach((a) => asuntos.push({ id: `pre${a.code}`, orden: a.uso! > 100 ? 1.5 : 4, icono: Wallet, titulo: a.nombre, detalle: `${a.uso! > 100 ? 'Pasó su presupuesto' : 'Presupuesto casi agotado'}: ${pct(a.uso)}`, a: '/budgets' }));
  atrasados.map((p) => ({ p, n: e.actividades.filter((a) => a.proyectoId === p.id && vencida(a, hoy)).length })).sort((x, y) => y.n - x.n)
    .forEach(({ p }) => asuntos.push({ id: `p${p.id}`, orden: 2, icono: FolderClock, titulo: p.nombre, detalle: 'Proyecto atrasado', a: `/investigacion/${p.id}` }));
  const acuerdos = e.acuerdos.filter((a) => !a.cumplido && a.limite < hoy);
  if (acuerdos.length) asuntos.push({ id: 'acuerdos', orden: 3, icono: Handshake, titulo: plural(acuerdos.length, 'acuerdo vencido', 'acuerdos vencidos'), detalle: [...new Set(acuerdos.map((a) => primerNombre(nombreDe(e, a.responsableId))))].join(', '), a: '/reuniones#acuerdos' });
  // Antes del jueves todavía es pronto para llamar la atención por la semana en curso.
  const faltan = sinRegistro(e, new Date(hoy).getUTCDay() >= 4 ? hoy : addDays(hoy, -7));
  if (faltan.length) asuntos.push({ id: 'faltan', orden: 5, icono: UserRoundX, titulo: 'No registraron horas', detalle: faltan.map((p) => primerNombre(p.nombre)).join(', '), a: '/colaboradores' });
  if (c?.sinSemana.size) asuntos.push({ id: 'semana', orden: 6, icono: PencilLine, titulo: 'Semana pasada sin registrar', detalle: [...c.sinSemana].map(([n, l]) => `${n} (${l.length})`).join(', '), a: '/procesos?vista=actividades' });
  const porVencer = e.personas.filter((p) => accesoVigente(p, hoy) && p.fin && diasHasta(p.fin, hoy) <= 14);
  if (porVencer.length) asuntos.push({ id: 'fin', orden: 7, icono: CalendarClock, titulo: 'Termina su período', detalle: `${porVencer.map((p) => primerNombre(p.nombre)).join(', ')}, ${dia(porVencer[0].fin!)}`, a: `/colaboradores/${porVencer[0].id}` });
  asuntos.sort((a, b) => a.orden - b.orden);

  const equipo = e.personas.filter((p) => accesoVigente(p, hoy) && actividadesActivas(e).some((a) => a.asignadoId === p.id));
  const porMes = meses.map((x) => resumenMes(movimientos, x)); const m = varios ? resumenTotal(porMes) : resumenMes(movimientos, mes); const antes = resumenMes(movimientos, mesesHasta(mes, 2)[0], corteAnterior(movimientos, mes, hoy)); const mayor = Math.max(m.ingresos, m.egresos);
  const delMes = areasDe(mes);
  const areas = (varios ? delMes.map((a) => ({ ...a, uso: null, costo: Math.round(meses.reduce((s, x) => s + 100 * areasDe(x).find((y) => y.code === a.code)!.costo, 0)) / 100 })) : delMes).sort((a, b) => b.costo - a.costo);
  const elegir = (x: string) => { ver('mes'); elegirMes(x); };
  const plan = resumenMensual(objetivos, actual);
  const quedan = m.quedan === null ? null : Math.round(m.quedan);

  return <Pagina titulo={`Hola, ${primerNombre(yo.nombre)}`} bajada={dia(hoy)} acciones={asuntos.length ? <a className="eq-btn" href="#decidir">{asuntos.length} por atender</a> : undefined}>
    {error && <p role="alert" className="eq-error">{error} <button type="button" className="eq-btn" onClick={refrescar}>Reintentar</button></p>}
    {!c ? !error && <p className="eq-vacio" role="status">Calculando…</p> : <>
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
      <nav className="em-anillos" aria-label="Avance de este mes">
        <Link to="/budgets"><Anillo valor={c.uso} nombre="Presupuesto usado" /><span><b>Presupuesto usado</b><small>{c.uso === null ? 'Sin definir' : `este mes, de ${soles(c.presupuesto)}`}</small></span></Link>
        <Link to="/procesos?vista=objetivos"><Anillo valor={plan.cumplimiento} nombre="Objetivos cumplidos">{plan.cumplidos}/{plan.total}</Anillo><span><b>Objetivos cumplidos</b><small>este mes</small></span></Link>
        <Link to="/investigacion"><Anillo valor={activos.length ? (100 * (activos.length - atrasados.length)) / activos.length : null} nombre="Proyectos a tiempo">{activos.length - atrasados.length}/{activos.length}</Anillo><span><b>Proyectos a tiempo</b><small>{plural(atrasados.length, 'atrasado', 'atrasados')}</small></span></Link>
      </nav>
      <div className="eq-dos-col">
        <Panel titulo="En qué se gasta" accion={<Link className="eq-btn liso" to="/procesos?vista=areas">Ver áreas</Link>}>
          <ul className="em-areas">{areas.map((a) => <li key={a.code}><div><b>{a.nombre}</b><Monto valor={a.costo} /></div><i className="barra sale" style={ancho(a.costo, areas[0].costo)} aria-hidden />
            <small>{m.egresos ? `${Math.round((100 * a.costo) / m.egresos)} % del gasto` : 'Sin gasto'}{a.uso !== null && a.uso >= 85 && <Chip tono={a.uso > 100 ? 'peligro' : 'alerta'}>{pct(a.uso)} de su presupuesto</Chip>}</small></li>)}</ul>
          {!varios && mes === actual && <details><summary>Costo del personal</summary>
            <dl className="eq-datos"><Dato nombre="Personal pagado" texto>{soles(c.conciliacion.planilla)}</Dato><Dato nombre="Otros gastos" texto>{soles(c.conciliacion.otrosGastos)}</Dato><Dato nombre="Total en Finanzas" texto>{soles(c.conciliacion.contable)}</Dato><Dato nombre="Horas valorizadas" texto>{soles(c.conciliacion.valorizado)}</Dato></dl>
            <p className="eq-suave">Las horas valorizadas reparten el costo entre procesos; no se suman al total.</p></details>}
        </Panel>
        <Panel titulo="Equipo" accion={<Link className="eq-btn liso" to="/colaboradores">Ver todos</Link>}><ul className="em-equipo">{equipo.map((p) => {
          const h = e.registros.filter((r) => r.personaId === p.id && r.fecha >= semana.inicio && r.fecha <= semana.fin).reduce((s, r) => s + r.horas, 0); const suyas = actividadesActivas(e).filter((a) => a.asignadoId === p.id);
          const v = suyas.filter((a) => vencida(a, hoy)).length; const o = suyas.filter((a) => a.estado === 'observado').length;
          return <li key={p.id}><Link to={`/colaboradores/${p.id}`}><Cara nombre={p.nombre} /><span><b>{p.nombre.split(' ').slice(0, 2).join(' ')}</b><small>{h ? `${horas(h)} en 7 días` : plural(suyas.length, 'actividad', 'actividades')}</small></span>{v ? <Chip tono="peligro">{plural(v, 'vencida', 'vencidas')}</Chip> : o ? <Chip tono="alerta">{o} por corregir</Chip> : h ? <Chip tono="ok">Al día</Chip> : <Chip>Sin horas</Chip>}</Link></li>;
        })}</ul></Panel>
      </div>
    </>}
  </Pagina>;
}
