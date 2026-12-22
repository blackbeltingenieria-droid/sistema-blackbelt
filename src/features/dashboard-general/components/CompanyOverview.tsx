// features/dashboard-general/components/CompanyOverview.tsx
// "La empresa desde el inicio": todo el tiempo en una pantalla, con estilo de tablero (como el dashboard de
// la sede Pucallpa). Mismas cifras que Resultados y caja → periodo «Todo»: aquí solo cambia la presentación.

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bar, BarChart, CartesianGrid, Cell, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { ErrorBanner } from '../../../components/ui/ErrorBanner';
import { TOKENS } from '../../../lib/design-tokens';
import { currentMonth, formatPen, formatPenShort, monthLabel, monthShort } from '../../../lib/format';
import { getCostCategories } from '../../catalogs/services/catalog-service';
import type { CostCategory } from '../../catalogs/types';
import { getProjectRows } from '../../clients-projects/services/project-service';
import type { ProjectRow } from '../../clients-projects/types';
import { CATEGORY_SHORT } from '../../movements/domain/quick-entry';
import { expensesByCategory } from '../../results-cash/domain/presentation';
import { buildBusinessSummary } from '../../results-cash/domain/summary';
import { MoneyTooltip } from '../../results-cash/components/charts/chart-parts';
import { AXIS_TICK, AXIS_TICK_X, GRID_STROKE } from '../../results-cash/components/charts/chart-utils';
import { getPeriodReport, type MonthReport } from '../../results-cash/services/results-service';
import { salesByClient } from '../domain/company-overview';
import { PanelGrafico, TarjetaCifra } from './Tablero';
import { COLOR_SERIE, ListaBarras, Veredicto } from '../../../components/ui/visual';
import { HandCoins, Receipt, TrendingDown, TrendingUp, Wallet } from 'lucide-react';
import { Cargando } from '../../../components/ui/Cargando';

interface Data { report: MonthReport; categories: CostCategory[]; projects: ProjectRow[] }

function useOverview(year?: string) {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    setError(null);
    try {
      const [report, categories, projects] = await Promise.all([
        getPeriodReport(year ? { kind: 'year', year } : { kind: 'all' }), getCostCategories(), getProjectRows().catch(() => []),
      ]);
      setData({ report, categories, projects });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo cargar el resumen.');
    }
  }, [year]);
  useEffect(() => { void load(); }, [load]);
  return { data, error, refetch: load };
}

