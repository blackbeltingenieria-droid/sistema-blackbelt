// Piezas comunes de los gráficos de Resultados y caja.
import { formatPen } from '../../../../lib/format';

interface TipRow { name?: string; value?: number | string; color?: string }

/** Detalle en soles al pasar o tocar una barra. */
export function MoneyTooltip({ active, payload, label, extra }: { active?: boolean; payload?: (TipRow & { payload?: unknown })[]; label?: string | number; extra?: (fila: unknown) => TipRow[] }) {
  if (!active || !payload?.length) return null;
  const filas = [...payload, ...(extra?.(payload[0].payload) ?? [])].filter((p) => typeof p.value === 'number');
  return (
    <div className="bg-paper border border-line rounded-card px-3 py-2 shadow-sm">
      {label !== undefined && <p className="font-semibold mb-1">{label}</p>}
      {filas.map((r) => (
        <p key={r.name} className="text-sm flex items-center gap-2 tabular-nums">
          {r.color && <span aria-hidden="true" className="inline-block w-2.5 h-2.5 rounded-sm" style={{ background: r.color }} />}
          {r.name}: <b>{formatPen(r.value as number)}</b>
        </p>
      ))}
    </div>
  );
}
