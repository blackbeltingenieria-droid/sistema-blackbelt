// Últimos meses: lo que entró y lo que se gastó, lado a lado. La ganancia aparece al tocar un mes.
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { COLOR_SERIE } from '../../../../components/ui/visual';
import { TOKENS } from '../../../../lib/design-tokens';
import { formatPenShort, monthShort } from '../../../../lib/format';
import type { MonthlyPoint } from '../../domain/presentation';
import { MoneyTooltip } from './chart-parts';
import { AXIS_TICK, AXIS_TICK_X, GRID_STROKE } from './chart-utils';

export function TrendChart({ data }: { data: MonthlyPoint[] }) {
  const filas = data.map((d) => ({ ...d, label: monthShort(d.mes, false) }));
  return <section className="pn"><h2>¿Entra más de lo que se gasta?</h2>
    <p className="ley mb-3"><span><i style={{ background: COLOR_SERIE.entra }} />Ingresos</span><span><i style={{ background: COLOR_SERIE.sale }} />Egresos</span></p>
    <div role="img" data-testid="chart-trend" className="min-w-0" aria-label={`Ingresos y egresos por mes. ${filas.map((d) => `${d.label}: ingresos ${d.income}, egresos ${d.costs}, ganancia ${d.result}`).join('; ')}`}>
      <ResponsiveContainer width="100%" height={250}>
        <BarChart data={filas} margin={{ top: 8, right: 4, bottom: 0, left: 0 }} barCategoryGap="22%" barGap={2}>
          <CartesianGrid vertical={false} stroke={GRID_STROKE} />
          <XAxis dataKey="label" tick={AXIS_TICK_X} axisLine={{ stroke: GRID_STROKE }} tickLine={false} interval={0} />
          <YAxis tick={AXIS_TICK} tickFormatter={formatPenShort} axisLine={false} tickLine={false} width={44} />
          <Tooltip cursor={{ fill: TOKENS.canvas }} content={<MoneyTooltip extra={(f) => [{ name: 'Ganancia', value: (f as MonthlyPoint).result }]} />} />
          <Bar isAnimationActive={false} dataKey="income" name="Ingresos" fill={COLOR_SERIE.entra} radius={[4, 4, 0, 0]} maxBarSize={24} />
          <Bar isAnimationActive={false} dataKey="costs" name="Egresos" fill={COLOR_SERIE.sale} radius={[4, 4, 0, 0]} maxBarSize={24} />
        </BarChart>
      </ResponsiveContainer>
    </div></section>;
}
