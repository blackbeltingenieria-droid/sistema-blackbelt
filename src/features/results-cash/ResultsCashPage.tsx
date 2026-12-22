// features/results-cash/ResultsCashPage.tsx
// Resultados Modelo C (contribución, margen, resultado final) y caja de un mes, varios meses, un año o todo.
// Todo calculado desde movimientos VALIDADO + OK; cada cifra abre su trazabilidad.

import { lazy, Suspense, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, PiggyBank, TrendingDown, TrendingUp } from 'lucide-react';
import { ErrorBanner } from '../../components/ui/ErrorBanner';
import { KpiCard } from '../../components/ui/KpiCard';
import { PeriodPicker } from './components/PeriodPicker';
import type { Period } from './domain/period';
import { Pildora } from '../../components/ui/visual';
import { PageHeader } from '../../components/ui/PageHeader';
import { currentMonth, formatPen, monthRange } from '../../lib/format';
import { useMovementCatalogs } from '../movements/hooks/useMovementCatalogs';
import { TraceFigure } from '../movements/components/TraceFigure';
import { TraceModal } from '../movements/components/TraceModal';
import { CashSummary } from './components/CashSummary';
import { ReconciliationCard } from './components/ReconciliationCard';
import { ResultsByUnit } from './components/ResultsByUnit';
import { buildNarrative, pctChange } from './domain/presentation';
import { buildBusinessSummary } from './domain/summary';
import { buildBudgetStatus } from '../budgets-allocation/domain/budget-status';
import { BusinessSummaryView } from './components/BusinessSummaryView';
import { CATEGORY_SHORT } from '../movements/domain/quick-entry';
import { useMonthReport } from './hooks/useMonthReport';
import { setOpeningCash } from './services/results-service';

import { Cargando } from '../../components/ui/Cargando';

const ResultsCharts = lazy(() => import('./components/ResultsCharts'));

const REPARTO: Record<string, string> = { COMPLETO: 'Todo repartido', 'SIN REPARTIR': 'Sin repartir', 'REVISAR >100%': 'El reparto pasa de 100 %' };
type Tab = 'summary' | 'charts' | 'detail';