export function CompanyOverview({ year, onTrace }: { /** Sin año: desde el inicio. */ year?: string; onTrace: (title: string, ids: number[], report: MonthReport) => void }) {
  const { data, error, refetch } = useOverview(year);

  const view = useMemo(() => {
    if (!data) return null;
    const { report, categories, projects } = data;
    const names = new Map(categories.map((c) => [c.id, CATEGORY_SHORT[c.code] ?? c.name]));
    const summary = buildBusinessSummary({
      mes: report.mes, months: report.months, results: report.results, previous: report.previous, cash: report.cash,
      movements: report.movements, evolution: report.evolution, categoryNames: names, unitNames: new Map(),
      projectsReceivable: report.projectsReceivable, laborPending: report.laborPending, laborOwedRegistered: report.laborOwedRegistered,
    });
    const clientOf = new Map(projects.map((p) => [p.id, p.clientName]));
    return {
      summary,
      expenses: expensesByCategory(report.movements, report.months, names, 6).map((e) => ({ key: e.categoryId, name: e.name, amount: e.amount, ids: e.ids })),
      sales: salesByClient(report.movements.filter((m) => report.months.includes(m.mes)), clientOf),
    };
  }, [data]);

  if (error) return <ErrorBanner message={error} onRetry={() => void refetch()} />;
  if (!data || !view) return <Cargando />;

  const { report } = data;
  const s = view.summary;
  const trace = (title: string, ids: number[]) => onTrace(title, ids, report);
  const first = report.dataMonths[0];
  const months = report.evolution.map((m) => ({ ...m, label: monthShort(m.mes) }));
  const cashPoints = report.cashByMonth.map((c) => ({ ...c, label: monthShort(c.mes) }));
  const t = year ? s : s.sinceStart; const winning = t.result >= 0;
  // Las deudas son las de hoy: en un año cerrado confundirían.
  const vigente = report.months.includes(currentMonth());
  const eje = { tickLine: false, axisLine: { stroke: GRID_STROKE } };
  const alto = (min: number) => Math.min(0, min);

  // Con muchos meses las cifras se encimarían: se leen al tocar cada barra.
  const cifras = months.length > 14 ? 'hidden' : months.length > 7 ? 'max-lg:hidden' : '';
  return (
    <div className="grid gap-5" data-testid="company-overview">
      <Veredicto de="dinero" sobre={year ? `Año ${year}` : first ? `Desde ${monthLabel(first).toLowerCase()}` : 'Desde el inicio'} testId="overview-verdict"
        texto={winning ? `La empresa ha ganado ${formatPen(t.result)}` : `La empresa ha perdido ${formatPen(Math.abs(t.result))}`}>
        {t.income > 0 && <small data-testid="overview-phrase">De cada S/ 100 vendidos, {winning ? 'quedan' : 'se pierden'} S/ {Math.abs(Math.round((t.result / t.income) * 100))}</small>}
      </Veredicto>

      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3 [&>:last-child:nth-child(odd)]:max-lg:col-span-2" data-testid="overview-kpis">
        <TarjetaCifra etiqueta="Ingresos" valor={formatPen(t.income)} icono={TrendingUp} tono="verde" testId="ov-income" />
        <TarjetaCifra etiqueta="Egresos" valor={formatPen(t.spent)} icono={TrendingDown} tono="dorado" testId="ov-spent" />
        <TarjetaCifra etiqueta="En caja" valor={formatPen(s.cash)} icono={Wallet} tono="morado" testId="ov-cash" />
        {vigente && <><TarjetaCifra etiqueta="Nos deben" valor={formatPen(s.receivable)} icono={HandCoins} tono="azul" testId="ov-receivable" />
        <TarjetaCifra etiqueta="Debemos" valor={formatPen(s.payable)} icono={Receipt} tono="rojo" testId="ov-payable" /></>}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] gap-5">
        <PanelGrafico titulo="Ingresos y egresos por mes">
          <p className="ley mb-2"><span><i style={{ background: COLOR_SERIE.entra }} />Ingresos</span><span><i style={{ background: COLOR_SERIE.sale }} />Egresos</span></p>
          <ResponsiveContainer width="100%" height={230}>
            <BarChart data={months} barGap={2} margin={{ top: 6, right: 0, bottom: 0, left: 0 }}>
              <CartesianGrid vertical={false} stroke={GRID_STROKE} />
              <XAxis dataKey="label" tick={AXIS_TICK_X} {...eje} />
              <YAxis tick={AXIS_TICK} tickFormatter={formatPenShort} tickLine={false} axisLine={false} width={52} />
              <Tooltip cursor={{ fill: TOKENS.canvas }} content={<MoneyTooltip />} />
              <Bar isAnimationActive={false} dataKey="income" name="Ingresos" fill={COLOR_SERIE.entra} radius={[4, 4, 0, 0]} maxBarSize={30} />
              <Bar isAnimationActive={false} dataKey="costs" name="Egresos" fill={COLOR_SERIE.sale} radius={[4, 4, 0, 0]} maxBarSize={30} />
            </BarChart>
          </ResponsiveContainer>
          <div className={`flex gap-1 pl-[52px] mt-2 ${cifras}`} data-testid="overview-months" aria-label="Ganancia de cada mes">
            {months.map((m) => (
              <div key={m.mes} className="flex-1 min-w-0 text-center" title={`${monthLabel(m.mes)}: ${m.result >= 0 ? 'ganó' : 'perdió'} ${formatPen(Math.abs(m.result))}`}>
                <span className={`text-sm font-semibold whitespace-nowrap ${m.result >= 0 ? 'text-ok' : 'text-peligro'}`}>{m.result >= 0 ? '+' : '−'}{formatPenShort(Math.abs(m.result))}</span>
              </div>
            ))}
          </div>
          <p className={`kpi-nota mt-1 ${cifras}`}>Abajo: lo que quedó (+) o faltó (−) cada mes.</p>
        </PanelGrafico>
        <PanelGrafico titulo="Dinero en caja al cierre de mes" testId="overview-cash">
          <ResponsiveContainer width="100%" height={290}>
            <BarChart data={cashPoints} margin={{ top: 6, right: 0, bottom: 0, left: 0 }}>
              <CartesianGrid vertical={false} stroke={GRID_STROKE} />
              <XAxis dataKey="label" tick={AXIS_TICK_X} {...eje} />
              <YAxis tick={AXIS_TICK} tickFormatter={formatPenShort} tickLine={false} axisLine={false} width={52} domain={[alto, (max: number) => Math.max(0, max)]} />
              <ReferenceLine y={0} stroke={TOKENS.inkSoft} />
              <Tooltip cursor={{ fill: TOKENS.canvas }} content={<MoneyTooltip />} />
              <Bar isAnimationActive={false} dataKey="balance" name="Dinero en caja" radius={[4, 4, 0, 0]} maxBarSize={36}>
                {cashPoints.map((c) => <Cell key={c.mes} fill={c.balance < 0 ? COLOR_SERIE.falta : '#6B5BB5'} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </PanelGrafico>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
        <PanelGrafico titulo="¿En qué se gasta?">
          <ListaBarras items={view.expenses} color={COLOR_SERIE.sale} testId="overview-expenses" vacio="Aún no hay gastos." onAbrir={(n, ids) => trace(`Gastos: ${n}`, ids)} />
        </PanelGrafico>
        <PanelGrafico titulo="¿Quién nos paga?">
          <ListaBarras items={view.sales} color={COLOR_SERIE.entra} testId="overview-sales" vacio="Aún no hay ventas." onAbrir={(n, ids) => trace(`Ventas: ${n}`, ids)} />
        </PanelGrafico>
      </div>
    </div>
  );
}
