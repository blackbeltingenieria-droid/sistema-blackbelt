// features/budgets-allocation/components/BudgetStatusView.tsx
// «¿Cómo voy?»: una frase, ventas y gastos contra su plan, cada unidad y en qué se pasó.
import { Copy, Plus, ShoppingCart, TrendingUp } from 'lucide-react';
import { BarraDe, COLOR_SERIE, ListaBarras, Pildora, Vacio, Veredicto } from '../../../components/ui/visual';
import { formatPen } from '../../../lib/format';
import type { BudgetStatus, Progress, SalesState, SpendState } from '../domain/budget-status';

interface Props { status: BudgetStatus; onTrace: (title: string, ids: number[]) => void; onAdd: () => void; onCopy: () => void }
type Tono = 'ok' | 'alerta' | 'peligro' | '';

const VENTAS: Record<SalesState, [string, Tono]> = { 'sin-meta': ['Sin meta', ''], cumplida: ['Meta cumplida', 'ok'], 'en-camino': ['En camino', 'ok'], baja: ['Por debajo de la meta', 'alerta'] };
const GASTOS: Record<SpendState, [string, Tono]> = { 'sin-meta': ['Sin límite', ''], dentro: ['Dentro del presupuesto', 'ok'], cerca: ['Cerca del límite', 'alerta'], pasado: ['Te pasaste', 'peligro'] };
const COLOR: Record<Tono, string> = { ok: COLOR_SERIE.entra, alerta: COLOR_SERIE.sale, peligro: COLOR_SERIE.falta, '': '#8A8374' };

const Medidor = ({ p, tono, testId, nombre }: { p: Progress; tono: Tono; testId?: string; nombre: string }) => (
  <div role="progressbar" aria-label={nombre} data-testid={testId} aria-valuenow={Math.min(100, Math.round(p.pct ?? 0))} aria-valuemin={0} aria-valuemax={100}><BarraDe valor={p.actual} max={p.target} color={COLOR[tono]} /></div>
);

export function BudgetStatusView({ status: s, onTrace, onAdd, onCopy }: Props) {
  if (!s.hasBudgets) return <div className="pn"><Vacio de="presupuesto" titulo=""><b data-testid="budget-verdict">{s.verdict}</b>
    <div className="flex flex-wrap justify-center gap-2"><button type="button" onClick={onAdd} className="bt pri"><Plus size={20} aria-hidden />Poner meta</button>
      <button type="button" onClick={onCopy} className="bt"><Copy size={18} aria-hidden />Copiar metas del mes anterior</button></div></Vacio></div>;
  const [ventas, tv] = VENTAS[s.sales.state]; const [gastos, tg] = GASTOS[s.spend.state];
  return (
    <div className="grid gap-5" data-testid="budget-status">
      <Veredicto de={s.tone === 'good' ? 'listo' : 'resultados'} texto={s.verdict} testId="budget-verdict" />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <section className="pn grid gap-3"><header className="!mb-0"><h2 className="flex items-center gap-3"><span className="ic kpi-verde"><TrendingUp size={22} aria-hidden /></span>Ventas</h2><Pildora tono={tv}>{ventas}</Pildora></header>
          <p className="kpi-valor">{s.sales.pct !== null ? `${Math.round(s.sales.pct)} %` : '–'}</p>
          <Medidor p={s.sales} tono={tv} testId="budget-sales-bar" nombre="Ventas contra la meta" />
          <p data-testid="budget-sales-text">Vendiste <button type="button" className="font-semibold underline" onClick={() => onTrace('Ventas del mes', s.sales.ids)}>{formatPen(s.sales.actual)}</button> de {formatPen(s.sales.target)}</p>
        </section>
        <section className="pn grid gap-3"><header className="!mb-0"><h2 className="flex items-center gap-3"><span className="ic kpi-dorado"><ShoppingCart size={22} aria-hidden /></span>Gastos</h2><Pildora tono={tg}>{gastos}</Pildora></header>
          <p className="kpi-valor">{s.spend.target > 0 ? `${s.spend.state === 'pasado' ? '+' : ''}${formatPen(Math.abs(s.spend.diff))}` : '–'} {s.spend.target > 0 && <span className="text-base font-semibold">{s.spend.state === 'pasado' ? 'de más' : 'por gastar'}</span>}</p>
          <Medidor p={s.spend} tono={tg} testId="budget-spend-bar" nombre="Gastos contra el máximo" />
          <p data-testid="budget-spend-text">Gastaste <button type="button" className="font-semibold underline" onClick={() => onTrace('Gastos del mes', s.spend.ids)}>{formatPen(s.spend.actual)}</button> de {formatPen(s.spend.target)}</p>
        </section>
      </div>
      <div className="grid gap-5">
        <section className="pn"><h2>Cada unidad</h2>
          <ul className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4" data-testid="budget-units">{s.byUnit.map((u) => { const filas: [string, Progress, [string, Tono]][] = [];
            if (u.sales.target > 0) filas.push(['Ventas', u.sales, VENTAS[u.sales.state]]); if (u.spend.target > 0) filas.push(['Gastos', u.spend, GASTOS[u.spend.state]]);
            return <li key={u.unitId} className="grid gap-3 content-start bg-canvas rounded-2xl p-4"><b>{u.name}</b>{filas.map(([n, p, [texto, tono]]) => <div key={n} className="grid gap-1.5">
              <span className="flex flex-wrap items-center justify-between gap-2"><span>{n}</span><Pildora tono={tono}>{texto}</Pildora></span>
              <Medidor p={p} tono={tono} nombre={`${n} de ${u.name}`} /><small className="kpi-nota">{formatPen(p.actual)} de {formatPen(p.target)}</small></div>)}</li>; })}</ul>
        </section>
        <section className="pn"><h2>¿En qué te pasaste?</h2>
          {!s.overspent.length ? <div data-testid="budget-no-overspend"><Vacio de="listo" titulo="En nada: todo dentro del límite" /></div>
            : <ListaBarras testId="budget-overspent" vacio="" color={COLOR_SERIE.falta} items={s.overspent.map((c) => ({ key: c.name, name: c.name, amount: c.over, ids: c.ids }))} onAbrir={(n, ids) => onTrace(`Gastos en ${n}`, ids)} />}
        </section>
      </div>
    </div>
  );
}
