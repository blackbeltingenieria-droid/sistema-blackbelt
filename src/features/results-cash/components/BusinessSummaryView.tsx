// features/results-cash/components/BusinessSummaryView.tsx
// Vista simple de "Resultados y caja": ¿gano o pierdo?, por qué, a dónde se fue el dinero y
// cómo vengo los últimos meses. Sin términos contables ni librerías de gráficos (barras en CSS).

import { ArrowRight, TrendingDown, TrendingUp, Wallet } from 'lucide-react';
import { Link } from 'react-router-dom';
import { BarraDe, COLOR_SERIE, ListaBarras, Pildora, Veredicto } from '../../../components/ui/visual';
import { formatPen, monthLabel, monthShort } from '../../../lib/format';
import type { BusinessSummary } from '../domain/summary';

interface Props {
  mes: string;               // último mes del periodo
  /** Nombre del periodo ("octubre 2026", "agosto 2026 – octubre 2026", "desde el inicio (…)"). */
  label?: string;
  isMonth?: boolean;
  summary: BusinessSummary;
  pendingReview: number;
  onTrace: (title: string, ids: number[]) => void;
  /** Aviso del presupuesto del mes (frase de "¿Cómo voy?"). */
  budget?: { tone: 'good' | 'warn' | 'bad' | 'none'; verdict: string };
}

export function BusinessSummaryView({ mes, label, isMonth = true, summary: s, pendingReview, onTrace, budget }: Props) {
  const periodText = (label ?? monthLabel(mes)).toLowerCase();
  const winning = s.verdict === 'gana';
  const maxTrend = Math.max(1, ...s.trend.map((p) => Math.abs(p.result)));
  const manyYears = new Set(s.trend.map((p) => p.mes.slice(0, 4))).size > 1;

  const cifra = (I: typeof Wallet, tono: string, nombre: string, valor: number, testId: string) => <><p className={`kpi-nombre kpi-${tono}`}><span className="kpi-icono"><I size={20} aria-hidden /></span>{nombre}</p><p className="kpi-valor" data-testid={testId}>{formatPen(valor)}</p></>;

  return (
    <div className="grid gap-5" data-testid="business-summary">
      <Veredicto de="dinero" testId="summary-verdict"
        sobre={<span data-testid="summary-period">{periodText.startsWith('desde') || periodText.startsWith('el año') ? periodText.charAt(0).toUpperCase() + periodText.slice(1) : `En ${periodText}`}</span>}
        texto={s.verdict === 'sin-datos' ? 'Aún no hay registros que cuenten' : winning ? `Estás ganando ${formatPen(s.result)}` : `Estás perdiendo ${formatPen(Math.abs(s.result))}`} />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="kpi">{cifra(TrendingUp, 'verde', 'Ingresos', s.income, 'summary-income')}</div>
        <div className="kpi">{cifra(TrendingDown, 'dorado', 'Egresos', s.spent, 'summary-spent')}</div>
        <div className="kpi">{cifra(Wallet, 'morado', isMonth ? 'Dinero en caja' : 'En caja al cierre', s.cash, 'summary-cash')}
          <p className="kpi-nota" data-testid="summary-owes">Te deben {formatPen(s.receivable)} · Debes {formatPen(s.payable)}</p>
          {s.loans > 0 && <p className="kpi-nota" data-testid="summary-loans">Incluye {formatPen(s.loans)} de préstamos.</p>}</div>
      </div>

      {(budget || pendingReview > 0) && <div className="flex flex-wrap gap-3">
        {budget && <Link to="/budgets" className="bt" data-testid="summary-budget"><Pildora tono={budget.tone === 'good' ? 'ok' : budget.tone === 'warn' ? 'alerta' : budget.tone === 'bad' ? 'peligro' : ''}>Presupuesto</Pildora>{budget.verdict}<ArrowRight size={18} aria-hidden /></Link>}
        {pendingReview > 0 && <Link to="/movements" className="bt"><Pildora tono="alerta">Por revisar</Pildora>{pendingReview} registro{pendingReview === 1 ? '' : 's'} sin contar<ArrowRight size={18} aria-hidden /></Link>}
      </div>}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
        <section className="pn"><h2>¿En qué se gasta?</h2>
          <ListaBarras testId="summary-expenses" color={COLOR_SERIE.sale} vacio={`No hay gastos ${isMonth ? 'este mes' : 'en este periodo'}.`} items={s.topExpenses.map((e) => ({ key: e.categoryId, name: e.name, amount: e.amount, ids: e.ids }))} onAbrir={(n, ids) => onTrace(`Gastos: ${n}`, ids)} /></section>
        <section className="pn"><h2>Ganancia mes a mes</h2>
          <ul className="grid gap-4" data-testid="summary-trend">{s.trend.map((p) => { const pos = p.result >= 0; return <li key={p.mes} className="grid gap-1.5">
            <span className="flex justify-between gap-3"><span>{monthShort(p.mes, manyYears)}</span><b className={`tabular-nums ${pos ? 'text-ok' : 'text-peligro'}`}>{pos ? '+' : '−'} {formatPen(Math.abs(p.result))}</b></span>
            <BarraDe valor={Math.abs(p.result)} max={maxTrend} color={pos ? COLOR_SERIE.entra : COLOR_SERIE.falta} /></li>; })}</ul></section>
      </div>

      <details className="pn"><summary>¿Por qué este resultado?</summary>
        <div className="grid gap-3 mt-3">
          {s.reasons.length > 0 && <ul className="grid gap-1.5 list-disc pl-5" data-testid="summary-reasons">{s.reasons.map((r) => <li key={r}>{r}</li>)}</ul>}
          <p data-testid="summary-since-start">Desde el inicio hasta {monthLabel(mes).toLowerCase()}: vendiste <strong>{formatPen(s.sinceStart.income)}</strong>, gastaste <strong>{formatPen(s.sinceStart.spent)}</strong> y {s.sinceStart.result >= 0 ? 'ganaste' : 'perdiste'}{' '}<strong>{formatPen(Math.abs(s.sinceStart.result))}</strong>.</p>
          {s.projected && (s.projected.receivable > 0 || s.projected.laborPending > 0) && <p data-testid="summary-projected">Si cobras lo que te deben ({formatPen(s.projected.receivable)}) y pagas lo que debes al equipo ({formatPen(s.projected.laborPending)}), {s.projected.result >= 0 ? 'ganarías' : 'perderías'} <strong>{formatPen(Math.abs(s.projected.result))}</strong>.</p>}
        </div></details>
    </div>
  );
}
