// features/dashboard-general/components/UnitComparison.tsx — cuánto vende y cuánto deja cada unidad de negocio.
import { BarraDe, COLOR_SERIE, Pildora } from '../../../components/ui/visual';
import { formatPen } from '../../../lib/format';
import type { BusinessUnit } from '../../catalogs/types';
import { TraceFigure } from '../../movements/components/TraceFigure';
import type { UnitResult } from '../../results-cash/domain/calculations';

interface UnitComparisonProps { units: UnitResult[]; catalog: BusinessUnit[]; onTrace: (title: string, ids: number[]) => void }

export function UnitComparison({ units, catalog, onTrace }: UnitComparisonProps) {
  const max = Math.max(1, ...units.map((u) => u.income.amount));
  return <section className="pn"><h2>¿Qué unidad deja más?</h2>
    <ul className="grid gap-5">{[...units].sort((a, b) => b.finalResult - a.finalResult).map((u) => {
      const nombre = catalog.find((c) => c.code === u.unit)?.name ?? u.unit;
      return <li key={u.unit} data-testid={`unit-row-${u.unit}`} className="grid gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2"><b>{nombre}</b>
          <Pildora tono={u.finalResult < 0 ? 'peligro' : u.finalResult > 0 ? 'ok' : ''}>{u.finalResult < 0 ? 'Pierde ' : 'Deja '}{formatPen(Math.abs(u.finalResult))}</Pildora></div>
        <BarraDe valor={u.income.amount} max={max} color={COLOR_SERIE.entra} />
        <p className="kpi-nota">Ingresos: <TraceFigure amount={u.income.amount} ids={u.income.ids} label={`Ingresos ${u.unit}`} onOpen={onTrace} /></p>
      </li>;
    })}</ul></section>;
}
