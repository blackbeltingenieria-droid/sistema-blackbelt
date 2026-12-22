// features/clients-projects/ClientsProjectsPage.tsx
// Main page: 2-column layout — listing table (left) + detail panel (right).
// Manages selected project state; delegates data to hooks, rendering to components.

import { useCallback, useEffect, useState } from 'react';
import { DataTable, type Column } from '../../components/ui/DataTable';
import { StatusChip } from '../../components/ui/StatusChip';
import { KpiCard } from '../../components/ui/KpiCard';
import { PRESENTACION } from '../../lib/demo-mode';
import { FolderKanban, HandCoins, Plus, Wallet } from 'lucide-react';
import { PageHeader } from '../../components/ui/PageHeader';
import { BarraDe, COLOR_SERIE } from '../../components/ui/visual';
import { Card } from '../../components/ui/Card';
import { useProjectRows } from './hooks/useProjectRows';
import { ProjectDetailPanel } from './components/ProjectDetailPanel';
import { NewProjectModal } from './components/NewProjectModal';
import { ReferidosPendientes } from './components/ReferidosPendientes';
import { aprobarReferido, getReferidosPendientes, rechazarReferido, type ProyectoReferido } from './services/referidos-service';
import type { ProjectRow } from './types';
import { useDialogos } from '../../components/ui/kit';

function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('es-PE', {
    style: 'currency',
    currency: 'PEN',
    minimumFractionDigits: 0,
  }).format(amount);
}

const COLUMNS: Column<ProjectRow>[] = [
  {
    key: 'client',
    header: 'Cliente',
    mobile: 'key',
    render: (row) => (
      <div>
        <p className="bb-body text-sm font-medium text-ink">{row.clientName.replace(/^DEMO - /, '')}</p>
      </div>
    ),
  },
  {
    key: 'project',
    header: 'Proyecto',
    mobile: 'title',
    render: (row) => (
      <div>
        <div className="flex items-center gap-1.5 flex-wrap">
          <p className="bb-body font-semibold text-ink">{row.projectName.replace(/^DEMO - /, '')}</p>
        </div>
        <p className="kpi-nota flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: row.businessUnitColor }} aria-hidden />{row.businessUnitName}{row.code && ` · ${row.code}`}</p>
      </div>
    ),
  },
  {
    key: 'status',
    header: 'Estado',
    mobile: 'key',
    render: (row) => <StatusChip status={row.status} />,
    className: 'whitespace-nowrap',
  },
  {
    key: 'contracted',
    header: 'Cobrado',
    mobile: 'key',
    mobileFull: true,
    render: (row) => { const cobrado = row.contractedAmount - Math.max(0, row.pendingBalance); return (
      <div className="grid gap-1.5 min-w-[130px]"><BarraDe valor={cobrado} max={row.contractedAmount} color={COLOR_SERIE.entra} />
        <span className="kpi-nota">{formatCurrency(cobrado)} de {formatCurrency(row.contractedAmount)}</span></div>); },
  },
  {
    key: 'pending',
    header: 'Por cobrar',
    mobile: 'highlight',
    render: (row) => (
      <span
        className={`bb-mono text-sm font-medium ${
          row.pendingBalance > 0 ? 'text-rust' : 'text-ink-soft'
        }`}
      >
        {row.pendingBalance <= 0 ? 'Pagado' : formatCurrency(row.pendingBalance)}
      </span>
    ),
    className: 'text-right',
  },
];

