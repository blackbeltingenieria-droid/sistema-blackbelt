import { todayIso } from '../../lib/autofill';
import { useAuth } from '../auth/hooks/useAuth';
import { useValidaGastos } from '../equipo/datos/servicio';
import { PRESENTACION } from '../../lib/demo-mode';
import { Coincidencias } from './components/Coincidencias';
import { isSupabaseConfigured } from '../../lib/supabase';
import { BandejaGastos } from '../procesos/areas/BandejaGastos';
import { BandejaGastosDemo } from '../procesos/areas/BandejaGastosDemo';
// features/movements/MovementsPage.tsx
// Ingresos y egresos. Vista simple por defecto: una fila por evento (el pago/cobro enlazado va
// dentro), registro rápido y explicaciones en palabras simples. La "Vista contable" muestra
// todas las filas del libro único del Modelo C, como antes.

import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ArrowDownLeft, ArrowUpRight, Pencil, Plus, Scale, TrendingDown, TrendingUp, Check } from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { Pildora } from '../../components/ui/visual';
import { DataTable, type Column } from '../../components/ui/DataTable';
import { ErrorBanner } from '../../components/ui/ErrorBanner';
import { KpiCard } from '../../components/ui/KpiCard';
import { MonthSelect } from '../../components/ui/MonthSelect';
import { PageHeader } from '../../components/ui/PageHeader';
import { currentMonth, formatDateShort, formatPen } from '../../lib/format';
import { MOVEMENT_STATUS, RECORD_TYPE } from '../../types/database';
import { UnitBadge } from '../catalogs/components/UnitBadge';
import { MovementFormModal } from './components/MovementFormModal';
import { ControlBadge, StatusBadge } from './components/MovementBadges';
import { QuickMovementModal, type LaborOption } from './components/QuickMovementModal';
import { buildLaborReport } from '../labor/domain/labor';
import { getLaborContracts } from '../labor/services/labor-service';
import type { DbLaborContract } from '../../types/database';
import { isEligible } from './domain/movement-rules';
import {
  CONTROL_HELP, SIMPLE_TYPE, buildConceptMemory, groupEvents, lastPaymentMethod, isQuickEditable, projectIncomeFill, quickInputFromMovement,
  type EventGroup, type QuickCatalogs, type QuickEntryInput,
} from './domain/quick-entry';
import { useMovementCatalogs } from './hooks/useMovementCatalogs';
import { useMovements } from './hooks/useMovements';
import {
  createMovement, createQuickMovement, deleteMovement, deleteQuickEvent, setEventStatus, setMovementStatus,
  updateMovement, updateQuickMovement,
} from './services/movement-service';
import type { MovementFormValues, MovementRow } from './types';
import { useAvisos, useDialogos } from '../../components/ui/kit';

import { Cargando } from '../../components/ui/Cargando';

const ALL = '';
type Event = EventGroup<MovementRow>;
type Modal =
  | { kind: 'none' }
  | { kind: 'quick'; event: Event | null; prefill?: QuickEntryInput }
  | { kind: 'full'; movement: MovementRow | null };

const btn = 'bt';

const EnBandeja = () => <a className="bt liso" href="#gastos-por-validar" onClick={(e) => e.stopPropagation()}>En la bandeja</a>;

