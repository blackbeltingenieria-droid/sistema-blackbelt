// features/clients-projects/components/ProjectDetailPanel.tsx
// Right-side detail panel showing client info, project data, payment progress.
// Opens when a row is clicked in the listing table.

import { Link } from 'react-router-dom';
import { Card } from '../../../components/ui/Card';
import { ArrowRight, Columns3, HandCoins } from 'lucide-react';
import { Anillo } from '../../../components/ui/visual';
import { StatusChip } from '../../../components/ui/StatusChip';
import { useProjectDetail } from '../hooks/useProjectDetail';

import { UnitBadge } from '../../catalogs/components/UnitBadge';
import { Cargando } from '../../../components/ui/Cargando';

interface ProjectDetailPanelProps {
  projectId: number | null;
  onClose: () => void;
}

function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('es-PE', {
    style: 'currency',
    currency: 'PEN',
    minimumFractionDigits: 0,
  }).format(amount);
}

function formatDate(dateStr: string | null): string {
  if (!dateStr) return '—';
  const [y, m, d] = dateStr.split('-');
  return `${d}/${m}/${y}`;
}

export function ProjectDetailPanel({ projectId, onClose }: ProjectDetailPanelProps) {
  const { detail, loading, error } = useProjectDetail(projectId);

  if (projectId === null) return null;

  return (
    // Mobile/tablet (<1024px): vista a pantalla completa que se desliza sobre la lista.
    // Desktop (lg): panel lateral de 360px, como siempre.
    <aside
      className={[
        'fixed inset-0 z-[45] overflow-y-auto overscroll-contain bg-canvas animate-bb-slide-in-right',
        'pb-[env(safe-area-inset-bottom)]',
        'lg:sticky lg:inset-auto lg:top-0 lg:h-screen lg:z-auto lg:animate-none lg:w-[360px] lg:flex-shrink-0 lg:border-l lg:border-line lg:pb-0',
      ].join(' ')}
    >
      {/* Header */}
      <div className="sticky top-0 z-10 flex items-center justify-between gap-2 px-2 lg:px-5 py-1 lg:py-4 border-b border-line bg-paper">
        <button
          onClick={onClose}
          className="lg:hidden min-h-[44px] px-3 flex items-center gap-1.5 bb-body text-sm font-medium text-ink"
          aria-label="Volver a la lista"
        >
          <span aria-hidden="true" className="text-lg leading-none">←</span>
          Proyectos
        </button>
        <p className="bb-label-xs text-ink-soft hidden lg:block">Detalle del proyecto</p>
        <p className="bb-label-xs text-ink-soft lg:hidden pr-3">Detalle</p>
        <button
          onClick={onClose}
          className="hidden lg:block text-ink-soft hover:text-ink text-lg leading-none transition-colors"
          aria-label="Cerrar detalle"
        >
          ×
        </button>
      </div>

      {loading && (
        <div className="flex items-center justify-center py-16">
          <Cargando tipo="linea" />
        </div>
      )}

      {error && (
        <div className="m-4 p-3 bg-rust/10 border border-rust/30 rounded-card">
          <p className="bb-body text-rust text-sm">{error}</p>
        </div>
      )}

      {!loading && !error && detail && (
        <div className="p-4 sm:p-5 space-y-4 pb-8">
          {/* Project name + code + status */}
          <div>
            <div className="flex items-start justify-between gap-2 mb-1">
              <div>
                {detail.code && (
                  <span className="bb-mono text-[length:var(--fs-mini)] font-bold text-ink-soft bg-canvas border border-line px-1.5 py-0.5 rounded mr-1.5">
                    {detail.code}
                  </span>
                )}
                <h2 className="bb-display font-semibold text-ink text-base leading-snug inline">
                  {detail.name.replace(/^DEMO - /, '')}
                </h2>
              </div>
              <StatusChip status={detail.status} />
            </div>
            {detail.service && (
              <p className="bb-body text-ink-soft text-sm mt-1">{detail.service}</p>
            )}
          </div>

          <section className="pn !p-4 grid gap-4">
            <div className="flex items-center gap-4">
              <Anillo tam={92} nombre="Cobrado" valor={detail.contractedAmount > 0 ? (detail.paidAmount / detail.contractedAmount) * 100 : null} />
              <div className="min-w-0"><p className="kpi-nota">Saldo pendiente</p><p className="kpi-valor">{formatCurrency(detail.pendingBalance)}</p>
                {detail.pendingBalance <= 0 && <p className="text-ok font-semibold">✓ Pagado completo</p>}</div>
            </div>
            <p className="kpi-nota">Pagó {formatCurrency(detail.paidAmount)} de {formatCurrency(detail.contractedAmount)}</p>
            {detail.pendingBalance > 0 && (
              <Link to={`/movements?cobrar=${projectId}`} data-testid="register-payment" className="bt pri">
                <HandCoins size={20} aria-hidden />Registrar pago (falta {formatCurrency(detail.pendingBalance)})
              </Link>
            )}
            {detail.payments.length > 0 && <details><summary>Pagos recibidos ({detail.payments.length})</summary>
              <ul className="grid gap-2 mt-2">{detail.payments.map((pmt) => <li key={pmt.id} className="flex justify-between gap-3">
                <span className="text-ink-soft">{formatDate(pmt.payment_date)}{pmt.payment_method ? `, ${pmt.payment_method}` : ''}</span><b>{formatCurrency(pmt.amount)}</b></li>)}</ul></details>}
          </section>

          {/* Client info */}
          <Card padding="p-4">
            <p className="bb-label-xs text-ink-soft mb-2">Cliente</p>
            <div className="flex items-center justify-between">
              <p className="bb-body font-medium text-ink text-sm">{detail.clientName.replace(/^DEMO - /, '')}</p>
              {detail.clientType && (
                <span className="bb-mono text-[length:var(--fs-mini)] bg-canvas border border-line px-1.5 py-0.5 rounded text-ink-soft">
                  {detail.clientType}
                </span>
              )}
            </div>
            <div className="space-y-1 mt-2 text-xs">
              {detail.clientDocNumber && (
                <p className="bb-mono text-ink-soft">
                  DNI/RUC: <span className="text-ink">{detail.clientDocNumber}</span>
                </p>
              )}
              {detail.clientPhone && (
                <p className="bb-mono text-ink-soft">
                  WhatsApp: <span className="text-ink">{detail.clientPhone}</span>
                </p>
              )}
              {detail.clientEmail && (
                <p className="bb-body text-ink-soft truncate">
                  Correo: <span className="text-ink">{detail.clientEmail}</span>
                </p>
              )}
            </div>
          </Card>

          {/* Project meta */}
          <Card padding="p-4">
            <p className="bb-label-xs text-ink-soft mb-3">Datos del proyecto</p>
            <dl className="space-y-2.5">
              <div className="flex justify-between items-center">
                <dt className="bb-body text-xs text-ink-soft">Unidad de negocio</dt>
                <dd>
                  <UnitBadge
                    code={detail.businessUnitCode}
                    name={detail.businessUnitName}
                    color={detail.businessUnitColor}
                    size="xs"
                  />
                </dd>
              </div>
              {detail.manager && (
                <div className="flex justify-between">
                  <dt className="bb-body text-xs text-ink-soft">Responsable</dt>
                  <dd className="bb-body text-xs text-ink font-medium text-right">
                    {detail.manager}
                  </dd>
                </div>
              )}
              <div className="flex justify-between">
                <dt className="bb-body text-xs text-ink-soft">Inicio previsto</dt>
                <dd className="bb-mono text-xs text-ink">{formatDate(detail.startDate)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="bb-body text-xs text-ink-soft">Fin previsto</dt>
                <dd className="bb-mono text-xs text-ink">{formatDate(detail.endDate)}</dd>
              </div>
              {detail.notes && (
                <div className="pt-2 border-t border-line">
                  <dt className="bb-body text-[length:var(--fs-mini)] text-ink-soft mb-0.5">Observación / alcance</dt>
                  <dd className="bb-body text-xs text-ink italic">{detail.notes}</dd>
                </div>
              )}
            </dl>
          </Card>

          {/* Acceso al tablero Kanban del proyecto */}
          <Link
            to={`/kanban/${projectId}`}
            className="w-full py-2.5 px-4 min-h-[44px] border border-line rounded-card bb-body text-sm text-ink hover:bg-paper transition-colors flex items-center gap-2"
          >
            <Columns3 size={20} aria-hidden />
            <span>Ver Kanban del proyecto</span>
            <ArrowRight size={18} className="ml-auto" aria-hidden />
          </Link>
        </div>
      )}
    </aside>
  );
}
