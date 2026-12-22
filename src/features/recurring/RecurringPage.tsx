// features/recurring/RecurringPage.tsx
// Servicios y marketing (solo Admin): los pagos que se repiten cada mes —teléfono, publicidad y
// herramientas digitales— por servicio y por mes, si suben o bajan y cuándo toca el próximo pago.
// Lee los mismos egresos de Ingresos y egresos (no hay que registrar nada aparte).

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarClock, Check, ChartNoAxesColumn, Megaphone, Receipt, Repeat, Smartphone, TrendingDown, TrendingUp, Wrench } from 'lucide-react';
import { BarraDe, COLOR_SERIE, Pildora, Veredicto } from '../../components/ui/visual';
import { ErrorBanner } from '../../components/ui/ErrorBanner';
import { KpiCard } from '../../components/ui/KpiCard';
import { PageHeader } from '../../components/ui/PageHeader';
import { formatDateShort, formatPen, monthShort } from '../../lib/format';
import { todayIso } from '../../lib/autofill';
import { getCostCategories } from '../catalogs/services/catalog-service';
import type { CostCategory } from '../catalogs/types';
import { TraceModal } from '../movements/components/TraceModal';
import { getMovements } from '../movements/services/movement-service';
import type { EnrichedMovement } from '../movements/types';
import { GROUP_LABEL, buildRecurringReport, type RecurringGroup } from './domain/recurring';

import { Cargando } from '../../components/ui/Cargando';
import { useTablaAdaptable } from '../../components/ui/tabla-adaptable';

const GROUPS: RecurringGroup[] = ['servicios', 'marketing', 'herramientas'];

function useRecurringData() {
  const [movements, setMovements] = useState<EnrichedMovement[]>([]);
  const [categories, setCategories] = useState<CostCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    setError(null);
    try {
      const [m, c] = await Promise.all([getMovements(), getCostCategories()]);
      setMovements(m); setCategories(c);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudieron cargar los gastos.');
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => { void load(); }, [load]);
  return { movements, categories, loading, error, refetch: load };
}

