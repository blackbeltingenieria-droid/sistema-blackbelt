// Dinero en caja al cierre de cada mes. Lo que entró y salió en el último mes abre sus registros.
import { ArrowDownLeft, ArrowUpRight } from 'lucide-react';
import { Bar, BarChart, LabelList, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { TOKENS } from '../../../../lib/design-tokens';
import { formatPen, formatPenShort, monthShort } from '../../../../lib/format';
import type { CashPoint } from '../../domain/presentation';
import { MoneyTooltip } from './chart-parts';
import { AXIS_TICK_X, GRID_STROKE } from './chart-utils';

const COLOR_CAJA = '#225492';

export function CashChart({ data, onTrace }: { data: CashPoint[]; onTrace: (title: string, ids: number[]) => void }) {
  const filas = data.map((d) => ({ ...d, label: monthShort(d.mes, false) })); const u = filas[filas.length - 1];
  return <section className="pn"><h2>¿Cuánto dinero hay en caja?</h2>
    <div role="img" data-testid="chart-cash" className="min-w-0" aria-label={`Dinero en caja al cierre de cada mes. ${filas.map((d) => `${d.label}: ${d.balance}`).join('; ')}`}>
      <ResponsiveContainer width="100%" height={230}>
        <BarChart data={filas} margin={{ top: 24, right: 4, bottom: 0, left: 4 }} barCategoryGap="24%">
          <XAxis dataKey="label" tick={AXIS_TICK_X} axisLine={{ stroke: GRID_STROKE }} tickLine={false} interval={0} />
          <YAxis hide /><ReferenceLine y={0} stroke={GRID_STROKE} />
          <Tooltip cursor={{ fill: TOKENS.canvas }} content={<MoneyTooltip extra={(f) => [{ name: 'Entró', value: (f as CashPoint).inflow }, { name: 'Salió', value: (f as CashPoint).outflow }]} />} />
          <Bar isAnimationActive={false} dataKey="balance" name="En caja" fill={COLOR_CAJA} radius={[4, 4, 0, 0]} maxBarSize={48}>
            <LabelList dataKey="balance" position="top" formatter={(v: unknown) => formatPenShort(Number(v))} style={{ fontSize: 14, fontWeight: 600, fill: TOKENS.ink }} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
    {u && <div className="flex flex-wrap gap-3 mt-3">
      <button type="button" className="bt" disabled={!u.inflowIds.length} onClick={() => onTrace(`Entró a caja en ${u.label}`, u.inflowIds)}><ArrowDownLeft size={18} aria-hidden />Entró en {u.label}: {formatPen(u.inflow)}</button>
      <button type="button" className="bt" disabled={!u.outflowIds.length} onClick={() => onTrace(`Salió de caja en ${u.label}`, u.outflowIds)}><ArrowUpRight size={18} aria-hidden />Salió: {formatPen(u.outflow)}</button></div>}
  </section>;
}