export function ResultsCashPage() {
  const [period, setPeriod] = useState<Period>({ kind: 'month', month: currentMonth() });
  const { report, loading, error, refetch } = useMonthReport(period);
  const isMonth = period.kind === 'month';
  const month = report?.mes ?? (period.kind === 'month' ? period.month : currentMonth());
  const { units, categories } = useMovementCatalogs();
  const [tab, setTab] = useState<Tab>('summary');
  const [trace, setTrace] = useState<{ title: string; ids: number[] } | null>(null);

  // Meses para elegir: desde el primer registro (o enero 2026) hasta hoy.
  const months = useMemo(() => {
    const first = report?.dataMonths[0] && report.dataMonths[0] < '2026-01' ? report.dataMonths[0] : '2026-01';
    const set = new Set(monthRange(first, currentMonth()));
    report?.dataMonths.forEach((m) => set.add(m));
    if (period.kind === 'month') set.add(period.month);
    return [...set].sort().reverse();
  }, [report, period]);

  const r = report?.results;
  const alloc = report?.allocation;

  return (
    <div className="min-h-screen bg-canvas">
      <div className="pg">
        <PageHeader title="Resultados y caja" />

        <div role="tablist" aria-label="Vista de resultados" className="bt-tabs mb-4">
          {([['summary', 'Resumen'], ['charts', 'Gráficos'], ['detail', 'Detalle']] as [Tab, string][]).map(([id, label]) => (
            <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)}>{label}</button>
          ))}
        </div>
        <div className="flex flex-col lg:flex-row lg:items-end gap-3 mb-5">
          <div className="lg:flex-1"><PeriodPicker value={period} months={months} onChange={setPeriod} /></div>
        </div>

        {error && <ErrorBanner message={error} onRetry={() => void refetch()} />}
        {loading && !report && <Cargando texto="Calculando" />}

        {report && r && (
          <>
            {tab !== 'summary' && report.pendingReview > 0 && (
              <Link to="/movements" className="bt mb-4" data-testid="pending-note"><Pildora tono="alerta">Por revisar</Pildora>{report.pendingReview} registro{report.pendingReview === 1 ? '' : 's'} sin contar<ArrowRight size={18} aria-hidden /></Link>
            )}

            {tab === 'charts' && (() => {
              const n = buildNarrative(r, report.previous); const gana = n.finalResult.value >= 0;
              const egresos = r.totals.income - n.finalResult.value; const antes = report.previous.totals.income - report.previous.totals.finalResult;
              return (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-5" data-testid="results-kpis">
                  <KpiCard icono={TrendingUp} tono="verde" label="Ingresos" value={formatPen(n.income.value)} delta={n.income.delta} />
                  <KpiCard icono={TrendingDown} tono="dorado" label="Egresos" value={formatPen(egresos)} delta={pctChange(egresos, antes)} deltaGood="down" />
                  <KpiCard icono={PiggyBank} tono="morado" label={gana ? 'Ganancia' : 'Pérdida'} value={formatPen(Math.abs(n.finalResult.value))} valueColor={gana ? '' : 'text-peligro'}
                    note={!r.totals.income ? 'Aún no hay ingresos.' : gana ? `De cada S/ 100 que entran, quedan S/ ${Math.round(r.totals.marginPct)}` : `Por cada S/ 100 que entran, salen S/ ${100 - Math.round(r.totals.marginPct)}`} />
                </div>
              );
            })()}

            {tab === 'summary' ? (
              <BusinessSummaryView
                mes={month}
                label={report.label}
                isMonth={isMonth}
                pendingReview={report.pendingReview}
                budget={!isMonth ? undefined : buildBudgetStatus({
                  mes: month, today: new Date().toISOString().slice(0, 10), budgets: report.budgets, movements: report.movements,
                  units, categories, categoryName: (c, id) => (c ? CATEGORY_SHORT[c.code] ?? c.name : String(id)),
                })}
                onTrace={(title, ids) => setTrace({ title, ids })}
                summary={buildBusinessSummary({
                  mes: month, results: r, previous: report.previous, cash: report.cash, movements: report.movements,
                  evolution: report.evolution,
                  projectsReceivable: report.projectsReceivable,
                  laborPending: report.laborPending,
                  laborOwedRegistered: report.laborOwedRegistered,
                  months: report.months,
                  previousLabel: report.previousLabel || undefined,
                  categoryNames: new Map(categories.map((c) => [c.id, CATEGORY_SHORT[c.code] ?? c.name])),
                  unitNames: new Map(units.map((u) => [u.code, u.name])),
                })}
              />
            ) : tab === 'charts' ? (
              <Suspense fallback={<p className="bb-body text-ink-soft text-center py-12 text-sm">Cargando gráficos…</p>}>
                <ResultsCharts report={report} units={units} categories={categories} onTrace={(title, ids) => setTrace({ title, ids })} />
              </Suspense>
            ) : (
              <>
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
                  <div className="grid gap-5 min-w-0">
                    <ResultsByUnit units={r.units} catalog={units} onTrace={(title, ids) => setTrace({ title, ids })} />
                    {(r.corpSharedExpense.amount > 0 || r.corpUnassigned > 0) && <section className="pn"><h2>Gastos comunes</h2>
                      <p className="flex justify-between gap-3"><span>Total</span><TraceFigure amount={r.corpSharedExpense.amount} ids={r.corpSharedExpense.ids} label="Gastos comunes" onOpen={(title, ids) => setTrace({ title, ids })} /></p>
                      <p className="flex justify-between gap-3 mt-1.5"><span>Falta repartir entre unidades</span><b className="tabular-nums" data-testid="corp-unassigned">{formatPen(r.corpUnassigned)}</b></p>
                      {isMonth && alloc && <div className="flex flex-wrap items-center gap-3 mt-3"><span data-testid="allocation-status"><Pildora tono={alloc.status === 'COMPLETO' ? 'ok' : alloc.status === 'REVISAR >100%' ? 'peligro' : 'alerta'}>{REPARTO[alloc.status] ?? 'Reparto incompleto'}</Pildora></span><Link to="/budgets" className="bt">Repartir</Link></div>}</section>}
                    <ReconciliationCard results={r} />
                  </div>
                  <CashSummary
                    cash={report.cash}
                    onTrace={(title, ids) => setTrace({ title, ids })}
                    onSaveOpening={async (v) => { await setOpeningCash(v); await refetch(); }}
                  />
                </div>
              </>
            )}
          </>
        )}
      </div>

      {trace && report && (
        <TraceModal title={trace.title} ids={trace.ids} movements={report.movements} onClose={() => setTrace(null)} />
      )}
    </div>
  );
}
