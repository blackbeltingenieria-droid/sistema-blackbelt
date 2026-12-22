// Resultado de cada unidad: primero lo que gana; al abrirla, de dónde sale. Cada cifra abre sus registros.
import { ChevronDown } from 'lucide-react';
import { Pildora } from '../../../components/ui/visual';
import { formatPct, formatPen } from '../../../lib/format';
import type { BusinessUnit } from '../../catalogs/types';
import { TraceFigure } from '../../movements/components/TraceFigure';
import type { UnitResult } from '../domain/calculations';

interface Props { units: UnitResult[]; catalog: BusinessUnit[]; onTrace: (title: string, ids: number[]) => void }

export function ResultsByUnit({ units, catalog, onTrace }: Props) {
  const lista = [...units].sort((a, b) => b.finalResult - a.finalResult);
  return <section className="pn"><h2>Cuánto gana cada unidad</h2>
    <div className="grid gap-2" data-testid="results-by-unit">{lista.map((r) => {
      const u = catalog.find((x) => x.code === r.unit); const nombre = u?.name ?? r.unit; const nada = !r.income.amount && !r.directCosts.amount && !r.attributableExpenses.amount && !r.allocatedCommonExpense;
      const fila = (q: string, nodo: React.ReactNode, signo = '') => <div className="flex items-center justify-between gap-3"><dt>{q}</dt><dd className="tabular-nums whitespace-nowrap">{signo && <span aria-hidden>{signo} </span>}{nodo}</dd></div>;
      return <details key={r.unit} className="unidad rounded-xl border border-line px-4 py-1">
        <summary className="flex items-center gap-3 min-h-[52px] cursor-pointer">
          <span aria-hidden className="w-3 h-3 rounded-full shrink-0" style={{ background: u?.color }} /><span className="flex-1 min-w-0 font-semibold">{nombre}</span>
          {nada ? <Pildora>Sin movimiento</Pildora> : <b className={`whitespace-nowrap tabular-nums ${r.finalResult < 0 ? 'text-peligro' : 'text-ok'}`}>{r.finalResult < 0 ? '−' : '+'} {formatPen(Math.abs(r.finalResult))}</b>}<ChevronDown size={20} aria-hidden className="giro shrink-0" /></summary>
        <dl className="grid gap-1.5 pb-3 pt-1">
          {fila('Ingresos', <TraceFigure amount={r.income.amount} ids={r.income.ids} label={`Ingresos: ${nombre}`} onOpen={onTrace} />)}
          {fila('Hacer los servicios', <TraceFigure amount={r.directCosts.amount} ids={r.directCosts.ids} label={`Hacer los servicios: ${nombre}`} onOpen={onTrace} />, '−')}
          {fila('Gastos de la unidad', <TraceFigure amount={r.attributableExpenses.amount} ids={r.attributableExpenses.ids} label={`Gastos de la unidad: ${nombre}`} onOpen={onTrace} />, '−')}
          {fila(`Su parte de gastos comunes (${formatPct(r.allocationPct)})`, formatPen(r.allocatedCommonExpense), '−')}
          <div className="border-t border-line pt-1.5 font-semibold">{fila(r.finalResult < 0 ? 'Pierde' : 'Gana', `${formatPen(Math.abs(r.finalResult))}${r.income.amount ? ` (${formatPct(r.marginPct)} de sus ingresos)` : ''}`)}</div>
        </dl></details>; })}</div></section>;
}
