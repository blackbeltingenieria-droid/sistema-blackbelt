// Comprobación obligatoria: ingresos − todos los gastos = suma de resultados finales + gastos comunes sin repartir.
import { ChevronDown } from 'lucide-react';
import { Pildora } from '../../../components/ui/visual';
import { formatPen } from '../../../lib/format';
import type { ResultsReport } from '../domain/calculations';

export function ReconciliationCard({ results }: { results: ResultsReport }) {
  const r = results.reconciliation;
  return <details className="unidad pn" open={!r.ok || undefined}>
    <summary className="flex items-center justify-between gap-3 min-h-[44px] cursor-pointer"><span data-testid="reconciliation-status"><Pildora tono={r.ok ? 'ok' : 'peligro'}>{r.ok ? 'Las cuentas cuadran' : `Hay una diferencia de ${formatPen(r.difference)}`}</Pildora></span><ChevronDown size={20} aria-hidden className="giro shrink-0" /></summary>
    <dl className="grid gap-2 mt-3">{([['Ingresos menos todos los gastos', r.incomeMinusAllExpenses], ['Suma de las unidades, menos lo que falta repartir', r.sumFinalPlusCorpUnassigned], ['Diferencia', r.difference]] as const).map(([q, v]) =>
      <div key={q} className="flex justify-between gap-3"><dt>{q}</dt><dd className="tabular-nums whitespace-nowrap">{formatPen(v)}</dd></div>)}</dl></details>;
}
