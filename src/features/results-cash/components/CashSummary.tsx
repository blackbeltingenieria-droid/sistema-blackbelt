// Caja: cuánto había, qué entró, qué salió y cuánto hay. Solo dinero que se movió: cobros, pagos, socios y préstamos.
import { type FormEvent, useState } from 'react';
import { BarraDe, COLOR_SERIE } from '../../../components/ui/visual';
import { formatPen } from '../../../lib/format';
import { TraceFigure } from '../../movements/components/TraceFigure';
import type { CashFlows, CashReport } from '../domain/calculations';

interface CashSummaryProps {
  cash: CashReport & { periodOpening?: number };
  onTrace: (title: string, ids: number[]) => void;
  onSaveOpening: (value: number) => Promise<void>;
}
const ENTRA: [keyof CashFlows, string][] = [['cobros', 'Cobros a clientes'], ['aportes', 'Aportes de socios'], ['prestamos', 'Préstamos recibidos']];
const SALE: [keyof CashFlows, string][] = [['pagos', 'Pagos de la empresa'], ['retiros', 'Retiros de socios'], ['pagosPrestamo', 'Devolución de préstamos']];
const suma = (f: CashFlows, de: typeof ENTRA) => de.reduce((s, [k]) => s + f[k].amount, 0);

export function CashSummary({ cash, onTrace, onSaveOpening }: CashSummaryProps) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(String(cash.openingBalance));
  const [error, setError] = useState<string | null>(null);

  async function save(e: FormEvent) {
    e.preventDefault();
    const n = Number(text.replace(',', '.'));
    if (!text.trim() || !Number.isFinite(n)) { setError('Escriba un número válido.'); return; }
    try { await onSaveOpening(n); setEditing(false); setError(null); } catch (err) { setError(err instanceof Error ? err.message : 'No se pudo guardar.'); }
  }

  const entra = suma(cash.month, ENTRA); const sale = suma(cash.month, SALE); const max = Math.max(entra, sale, 1);
  const linea = (q: string, nodo: React.ReactNode) => <div key={q} className="flex items-center justify-between gap-3"><dt>{q}</dt><dd className="tabular-nums whitespace-nowrap">{nodo}</dd></div>;
  const partes = (f: CashFlows, de: typeof ENTRA, cuando: string) => de.filter(([k]) => f[k].amount).map(([k, q]) => linea(q, <TraceFigure amount={f[k].amount} ids={f[k].ids} label={`${q}, ${cuando}`} onOpen={onTrace} />));
  const bloque = (q: string, total: number, color: string, de: typeof ENTRA) => <div className="grid gap-1.5">
    <p className="flex justify-between gap-3 font-semibold"><span>{q}</span><span className="tabular-nums">{formatPen(total)}</span></p><BarraDe valor={total} max={max} color={color} />
    <dl className="grid gap-1 text-ink-soft">{partes(cash.month, de, 'en el periodo')}</dl></div>;

  return <section className="pn"><h2>Dinero en caja</h2>
    <p className="kpi-valor" data-testid="cash-closing">{formatPen(cash.closingBalance)}</p>
    <div className="grid gap-4 mt-4">
      <p className="flex justify-between gap-3"><span>Había al empezar</span><b className="tabular-nums" data-testid="cash-period-opening">{formatPen(cash.periodOpening ?? cash.closingBalance - cash.netFlow)}</b></p>
      {bloque('Entró', entra, COLOR_SERIE.entra, ENTRA)}{bloque('Salió', sale, COLOR_SERIE.sale, SALE)}
      <p className="flex justify-between gap-3 border-t border-line pt-3"><span>{cash.netFlow < 0 ? 'La caja bajó' : 'La caja subió'}</span><b className={`tabular-nums ${cash.netFlow < 0 ? 'text-peligro' : 'text-ok'}`} data-testid="cash-net">{formatPen(Math.abs(cash.netFlow))}</b></p>
    </div>
    <details className="mt-3"><summary>Desde el inicio</summary>
      <dl className="grid gap-1.5 mt-2">
        {linea('Saldo inicial', editing ? <form onSubmit={save} className="flex items-center gap-2"><input aria-label="Saldo inicial de caja" className="bb-input w-28" inputMode="decimal" value={text} onChange={(e) => setText(e.target.value)} /><button type="submit" className="bt pri">Guardar</button></form>
          : <><span>{formatPen(cash.openingBalance)}</span> <button type="button" className="bt liso" onClick={() => { setText(String(cash.openingBalance)); setEditing(true); }}>Cambiar</button></>)}
        {partes(cash.accumulated, [...ENTRA, ...SALE], 'desde el inicio')}
      </dl>{error && <p role="alert" className="text-peligro mt-2">{error}</p>}</details>
  </section>;
}