export function RecurringPage() {
  const ICONO = { servicios: Smartphone, marketing: Megaphone, herramientas: Wrench };
  const refRec = useTablaAdaptable();
  const { movements, categories, loading, error, refetch } = useRecurringData();
  const [groups, setGroups] = useState<RecurringGroup[]>(GROUPS);
  const [trace, setTrace] = useState<{ title: string; ids: number[] } | null>(null);
  const catCode = useMemo(() => { const m = new Map(categories.map((c) => [c.id, c.code])); return (id: number) => m.get(id); }, [categories]);
  const report = useMemo(() => buildRecurringReport(movements, catCode, groups), [movements, catCode, groups]);
  const maxMonth = Math.max(1, ...Object.values(report.monthTotals));

  const toggle = (g: RecurringGroup) => setGroups((cur) => (cur.includes(g) ? (cur.length > 1 ? cur.filter((x) => x !== g) : cur) : [...cur, g]));
  const proximos = report.services.filter((x) => x.nextDate).sort((a, b) => a.nextDate!.localeCompare(b.nextDate!)).slice(0, 6);
  const porPagar = report.services.filter((x) => x.nextDate && x.nextDate <= todayIso());
  const lastMes = report.months[report.months.length - 1];

  return (
    <div className="min-h-screen bg-canvas">
      <div className="pg">
        <PageHeader title="Servicios y marketing" />

        {error && <ErrorBanner message={error} onRetry={() => void refetch()} />}
        {loading && <Cargando />}

        {!loading && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Qué gastos ver">
              {GROUPS.map((g) => (
                <button key={g} type="button" aria-pressed={groups.includes(g)} data-testid={`rec-group-${g}`} onClick={() => toggle(g)}
                  className="bt op">
                  {groups.includes(g) && <Check size={18} aria-hidden />}{GROUP_LABEL[g]}
                </button>
              ))}
            </div>

            <Veredicto de="presupuesto" sobre="Pagos fijos de cada mes" texto={formatPen(report.fixedMonthly)}>
              {porPagar.length > 0 && <Pildora tono="alerta">{porPagar.length === 1 ? '1 pago por confirmar' : `${porPagar.length} pagos por confirmar`}</Pildora>}</Veredicto>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3" data-testid="rec-kpis">
              <KpiCard label={lastMes ? `Gastado en ${monthShort(lastMes)}` : 'Último mes'} value={formatPen(lastMes ? report.monthTotals[lastMes] ?? 0 : 0)} icono={Receipt} tono="dorado" />
              <KpiCard label="Promedio por mes" value={formatPen(report.months.length ? report.total / report.months.length : 0)} icono={ChartNoAxesColumn} tono="azul" />
              <KpiCard label="Total" value={formatPen(report.total)} icono={Repeat} tono="morado" subtext={report.months.length ? `${monthShort(report.months[0])} a ${monthShort(lastMes)}` : undefined} />
            </div>

            {proximos.length > 0 && <section className="pn"><h2>Próximos pagos</h2>
              <ul className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3">{proximos.map((s) => { const I = ICONO[s.group]; const toca = s.nextDate! <= todayIso(); return (
                <li key={`${s.group}-${s.key}`} className="flex flex-wrap items-center gap-3 bg-canvas rounded-2xl p-4">
                  <span className={`ic ${toca ? 'kpi-rojo' : 'kpi-azul'}`}><I size={22} aria-hidden /></span>
                  <span className="flex-1 min-w-[130px]"><b className="block break-words">{s.key}</b><span className="kpi-nota">{formatPen(s.lastAmount)}</span></span>
                  <span className="flex flex-wrap items-center gap-2 basis-full justify-between">
                    <Pildora tono={toca ? 'peligro' : ''}>{toca ? 'Tocaba el' : 'El'} {formatDateShort(s.nextDate!)}</Pildora>
                    <Link className="bt" to={`/movements?repetir=${s.payments[s.payments.length - 1].id}`}><CalendarClock size={18} aria-hidden />Registrar pago</Link></span>
                </li>); })}</ul></section>}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
              <section className="pn"><h2>Mes a mes</h2>
                <ul className="grid gap-4" data-testid="rec-months">
                  {report.months.map((mes, i) => {
                    const v = report.monthTotals[mes] ?? 0;
                    const prev = i > 0 ? report.monthTotals[report.months[i - 1]] ?? 0 : null;
                    const diff = prev === null ? 0 : Math.round((v - prev) * 100) / 100;
                    return <li key={mes} className="grid gap-1.5">
                      <span className="flex justify-between gap-3"><span className="flex items-center gap-2">{monthShort(mes)}{Math.abs(diff) >= 0.01 && (diff > 0 ? <TrendingUp size={18} className="text-peligro" aria-label="Subió" /> : <TrendingDown size={18} className="text-ok" aria-label="Bajó" />)}</span><b>{formatPen(v)}</b></span>
                      <BarraDe valor={v} max={maxMonth} color={COLOR_SERIE.sale} /></li>;
                  })}
                </ul></section>
              <section className="pn"><h2>Por tipo</h2>
                <ul className="grid gap-4">{groups.map((g) => { const I = ICONO[g]; return <li key={g} className="flex items-center gap-3">
                  <span className="ic kpi-dorado"><I size={22} aria-hidden /></span>
                  <span className="grid gap-1.5 flex-1 min-w-0"><span className="flex justify-between gap-3"><span>{GROUP_LABEL[g]}</span><b className="whitespace-nowrap" data-testid={`rec-total-${g}`}>{formatPen(report.groupTotals[g])}</b></span>
                    <BarraDe valor={report.groupTotals[g]} max={report.total} color={COLOR_SERIE.sale} /></span></li>; })}</ul></section>
            </div>

            <details className="pn"><summary data-testid="rec-abrir">Ver el detalle por servicio</summary>
              <div className="overflow-x-auto mt-3">
                <table ref={refRec} className="bb-tabla w-full bb-body text-sm" data-testid="rec-table">
                  <thead>
                    <tr className="text-left bb-label-xs text-ink-soft border-b border-line">
                      <th className="py-2 px-4 font-normal">Servicio</th>
                      {report.months.map((m) => <th key={m} className="py-2 px-2 font-normal text-right whitespace-nowrap">{monthShort(m)}</th>)}
                      <th className="py-2 px-2 font-normal text-right">Total</th>
                      <th className="py-2 px-4 font-normal whitespace-nowrap">Próximo pago</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.services.map((s) => (
                      <tr key={`${s.group}-${s.key}`} className="border-b border-line last:border-0 align-top">
                        <td className="py-2 px-4">
                          <p className="text-ink font-medium">{s.key}</p>
                          <p className="text-[length:var(--fs-mini)] text-ink-soft">{GROUP_LABEL[s.group]}{s.recurring ? ' · se repite' : ' · pago único'}</p>
                        </td>
                        {report.months.map((m) => (
                          <td key={m} className="py-2 px-2 bb-mono text-right whitespace-nowrap">
                            {s.byMonth[m] ? (
                              <button type="button" className="hover:underline" onClick={() => setTrace({ title: `${s.key} · ${monthShort(m)}`, ids: s.payments.filter((p) => p.date.startsWith(m)).map((p) => p.id) })}>
                                {formatPen(s.byMonth[m])}
                              </button>
                            ) : <span className="text-ink-soft">—</span>}
                          </td>
                        ))}
                        <td className="py-2 px-2 bb-mono text-right whitespace-nowrap font-semibold">
                          {formatPen(s.total)}
                          {s.change !== null && Math.abs(s.change) >= 0.01 && <span className={s.change > 0 ? 'text-rust' : 'text-belt-en_revision'}> {s.change > 0 ? '↑' : '↓'}</span>}
                        </td>
                        <td className="py-2 px-4 whitespace-nowrap">
                          {s.nextDate ? (
                            <>
                              <p className={`text-xs ${s.nextDate <= todayIso() ? 'text-rust font-semibold' : 'text-ink'}`}>
                                {s.nextDate <= todayIso() ? 'Toca pagar · ' : '~'}{formatDateShort(s.nextDate)} · <span className="bb-mono">{formatPen(s.lastAmount)}</span>
                              </p>
                              <Link to={`/movements?repetir=${s.payments[s.payments.length - 1].id}`} className="text-[length:var(--fs-mini)] underline text-ink" data-testid="rec-repeat">Pagar este mes</Link>
                            </>
                          ) : <span className="text-xs text-ink-soft">—</span>}
                        </td>
                      </tr>
                    ))}
                    <tr className="border-t-2 border-ink font-semibold">
                      <td className="py-2 px-4">Total</td>
                      {report.months.map((m) => <td key={m} className="py-2 px-2 bb-mono text-right whitespace-nowrap">{formatPen(report.monthTotals[m] ?? 0)}</td>)}
                      <td className="py-2 px-2 bb-mono text-right whitespace-nowrap" data-testid="rec-grand-total">{formatPen(report.total)}</td>
                      <td />
                    </tr>
                  </tbody>
                </table>
              </div>
            </details>
          </div>
        )}
      </div>
      {trace && <TraceModal title={trace.title} ids={trace.ids} movements={movements} onClose={() => setTrace(null)} />}
    </div>
  );
}