export function ClientsProjectsPage() {
  const { rows, loading, error, refetch } = useProjectRows();
  const dialogo = useDialogos();
  const [selectedId, setSelectedId]       = useState<number | null>(null);
  const [showModal, setShowModal]         = useState(false);
  const [search, setSearch]               = useState('');
  // Proyectos de investigación captados por BlackBelt Institute, pendientes de verificar.
  const [referidos, setReferidos]         = useState<ProyectoReferido[]>([]);
  const [verificando, setVerificando]     = useState<ProyectoReferido | null>(null);
  const [referidoMsg, setReferidoMsg]     = useState<{ tipo: 'ok' | 'error'; texto: string } | null>(null);

  const cargarReferidos = useCallback(() => {
    getReferidosPendientes().then(setReferidos).catch((e) => setReferidoMsg({ tipo: 'error', texto: e instanceof Error ? e.message : String(e) }));
  }, []);
  useEffect(() => { cargarReferidos(); }, [cargarReferidos]);

  async function rechazar(r: ProyectoReferido) {
    const motivo = await dialogo.pedirTexto({
      titulo: 'Rechazar proyecto referido', texto: `«${r.proyecto_nombre}». El motivo lo verá BlackBelt Institute.`,
      etiqueta: 'Motivo del rechazo', minimo: 5, varias: true, boton: 'Rechazar', peligro: true,
    });
    if (motivo === null) return;
    if (motivo.trim().length < 5) { setReferidoMsg({ tipo: 'error', texto: 'Escribe el motivo del rechazo (mínimo 5 caracteres).' }); return; }
    try {
      await rechazarReferido(r.id, motivo.trim());
      setReferidoMsg({ tipo: 'ok', texto: `«${r.proyecto_nombre}» rechazado.` });
      cargarReferidos();
    } catch (e) {
      setReferidoMsg({ tipo: 'error', texto: e instanceof Error ? e.message : String(e) });
    }
  }

  async function referidoCreado(r: ProyectoReferido, projectId: number) {
    try {
      await aprobarReferido(r.id, projectId);
      setReferidoMsg({ tipo: 'ok', texto: `«${r.proyecto_nombre}» verificado: ya es un proyecto.` });
    } catch (e) {
      setReferidoMsg({ tipo: 'error', texto: `El proyecto se creó, pero no se pudo marcar el referido como aprobado: ${e instanceof Error ? e.message : String(e)}` });
    }
    cargarReferidos();
    refetch();
  }

  // Filter by search
  const filtered = rows.filter(
    (r) =>
      r.clientName.toLowerCase().includes(search.toLowerCase()) ||
      r.projectName.toLowerCase().includes(search.toLowerCase()),
  );

  // KPI summary
  const totalContracted = rows.reduce((s, r) => s + r.contractedAmount, 0);
  const totalPending    = rows.reduce((s, r) => s + Math.max(0, r.pendingBalance), 0);
  const activeCount     = rows.filter((r) => r.status === 'activo').length;

  return (
    <div className="bg-canvas">
      {/* Desktop (lg): lista + panel de detalle en 2 columnas. Mobile: lista en 1 columna,
          el detalle se abre como vista a pantalla completa (ver ProjectDetailPanel). */}
      <div className="lg:flex lg:items-start">
        {/* Main content */}
        <div className="min-w-0 lg:flex-1">
          <div className="pg">
            <PageHeader title="Clientes y Proyectos" actions={<button type="button" onClick={() => setShowModal(true)} className="bt pri"><Plus size={20} aria-hidden />Nuevo proyecto</button>} />

            {referidoMsg && (
              <div className={`mb-4 p-3 rounded-card border ${referidoMsg.tipo === 'ok' ? 'bg-paper border-line' : 'bg-rust/10 border-rust/30'}`}>
                <p className={`bb-body text-sm ${referidoMsg.tipo === 'ok' ? 'text-ink' : 'text-rust'}`}>{referidoMsg.texto}</p>
              </div>
            )}
            <ReferidosPendientes referidos={referidos} onVerificar={setVerificando} onRechazar={rechazar} />

            {/* KPI strip */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4 mb-5 sm:mb-8">
              <KpiCard label="Contratado" value={formatCurrency(totalContracted)} icono={Wallet} tono="azul" />
              <KpiCard label="Por cobrar" value={formatCurrency(totalPending)} icono={HandCoins} tono="dorado" />
              <KpiCard label="Proyectos activos" value={`${activeCount} de ${rows.length}`} icono={FolderKanban} tono="morado" />
            </div>

            {/* Search bar */}
            <div className="mb-4">
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                aria-label="Buscar por cliente o proyecto" placeholder="Buscar cliente o proyecto"
                className={
                  'w-full max-w-md bb-body text-base sm:text-sm text-ink bg-paper border border-line rounded-card ' +
                  'px-4 py-2.5 min-h-[44px] sm:min-h-0 focus:outline-none focus:ring-1 focus:ring-gold placeholder:text-ink-soft'
                }
              />
            </div>

            {/* Error state */}
            {error && (
              <div className="mb-4 p-3 bg-rust/10 border border-rust/30 rounded-card">
                <p className="bb-body text-rust text-sm">{error}</p>
              </div>
            )}

            {/* Loading */}
            {loading && (
              <div className="flex items-center justify-center py-16">
                <span className="bb-body text-ink-soft text-sm">Cargando proyectos…</span>
              </div>
            )}

            {/* Table */}
            {!loading && (
              <Card padding="p-0" plainBelow="md" className="overflow-hidden max-md:overflow-visible">
                <DataTable<ProjectRow>
                  inicial={PRESENTACION ? 12 : undefined}
                  columns={COLUMNS}
                  rows={filtered}
                  getRowKey={(r) => r.id}
                  onRowClick={(r) => setSelectedId((prev) => (prev === r.id ? null : r.id))}
                  emptyMessage={
                    search
                      ? `Sin resultados para "${search}"`
                      : 'Aún no hay proyectos registrados'
                  }
                />
              </Card>
            )}
          </div>
        </div>

        {/* Detail panel */}
        <ProjectDetailPanel
          projectId={selectedId}
          onClose={() => setSelectedId(null)}
        />
      </div>

      {/* Verificar un proyecto referido: el formulario de siempre, ya rellenado */}
      {verificando && (
        <NewProjectModal
          title="Verificar proyecto referido"
          hint={`Captado por BlackBelt Institute${verificando.referido_por_nombre ? ` (${verificando.referido_por_nombre})` : ''}. Revisa y completa los datos: al crear el proyecto, el referido queda aprobado.`}
          initial={{
            newClientName: verificando.cliente_nombre,
            newClientDocNumber: verificando.cliente_doc ?? '',
            newClientType: verificando.cliente_tipo,
            newClientPhone: verificando.cliente_telefono ?? '',
            newClientEmail: verificando.cliente_correo ?? '',
            name: verificando.proyecto_nombre,
            service: verificando.servicio ?? '',
            contractedAmount: verificando.monto_estimado != null ? String(verificando.monto_estimado) : '',
            notes: [`Referido por BlackBelt Institute${verificando.referido_por_nombre ? ` (${verificando.referido_por_nombre})` : ''}.`, verificando.descripcion].filter(Boolean).join(' '),
          }}
          initialUnitCode="UN03"
          onClose={() => setVerificando(null)}
          onCreated={(projectId) => { const r = verificando; setVerificando(null); void referidoCreado(r, projectId); }}
        />
      )}

      {/* New project modal */}
      {showModal && (
        <NewProjectModal
          onClose={() => setShowModal(false)}
          onCreated={() => { refetch(); setShowModal(false); }}
        />
      )}
    </div>
  );
}