export function MovementsPage() {
  const {user}=useAuth();
  const gerencia=useValidaGastos(user?.id);
  const { rows, loading, error, refetch } = useMovements();
  const catalogs = useMovementCatalogs();
  const [month, setMonth] = useState(((PRESENTACION || isSupabaseConfigured()) && new URLSearchParams(window.location.search).get('procesos')) || currentMonth());
  const [view, setView] = useState<'simple' | 'contable'>('simple');
  const [kindFilter, setKindFilter] = useState<'' | 'in' | 'out'>(ALL);
  const [onlyPending, setOnlyPending] = useState(false);
  const [modal, setModal] = useState<Modal>({ kind: 'none' });
  const [actionError, setActionError] = useState<string | null>(null);
  // filtros de la vista contable
  const [recordType, setRecordType] = useState(ALL);
  const [status, setStatus] = useState(ALL);
  const [unit, setUnit] = useState(ALL);

  // "Registrar pago" desde Clientes y Proyectos: abre el formulario ya lleno con lo que falta pagar.
  const [params, setParams] = useSearchParams();
  useEffect(() => {
    const id = Number(params.get('cobrar'));
    if (!id || catalogs.loading) return;
    const p = catalogs.projects.find((x) => x.id === id);
    if (p) {
      const f = projectIncomeFill(p, p.pendingBalance);
      setModal({
        kind: 'quick', event: null,
        prefill: {
          kind: 'INGRESO', date: todayIso(), amount: f.amount, concept: f.concept, settled: true,
          paymentMethod: null, counterparty: f.counterparty, unitId: f.unitId, projectId: p.id, categoryId: null,
        },
      });
    }
    setParams({}, { replace: true });
  }, [params, catalogs.loading, catalogs.projects, setParams]);

  // "Pagar este mes" desde Servicios y marketing: copia el último pago de ese servicio con la fecha de hoy.
  useEffect(() => {
    const id = Number(params.get('repetir'));
    if (!id || catalogs.loading || loading) return;
    const ev = groupEvents(rows).find((e) => e.main.id === id);
    if (ev) {
      const base = quickInputFromMovement(ev.main, true, {
        units: catalogs.units, areas: catalogs.areas, categories: catalogs.categories, projects: catalogs.projects,
      });
      setModal({
        kind: 'quick', event: null,
        prefill: { ...base, operacion:undefined, comprobante:null, date: todayIso(), settled: true, paymentMethod: ev.pair?.payment_method ?? base.paymentMethod, notes: null },
      });
    }
    setParams({}, { replace: true });
  }, [params, rows, loading, catalogs.loading, catalogs.units, catalogs.areas, catalogs.categories, catalogs.projects, setParams]);

  // Contratos de mano de obra (para "¿Es pago a un colaborador?" en el egreso).
  const [laborContracts, setLaborContracts] = useState<DbLaborContract[]>([]);
  useEffect(() => { getLaborContracts().then(setLaborContracts).catch(() => setLaborContracts([])); }, [rows]);
  const laborOptions: LaborOption[] = useMemo(() => {
    const corp = catalogs.units.find((u) => u.code === 'CORP')?.id;
    return buildLaborReport(laborContracts, rows, todayIso()).rows.map((r) => ({
      code: r.contract.code, worker: r.contract.worker_name, service: r.contract.service, pending: r.pending,
      unitId: r.contract.business_unit_id === corp ? null : r.contract.business_unit_id, projectId: r.contract.project_id,
    }));
  }, [laborContracts, rows, catalogs.units]);

  const quickCatalogs: QuickCatalogs = {
    units: catalogs.units, areas: catalogs.areas, categories: catalogs.categories, projects: catalogs.projects,
  };

  const months = useMemo(() => {
    const set = new Set(rows.map((r) => r.mes).filter(Boolean));
    set.add(currentMonth());
    return [...set].sort().reverse();
  }, [rows]);

  const corpId = catalogs.units.find((u) => u.code === 'CORP')?.id;
  const memory = useMemo(() => buildConceptMemory(rows, corpId), [rows, corpId]);
  const defaultPayment = useMemo(() => lastPaymentMethod(rows), [rows]);

  const monthRows = rows.filter((r) => month === ALL || r.mes === month);
  const events = useMemo(() => groupEvents(monthRows), [monthRows]);
  const counts = (e: Event) => isEligible(e.main);
  const visibleEvents = events.filter(
    (e) =>
      (kindFilter === ALL || (kindFilter === 'in' ? SIMPLE_TYPE[e.main.record_type].sign > 0 : SIMPLE_TYPE[e.main.record_type].sign < 0)) &&
      (!onlyPending || !counts(e)),
  ).sort((a, b) => b.main.movement_date.localeCompare(a.main.movement_date) || b.main.id - a.main.id);
  const entered = events.filter((e) => counts(e) && e.main.record_type === RECORD_TYPE.INGRESO_RECONOCIDO).reduce((a, e) => a + e.main.amount, 0);
  const spent = events.filter((e) => counts(e) && e.main.record_type === RECORD_TYPE.COSTO_RECONOCIDO).reduce((a, e) => a + e.main.amount, 0);
  const notCounting = events.filter((e) => !counts(e)).length;

  const dialogo = useDialogos();
  const avisos = useAvisos();
  async function run(action: () => Promise<unknown>, exito?: string) {
    setActionError(null);
    try {
      await action();
      await refetch();
      if (exito) avisos.ok(exito);
    } catch (e) {
      setActionError(e instanceof Error ? e.message : 'No se pudo completar la acción.');
    }
  }

  const idsOf = (e: Event) => [e.main.id, ...(e.pair ? [e.pair.id] : [])];
  // En la demo completa, los gastos solo los valida Gerencia y los que nacen en Procesos se resuelven en su bandeja.
  const puedeValidar = !PRESENTACION || gerencia;
  const enBandeja = (r: MovementRow) => !!(r.procesoDemo || r.vinculo);
  const openEvent = (e: Event) => enBandeja(e.main) ? document.getElementById('gastos-por-validar')?.scrollIntoView() :
    setModal(isQuickEditable(e.main.record_type) ? { kind: 'quick', event: e } : { kind: 'full', movement: e.main });

  const simpleColumns: Column<Event>[] = [
    {
      key: 'what', header: 'Qué fue', mobile: 'title',
      render: (e) => (
        <div className="flex items-center gap-3">
          <span className={`ic ${SIMPLE_TYPE[e.main.record_type].sign > 0 ? 'kpi-verde' : 'kpi-dorado'}`}>{SIMPLE_TYPE[e.main.record_type].sign > 0 ? <ArrowDownLeft size={22} aria-hidden /> : <ArrowUpRight size={22} aria-hidden />}</span>
          <div className="min-w-0">
            <p className="font-semibold text-ink">{e.main.detail || e.main.counterparty || SIMPLE_TYPE[e.main.record_type].label}</p>
            <p className="kpi-nota">{SIMPLE_TYPE[e.main.record_type].label}, {formatDateShort(e.main.movement_date)} · {e.main.movement_code}{e.main.operacion&&' · Op. '+e.main.operacion}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'for', header: 'Para', mobile: 'key',
      render: (e) => e.main.unitCode === 'CORP'
        ? <span className="bb-body text-xs text-ink">Toda la empresa</span>
        : (
          <span className="bb-body text-xs text-ink">
            <span className="inline-block w-2.5 h-2.5 rounded-full mr-1.5 align-middle" style={{ backgroundColor: e.main.unitColor }} />
            {e.main.unitName}
          </span>
        ),
    },
    {
      key: 'amount', header: 'Monto', mobile: 'highlight', className: 'text-right',
      render: (e) => {
        const sign = SIMPLE_TYPE[e.main.record_type].sign;
        return <span className={`text-lg font-semibold whitespace-nowrap ${sign > 0 ? 'text-ok' : 'text-ink'}`}>{sign > 0 ? '+' : '−'} {formatPen(e.main.amount)}</span>;
      },
    },
    {
      key: 'state', header: 'Estado', mobile: 'key', mobileFull: true,
      render: (e) => <EventState event={e} />,
    },
    {
      key: 'actions', header: '', mobile: 'action',
      render: (e) => enBandeja(e.main) ? <EnBandeja/> : (
        <div className="flex flex-wrap gap-2" onClick={(ev) => ev.stopPropagation()}>
          <button type="button" className={btn} onClick={() => openEvent(e)}><Pencil size={17} aria-hidden />Editar</button>
          {e.main.status === MOVEMENT_STATUS.BORRADOR && e.main.control === 'OK' && puedeValidar && (
            <button type="button" className={btn} onClick={() => void run(() => setEventStatus(idsOf(e), MOVEMENT_STATUS.VALIDADO))}><Check size={17} aria-hidden />Validar</button>
          )}
        </div>
      ),
    },
  ];

  const accountingColumns: Column<MovementRow>[] = [
    {
      key: 'code', header: 'Movimiento', mobile: 'title',
      render: (r) => (
        <div>
          <p className="bb-mono text-xs font-medium text-ink">{r.movement_code}</p>
          <p className="bb-mono text-[length:var(--fs-mini)] text-ink-soft">{formatDateShort(r.movement_date)}</p>
        </div>
      ),
    },
    { key: 'type', header: 'Tipo', mobile: 'key', render: (r) => <span className="bb-mono text-[length:var(--fs-mini)] text-ink">{r.record_type}</span> },
    { key: 'unit', header: 'Unidad', mobile: 'key', render: (r) => <UnitBadge code={r.unitCode} name={r.unitName} color={r.unitColor} showName={false} size="xs" /> },
    { key: 'dims', header: 'Área · Categoría', mobile: 'key', render: (r) => <span className="bb-mono text-xs text-ink">{r.areaCode} · {r.categoryCode}</span> },
    { key: 'class', header: 'Clase', mobile: 'detail', render: (r) => <span className="bb-mono text-xs text-ink">{r.expense_class}</span> },
    {
      key: 'detail', header: 'Detalle', mobile: 'detail',
      render: (r) => <span className="bb-body text-xs text-ink-soft">{[r.counterparty, r.detail, r.projectCode, r.operacion&&'Op. '+r.operacion].filter(Boolean).join(' · ') || '—'}</span>,
    },
    { key: 'amount', header: 'Importe', mobile: 'highlight', className: 'text-right', render: (r) => <span className="bb-mono text-sm font-medium text-ink">{formatPen(r.amount)}</span> },
    {
      key: 'state', header: 'Estado / Control', mobile: 'key', mobileFull: true,
      render: (r) => <div className="flex flex-wrap gap-1.5"><StatusBadge status={r.status} /><ControlBadge control={r.control} /></div>,
    },
    {
      key: 'actions', header: 'Acciones', mobile: 'action',
      render: (r) => enBandeja(r) ? <EnBandeja/> : (
        <div className="flex gap-2" onClick={(e) => e.stopPropagation()}>
          {puedeValidar && <button type="button" className={btn}
            onClick={() => void run(() => setMovementStatus(r.id, r.status === 'VALIDADO' ? 'BORRADOR' : 'VALIDADO'), r.status === 'VALIDADO' ? `${r.movement_code} pasó a borrador.` : `${r.movement_code} validado.`)}>
            {r.status === 'VALIDADO' ? 'A borrador' : 'Validar'}
          </button>}
          <button type="button" className={btn} onClick={() => setModal({ kind: 'full', movement: r })}>Editar</button>
          {r.status === 'BORRADOR' && (
            <button type="button" className={`${btn} text-rust`} aria-label={`Eliminar ${r.movement_code}`}
              onClick={async () => {
                if (!(await dialogo.confirmar({ titulo: `¿Eliminar ${r.movement_code}?`, texto: 'Es un borrador: se elimina y no queda en los reportes.', boton: 'Eliminar', peligro: true }))) return;
                void run(() => deleteMovement(r.id), `${r.movement_code} eliminado.`);
              }}>
              Eliminar
            </button>
          )}
        </div>
      ),
    },
  ];
  const accountingRows = monthRows.filter(
    (r) => (recordType === ALL || r.record_type === recordType) && (status === ALL || r.status === status) && (unit === ALL || r.unitCode === unit),
  );

  async function submitQuick(input: QuickEntryInput) {
    if (modal.kind === 'quick' && modal.event) await updateQuickMovement(modal.event.main, modal.event.pair, input, quickCatalogs,gerencia);
    else await createQuickMovement(input, quickCatalogs,gerencia);
    await refetch();
    catalogs.refetch();
  }
  async function submitFull(values: MovementFormValues) {
    if (modal.kind === 'full' && modal.movement) await updateMovement(modal.movement.id, values,gerencia);
    else await createMovement(values,gerencia);
    await refetch();
  }

  return (
    <div className="min-h-screen bg-canvas">
      <div className="pg">
        <PageHeader
          title="Ingresos y egresos"
          actions={
            <button type="button" onClick={() => setModal({ kind: 'quick', event: null })} data-testid="quick-open"
              className="bt pri">
              <Plus size={20} aria-hidden />Registrar
            </button>
          }
        />

        {PRESENTACION?<BandejaGastosDemo rows={rows} refetch={refetch} mes={month}/>:isSupabaseConfigured()&&<BandejaGastos rows={rows} refetch={refetch} mes={month}/>}
        {(PRESENTACION||isSupabaseConfigured())&&<Coincidencias rows={monthRows} refetch={refetch}/>}
        {(error || catalogs.error) && <ErrorBanner message={(error ?? catalogs.error) as string} onRetry={() => void refetch()} />}
        {actionError && <ErrorBanner message={actionError} onClose={() => setActionError(null)} />}

        <div className="flex flex-wrap items-end gap-3 mb-4">
          <div className="w-full sm:w-60"><MonthSelect id="f-month" value={month} months={months} onChange={setMonth} includeAll /></div>
          {view === 'simple' && <div className="flex flex-wrap gap-2" role="group" aria-label="Qué mostrar">
            {([[ALL, 'Todo'], ['in', 'Ingresos'], ['out', 'Egresos']] as const).map(([k, texto]) =>
              <button type="button" key={texto} className="bt op" aria-pressed={!onlyPending && kindFilter === k} onClick={() => { setKindFilter(k); setOnlyPending(false); }}>{texto}</button>)}
            {(notCounting > 0 || onlyPending) && <button type="button" className="bt op" aria-pressed={onlyPending} onClick={() => { setKindFilter(ALL); setOnlyPending(!onlyPending); }}>Por revisar ({notCounting})</button>}
          </div>}
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-5 [&>*:last-child]:col-span-2 sm:[&>*:last-child]:col-span-1">
          <KpiCard label="Ingresos" value={formatPen(entered)} icono={TrendingUp} tono="verde" />
          <KpiCard label="Egresos" value={formatPen(spent)} icono={TrendingDown} tono="dorado" />
          <KpiCard label={entered - spent < 0 ? 'Faltó' : 'Quedó'} value={formatPen(Math.abs(entered - spent))} icono={Scale} tono={entered - spent < 0 ? 'rojo' : 'azul'} />
        </div>

        {view === 'contable' && <Card className="mb-4" padding="p-3 sm:p-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                <div>
                  <label className="bb-label" htmlFor="f-type">Tipo</label>
                  <select id="f-type" className="bb-input !bg-paper" value={recordType} onChange={(e) => setRecordType(e.target.value)}>
                    <option value={ALL}>Todos</option>
                    {Object.values(RECORD_TYPE).map((t) => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>
                <div>
                  <label className="bb-label" htmlFor="f-status">Estado</label>
                  <select id="f-status" className="bb-input !bg-paper" value={status} onChange={(e) => setStatus(e.target.value)}>
                    <option value={ALL}>Todos</option>
                    <option value="BORRADOR">BORRADOR</option>
                    <option value="VALIDADO">VALIDADO</option>
                  </select>
                </div>
                <div>
                  <label className="bb-label" htmlFor="f-unit">Unidad</label>
                  <select id="f-unit" className="bb-input !bg-paper" value={unit} onChange={(e) => setUnit(e.target.value)}>
                    <option value={ALL}>Todas</option>
                    {catalogs.units.map((u) => <option key={u.id} value={u.code}>{u.code}</option>)}
                  </select>
                </div>
          </div>
        </Card>}

        <Card padding="p-0" plainBelow="xl">
          {loading ? (
            <Cargando tipo="lista" />
          ) : view === 'simple' ? (
            <DataTable
              columns={simpleColumns}
              inicial={PRESENTACION ? 20 : 50}
              rows={visibleEvents}
              getRowKey={(e) => e.main.id}
              onRowClick={openEvent}
              emptyMessage="No hay registros este mes. Pulsa «Registrar» para agregar el primero."
              cardsBelow="xl"
            />
          ) : (
            <DataTable
              columns={accountingColumns}
              inicial={50}
              rows={accountingRows}
              getRowKey={(r) => r.id}
              onRowClick={(r) => (enBandeja(r) ? document.getElementById('gastos-por-validar')?.scrollIntoView() : setModal({ kind: 'full', movement: r }))}
              emptyMessage="No hay movimientos con estos filtros."
              cardsBelow="xl"
            />
          )}
        </Card>
        <button type="button" className="bt liso mt-4" data-testid="toggle-view" onClick={() => setView(view === 'simple' ? 'contable' : 'simple')}>
          {view === 'simple' ? 'Ver vista contable' : 'Volver a la vista simple'}
        </button>
      </div>

      {modal.kind === 'quick' && !catalogs.loading && (
        <QuickMovementModal
          catalogs={quickCatalogs}
          initial={modal.event ? quickInputFromMovement(modal.event.main, Boolean(modal.event.pair), quickCatalogs) : modal.prefill}
          editingCode={modal.event?.main.movement_code}
          memory={memory}
          defaultPaymentMethod={defaultPayment}
          laborOptions={laborOptions}
          onSubmit={submitQuick}
          onClose={() => setModal({ kind: 'none' })}
          onAdvanced={() => setModal({ kind: 'full', movement: null })}
          onDelete={modal.event ? async () => {
            const ev = modal.event as Event;
            await deleteQuickEvent(ev.main, ev.pair);
            await refetch();
            catalogs.refetch();
          } : undefined}
        />
      )}
      {modal.kind === 'full' && !catalogs.loading && (
        <MovementFormModal
          movement={modal.movement}
          units={catalogs.units}
          areas={catalogs.areas}
          categories={catalogs.categories}
          projects={catalogs.projects}
          onSubmit={submitFull}
          onClose={() => setModal({ kind: 'none' })}
        />
      )}
    </div>
  );
}

/** Estado en palabras: si cuenta, si ya se pagó y, si no cuenta, por qué. */
function EventState({ event: e }: { event: Event }) {
  const counts = isEligible(e.main);
  const isIncome = e.main.record_type === RECORD_TYPE.INGRESO_RECONOCIDO;
  const settledLabel = e.pair ? (isIncome ? 'Cobrado' : 'Pagado') : null;
  return (
    <div className="grid gap-1.5">
      <div className="flex flex-wrap gap-1.5">
        <Pildora tono={counts ? 'ok' : 'alerta'}>{counts ? 'Cuenta' : e.main.control === 'OK' ? 'Falta validar' : 'Revisar'}</Pildora>
        {settledLabel && <Pildora>{settledLabel}</Pildora>}
      </div>
      {!counts && e.main.control !== 'OK' && <p className="kpi-nota max-w-[260px]">{CONTROL_HELP[e.main.control]}</p>}
    </div>
  );
}
