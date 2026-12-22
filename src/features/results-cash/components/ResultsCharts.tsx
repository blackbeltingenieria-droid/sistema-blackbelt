// Pestaña «Gráficos»: cinco preguntas, cada una con su dibujo. Se carga con lazy() para no inflar la carga inicial.
import { useMemo, type CSSProperties } from 'react';
import { BarraDe, COLOR_SERIE, ListaBarras } from '../../../components/ui/visual';
import { formatPen } from '../../../lib/format';
import type { BusinessUnit, CostCategory } from '../../catalogs/types';
import { CATEGORY_SHORT } from '../../movements/domain/quick-entry';
import { buildWaterfall, expensesByCategory, unitBars, type UnitBarPoint, type WaterfallStep } from '../domain/presentation';
import type { MonthReport } from '../services/results-service';
import { CashChart } from './charts/CashChart';
import { TrendChart } from './charts/TrendChart';

type Trazar = (title: string, ids: number[]) => void;
interface Props { report: MonthReport; units: BusinessUnit[]; categories: CostCategory[]; onTrace: Trazar }

/** Una barra con su cifra; si tiene registros detrás, se toca para verlos. */
function Renglon({ nombre, monto, ids, titulo, children, onTrace, testId }: { nombre: string; monto: string; ids: number[]; titulo: string; children: React.ReactNode; onTrace: Trazar; testId?: string }) {
  const cuerpo = <><span className="n"><span>{nombre}</span><span data-testid={testId}>{monto}</span></span>{children}</>;
  return ids.length ? <button type="button" title="Ver los registros" onClick={() => onTrace(titulo, ids)}>{cuerpo}</button> : <div className="grid gap-[7px] px-2.5 py-2">{cuerpo}</div>;
}

function Unidades({ data, nombreDe, onTrace }: { data: UnitBarPoint[]; nombreDe: (c: string) => string; onTrace: Trazar }) {
  const max = Math.max(1, ...data.flatMap((d) => [d.income, d.costs]));
  const activas = data.filter((d) => d.income || d.costs).sort((a, b) => b.contribution - a.contribution);
  return <section className="pn"><h2>¿Qué unidad deja más?</h2>
    <p className="ley mb-3"><span><i style={{ background: COLOR_SERIE.entra }} />Ingresos</span><span><i style={{ background: COLOR_SERIE.sale }} />Costos</span></p>
    <ul className="grid gap-4" data-testid="chart-unit-bars">{!activas.length && <li className="text-ink-soft">Sin movimientos en este periodo.</li>}{activas.map((d) => { const n = nombreDe(d.unit); return <li key={d.unit}>
      <p className="flex justify-between gap-3 px-2.5"><b>{n}</b><b className={`whitespace-nowrap tabular-nums ${d.contribution < 0 ? 'text-peligro' : 'text-ok'}`}>{d.contribution < 0 ? '−' : '+'} {formatPen(Math.abs(d.contribution))}</b></p>
      {([['Ingresos', d.income, d.incomeIds, COLOR_SERIE.entra], ['Costos', d.costs, d.costIds, COLOR_SERIE.sale]] as const).map(([q, v, ids, color]) =>
        <button key={q} type="button" disabled={!ids.length} aria-label={`${q} de ${n}: ${formatPen(v)}. Ver los registros`} onClick={() => onTrace(`${q}: ${n}`, ids)}
          className="grid w-full grid-cols-[minmax(0,1fr)_6.5rem] items-center gap-3 rounded-lg px-2.5 min-h-[32px] enabled:hover:bg-canvas"><BarraDe valor={v} max={max} color={color} /><span className="text-right tabular-nums">{formatPen(v)}</span></button>)}</li>; })}</ul></section>;
}

const PASOS: Record<string, string> = { income: 'Ingresos', direct: 'Hacer los servicios', attributable: 'Gastos de cada unidad', corp: 'Gastos comunes' };
function Queda({ steps, onTrace }: { steps: WaterfallStep[]; onTrace: Trazar }) {
  const min = Math.min(0, ...steps.flatMap((s) => [s.start, s.end])); const ancho = Math.max(1, ...steps.flatMap((s) => [s.start, s.end])) - min;
  const pos = (n: number) => (100 * (n - min)) / ancho;
  return <section className="pn"><h2>De lo que entra, ¿cuánto queda?</h2>
    <div className="lb" data-testid="chart-waterfall">{steps.map((s) => {
      const fin = s.kind === 'result'; const nombre = fin ? (s.value < 0 ? 'Pérdida' : 'Ganancia') : PASOS[s.key] ?? s.label;
      const color = s.kind === 'income' ? COLOR_SERIE.entra : s.kind === 'cost' ? COLOR_SERIE.sale : s.value < 0 ? COLOR_SERIE.falta : COLOR_SERIE.entra;
      return <div key={s.key} className={fin ? 'border-t border-line pt-2 font-semibold' : ''}><Renglon nombre={nombre} monto={`${s.kind === 'cost' && s.value ? '− ' : ''}${formatPen(Math.abs(s.value))}`} ids={s.ids} titulo={nombre} onTrace={onTrace} testId={fin ? 'waterfall-result' : undefined}>
        <span className="bb-barra" aria-hidden><i style={{ marginLeft: `${pos(Math.min(s.start, s.end))}%`, '--v': `${(100 * Math.abs(s.end - s.start)) / ancho}%`, '--c': color } as CSSProperties} /></span></Renglon></div>; })}</div></section>;
}

export default function ResultsCharts({ report, units, categories, onTrace }: Props) {
  const nombres = useMemo(() => new Map<string, string>(units.map((u) => [u.code, u.name])), [units]);
  const gastos = useMemo(() => expensesByCategory(report.movements, report.months, new Map(categories.map((c) => [c.id, CATEGORY_SHORT[c.code] ?? c.name])), 6), [report, categories]);
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start" data-testid="results-charts">
      <div className="grid gap-5 min-w-0"><Queda steps={buildWaterfall(report.results)} onTrace={onTrace} />
        <TrendChart data={report.evolution} />
        <CashChart data={report.cashByMonth} onTrace={onTrace} /></div>
      <div className="grid gap-5 min-w-0"><Unidades data={unitBars(report.results)} nombreDe={(c) => nombres.get(c) ?? c} onTrace={onTrace} />
        <section className="pn"><h2>¿En qué se gasta?</h2><ListaBarras testId="chart-categories" color={COLOR_SERIE.sale} vacio="Sin gastos en este periodo."
          items={gastos.map((g) => ({ key: g.categoryId, name: g.name, amount: g.amount, ids: g.ids }))} onAbrir={(n, ids) => onTrace(`Gastos: ${n}`, ids)} /></section></div>
    </div>
  );
}
