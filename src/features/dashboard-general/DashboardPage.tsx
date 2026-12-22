// features/dashboard-general/DashboardPage.tsx
// Dashboard general: «Todo el tiempo» (la empresa desde el inicio), «Año» o «Mes» (cifras del mes, unidades y herramientas). Todo se deriva de movimientos VALIDADO + OK y es trazable hasta su movement_id.

import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ErrorBanner } from '../../components/ui/ErrorBanner';
import { MonthSelect } from '../../components/ui/MonthSelect';
import { currentMonth, formatPen, monthLabel, monthRange } from '../../lib/format';
import { TraceModal } from '../movements/components/TraceModal';
import type { EnrichedMovement } from '../movements/types';
import { CompanyOverview } from './components/CompanyOverview';
import { TarjetaCifra } from './components/Tablero';
import { PageHeader } from '../../components/ui/PageHeader';
import { Vacio, Veredicto } from '../../components/ui/visual';
import { ArrowDownUp, Building2, HandCoins, PiggyBank, TrendingDown, TrendingUp, Wallet } from 'lucide-react';
import { ToolRankingCard } from './components/ToolRankingCard';
import { UnitComparison } from './components/UnitComparison';
import { useDashboardData } from './hooks/useDashboardData';
import { Cargando } from '../../components/ui/Cargando';

export function DashboardPage() {
  const [view, setView] = useState<'all' | 'year' | 'month'>('all');
  const [year, setYear] = useState(currentMonth().slice(0, 4));
  const [month, setMonth] = useState(currentMonth());
  const { data, loading, error, refetch } = useDashboardData(month);
  const [trace, setTrace] = useState<{ title: string; ids: number[]; movements?: EnrichedMovement[] } | null>(null);

  const months = useMemo(() => {
    const set = new Set(monthRange('2026-01', currentMonth()));
    data?.report.movements.forEach((m) => m.mes && set.add(m.mes));
    set.add(month);
    return [...set].sort().reverse();
  }, [data, month]);

  const r = data?.report.results;
  const cash = data?.report.cash;

  return (
    <div className="min-h-screen bg-canvas">
      <div className="pg">
        <PageHeader title="Dashboard general" actions={
          <div role="tablist" aria-label="Qué ver" className="bt-tabs">
            {([['month', 'Mes'], ['year', 'Año'], ['all', 'Todo el tiempo']] as const).map(([id, label]) => (
              <button type="button" key={id} role="tab" aria-selected={view === id} data-testid={`dash-view-${id}`} onClick={() => setView(id)}>{label}</button>
            ))}
          </div>} />
        {view === 'year' && <div className="w-full sm:w-64 mb-5"><label htmlFor="dash-year" className="bb-label">Año</label>
          <select id="dash-year" className="bb-input !bg-paper" value={year} onChange={(e) => setYear(e.target.value)}>{[...new Set(months.map((m) => m.slice(0, 4)))].map((y) => <option key={y}>{y}</option>)}</select></div>}
        {view !== 'month' ? (
          <CompanyOverview year={view === 'year' ? year : undefined} onTrace={(title, ids, report) => setTrace({ title, ids, movements: report.movements })} />
        ) : (
          <div className="grid gap-5">
            <div className="w-full sm:w-64"><MonthSelect id="dash-month" label="Mes" value={month} months={months} onChange={setMonth} /></div>
            {error && <ErrorBanner message={error} onRetry={() => void refetch()} />}
            {loading && !data && <Cargando />}
            {data && r && cash && (data.report.validMovementsInMonth === 0 ? (
              <div className="pn" data-testid="dash-empty"><Vacio de="dinero" titulo={`Sin registros en ${monthLabel(month).toLowerCase()}`}><Link to="/movements" className="bt">Ir a Ingresos y egresos</Link></Vacio></div>
            ) : (<>
              <Veredicto de="dinero" sobre={monthLabel(month)} texto={`${r.totals.finalResult < 0 ? 'Se perdió' : 'Se ganó'} ${formatPen(Math.abs(r.totals.finalResult))}`} />
              <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
                <TarjetaCifra etiqueta="Ingresos" valor={formatPen(r.totals.income)} icono={TrendingUp} tono="verde" />
                <TarjetaCifra etiqueta="Egresos" valor={formatPen(r.totals.income - r.totals.finalResult)} icono={TrendingDown} tono="dorado" />
                <TarjetaCifra etiqueta="Movimiento de caja" valor={formatPen(cash.netFlow)} icono={ArrowDownUp} tono="azul" />
                <TarjetaCifra etiqueta="Dinero en caja" valor={formatPen(cash.closingBalance)} icono={Wallet} tono="morado" />
              </div>
              <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] gap-5 items-start">
                <UnitComparison units={r.units} catalog={data.units} onTrace={(title, ids) => setTrace({ title, ids })} />
                <ToolRankingCard ranking={data.toolRanking} onTrace={(title, ids) => setTrace({ title, ids })} />
              </div>
              <details><summary>Más cifras</summary>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-3">
                  <TarjetaCifra etiqueta="Contribución" valor={formatPen(r.totals.contribution)} nota="Antes de los gastos comunes" icono={HandCoins} tono="gris" />
                  <TarjetaCifra etiqueta="Gastos comunes" valor={formatPen(r.corpSharedExpense.amount)} icono={Building2} tono="gris" />
                  <TarjetaCifra etiqueta="Sin repartir" valor={formatPen(r.corpUnassigned)} icono={PiggyBank} tono="gris" />
                </div></details>
            </>))}
          </div>
        )}
      </div>
      {trace && (trace.movements ?? data?.report.movements) && (
        <TraceModal title={trace.title} ids={trace.ids} movements={trace.movements ?? data?.report.movements ?? []} onClose={() => setTrace(null)} />
      )}
    </div>
  );
}
