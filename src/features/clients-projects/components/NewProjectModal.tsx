// features/clients-projects/components/NewProjectModal.tsx
// Modal with form to create a new project according to Modelo C schema.
// Talks to createProject() in the service layer, never to Supabase directly.

import { type FormEvent, useEffect, useState } from 'react';
import { ModalShell } from '../../../components/ui/ModalShell';
import { createProject, getBusinessUnits, getClients, getProjectRows } from '../services/project-service';
import { addMonths, nextCode, todayIso } from '../../../lib/autofill';
import { useAuth } from '../../auth/hooks/useAuth';
import { clientTypeFromDoc, lastUnitOfClient, suggestProjectName, suggestUnitCode, unidadUnica } from '../domain/project-defaults';
import type { ProjectRow } from '../types';
import type { BusinessUnit, Client, CreateProjectPayload } from '../types';
import { PROJECT_STATUS } from '../../../types/database';

/** Valores del formulario que se pueden dar ya rellenados (p. ej. un proyecto referido por BlackBelt Institute). */
export interface NewProjectInitial {
  newClientName?: string;
  newClientDocNumber?: string;
  newClientType?: string;
  newClientPhone?: string;
  newClientEmail?: string;
  name?: string;
  service?: string;
  contractedAmount?: string;
  notes?: string;
}

interface NewProjectModalProps {
  onClose: () => void;
  /** Recibe el id del proyecto creado. */
  onCreated: (projectId: number) => void;
  /** Datos ya rellenados: abre con «Nuevo cliente» y estos valores (se pueden corregir). */
  initial?: NewProjectInitial;
  /** Código de la unidad de negocio sugerida (p. ej. 'UN03'). */
  initialUnitCode?: string;
  title?: string;
  /** Texto de ayuda arriba del formulario. */
  hint?: string;
}

export function NewProjectModal({ onClose, onCreated, initial, initialUnitCode, title, hint }: NewProjectModalProps) {
  const { user } = useAuth();
  const [projects, setProjects]       = useState<ProjectRow[]>([]);
  // Campos que la persona cambió a mano (o que vinieron rellenados): esos ya no se rellenan solos.
  const [touched, setTouched]         = useState<Set<string>>(new Set(Object.keys(initial ?? {})));
  const [autoNote, setAutoNote]       = useState<string | null>(null);
  const [clients, setClients]         = useState<Client[]>([]);
  const [busUnits, setBusUnits]       = useState<BusinessUnit[]>([]);
  const [isNewClient, setIsNewClient] = useState(Boolean(initial?.newClientName));
  const [submitting, setSubmitting]   = useState(false);
  const [error, setError]             = useState<string | null>(null);
  const [success, setSuccess]         = useState(false);

  const [form, setForm] = useState<{
    code: string;
    clientId: string;
    newClientName: string;
    newClientDocNumber: string;
    newClientType: string;
    newClientPhone: string;
    newClientEmail: string;
    businessUnitId: string;
    name: string;
    service: string;
    manager: string;
    contractedAmount: string;
    startDate: string;
    endDate: string;
    status: string;
    notes: string;
  }>({
    code: '',              // se rellena con el siguiente código al cargar
    clientId: '',
    newClientName: '',
    newClientDocNumber: '',
    newClientType: 'Persona',
    newClientPhone: '',
    newClientEmail: '',
    businessUnitId: '',
    name: '',
    service: '',
    manager: (user && user.id !== 0 ? user.fullName : '').toUpperCase(),
    contractedAmount: '',
    startDate: todayIso(),
    endDate: addMonths(todayIso(), 3),
    status: PROJECT_STATUS.ACTIVO,
    notes: '',
    ...initial,
  });

  useEffect(() => {
    Promise.all([getClients(), getBusinessUnits(), getProjectRows()])
      .then(([c, b, p]) => {
        setClients(c);
        setBusUnits(b);
        setProjects(p);
        const unitId = initialUnitCode ? b.find((u) => u.code === initialUnitCode)?.id : unidadUnica(p);
        setForm((prev) => ({
          ...prev,
          code: prev.code || nextCode(p.map((x) => x.code), 'PRY', new Date().getFullYear()),
          businessUnitId: prev.businessUnitId || (unitId ? String(unitId) : ''),
        }));
      })
      .catch(() => {/* silent — seed already loaded */});
  }, [initialUnitCode]);

  /** Cambia un campo y rellena solos los que dependen de él (si no se tocaron a mano). */
  function handleChange(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) {
    const { name, value } = e.target;
    const nowTouched = new Set(touched).add(name);
    setTouched(nowTouched);
    setForm((prev) => {
      const next = { ...prev, [name]: value };
      const free = (field: string) => !nowTouched.has(field) || field === name;
      const notes: string[] = [];

      if (name === 'newClientDocNumber' && free('newClientType')) {
        const t = clientTypeFromDoc(value);
        if (t) { next.newClientType = t; notes.push(`tipo ${t} (por el ${t === 'Empresa' ? 'RUC' : 'DNI'})`); }
      }
      if (name === 'startDate' && value && !nowTouched.has('endDate')) {
        next.endDate = addMonths(value, 3);
        notes.push('fin a 3 meses');
      }
      if (['service', 'clientId', 'newClientName'].includes(name)) {
        const clientName = isNewClient ? next.newClientName : (clients.find((c) => String(c.id) === next.clientId)?.name ?? '');
        if (!nowTouched.has('businessUnitId')) {
          const code = suggestUnitCode(next.service);
          const byService = code ? busUnits.find((b) => b.code === code)?.id : undefined;
          const byClient = !isNewClient && next.clientId ? lastUnitOfClient(projects, Number(next.clientId)) : null;
          const unitId = byService ?? byClient;
          if (unitId) {
            next.businessUnitId = String(unitId);
            notes.push(`unidad ${busUnits.find((b) => b.id === unitId)?.name ?? ''} (${byService ? 'por el servicio' : 'la de sus proyectos anteriores'})`);
          }
        }
        if (!nowTouched.has('name') && (next.service || clientName)) next.name = suggestProjectName(next.service, clientName);
      }
      if (notes.length) setAutoNote(`Relleno automático: ${notes.join(' · ')}.`);
      return next;
    });
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    const payload: CreateProjectPayload = {
      code:               form.code.trim() || undefined,
      clientId:           isNewClient ? 'new' : Number(form.clientId),
      newClientName:      form.newClientName || undefined,
      newClientDocNumber: form.newClientDocNumber || undefined,
      newClientType:      form.newClientType || undefined,
      newClientPhone:     form.newClientPhone || undefined,
      newClientEmail:     form.newClientEmail || undefined,
      businessUnitId:     Number(form.businessUnitId),
      name:               form.name,
      service:            form.service,
      manager:            form.manager.trim() || undefined,
      contractedAmount:   parseFloat(form.contractedAmount),
      startDate:          form.startDate,
      endDate:            form.endDate,
      status:             form.status as CreateProjectPayload['status'],
      notes:              form.notes.trim() || undefined,
    };

    try {
      const projectId = await createProject(payload);
      setSuccess(true);
      setTimeout(() => { onCreated(projectId); onClose(); }, 1200);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Error al crear el proyecto. Verifica la conexión a Supabase.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  const inputCls = 'bb-input';
  const labelCls = 'bb-label';

  return (
    <ModalShell
      title={title ?? 'Nuevo proyecto'}
      onClose={onClose}
      maxWidth="max-w-lg"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="flex-1 min-h-[44px] sm:min-h-0 py-2.5 border border-line rounded-card bb-body text-sm text-ink-soft hover:text-ink hover:bg-canvas transition-colors"
          >
            Cancelar
          </button>
          <button
            type="submit"
            form="new-project-form"
            disabled={submitting || success}
            className="flex-1 min-h-[44px] sm:min-h-0 py-2.5 bg-gold text-ink rounded-card bb-body text-sm font-semibold hover:bg-gold/90 disabled:opacity-50 transition-colors shadow-sm"
          >
            {submitting ? 'Guardando…' : 'Crear proyecto'}
          </button>
        </>
      }
    >
        <form id="new-project-form" onSubmit={handleSubmit} className="space-y-4">
          {hint && <p className="bb-body text-xs text-ink-soft bg-gold/10 border border-gold/40 rounded-card px-3 py-2">{hint}</p>}
          {/* Client selector / toggle */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className={labelCls}>Cliente</label>
              <button
                type="button"
                onClick={() => setIsNewClient(!isNewClient)}
                className="bb-body text-xs text-gold hover:text-gold/80 transition-colors"
              >
                {isNewClient ? '← Seleccionar existente' : '+ Nuevo cliente'}
              </button>
            </div>

            {isNewClient ? (
              <div className="space-y-2.5 p-3 bg-canvas border border-line rounded-card">
                <div>
                  <label className="bb-label-xs text-ink-soft text-[length:var(--fs-mini)] mb-0.5 block">
                    Nombre o Razón Social
                  </label>
                  <input
                    name="newClientName"
                    value={form.newClientName}
                    onChange={handleChange}
                    placeholder="Ej. Empresa Minera Los Andes S.A."
                    className={inputCls}
                    required={isNewClient}
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-2">
                  <div>
                    <label className="bb-label-xs text-ink-soft text-[length:var(--fs-mini)] mb-0.5 block">
                      Tipo de cliente
                    </label>
                    <select
                      name="newClientType"
                      value={form.newClientType}
                      onChange={handleChange}
                      className={inputCls}
                    >
                      <option value="Persona">Persona</option>
                      <option value="Empresa">Empresa</option>
                    </select>
                  </div>
                  <div>
                    <label className="bb-label-xs text-ink-soft text-[length:var(--fs-mini)] mb-0.5 block">
                      DNI / RUC
                    </label>
                    <input
                      name="newClientDocNumber"
                      value={form.newClientDocNumber}
                      onChange={handleChange}
                      placeholder="Ej. 20601234567"
                      className={inputCls}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-2">
                  <div>
                    <label className="bb-label-xs text-ink-soft text-[length:var(--fs-mini)] mb-0.5 block">
                      WhatsApp / Teléfono
                    </label>
                    <input
                      name="newClientPhone"
                      value={form.newClientPhone}
                      onChange={handleChange}
                      inputMode="tel"
                      placeholder="Ej. 99999999"
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className="bb-label-xs text-ink-soft text-[length:var(--fs-mini)] mb-0.5 block">
                      Correo electrónico
                    </label>
                    <input
                      name="newClientEmail"
                      value={form.newClientEmail}
                      onChange={handleChange}
                      inputMode="email"
                      autoCapitalize="none"
                      placeholder="cliente@ejemplo.com"
                      className={inputCls}
                    />
                  </div>
                </div>
              </div>
            ) : (
              <select
                name="clientId"
                value={form.clientId}
                onChange={handleChange}
                className={inputCls}
                required={!isNewClient}
              >
                <option value="">Seleccionar cliente…</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} {c.doc_number ? `(${c.doc_number})` : ''}
                  </option>
                ))}
              </select>
            )}
          </div>

          {autoNote && (
            <p className="bb-body text-xs text-belt-en_revision" data-testid="project-autofill">✓ {autoNote} Puedes cambiarlo.</p>
          )}

          {/* Business unit (Modelo C) */}
          <div>
            <label className={labelCls}>Unidad de negocio</label>
            <select
              name="businessUnitId"
              value={form.businessUnitId}
              onChange={handleChange}
              className={inputCls}
              required
            >
              <option value="">Seleccionar unidad…</option>
              {busUnits.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.code} · {b.name}
                </option>
              ))}
            </select>
          </div>

          {/* Code + Project name */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-2">
            <div>
              <label className={labelCls}>Código (automático)</label>
              <input
                name="code"
                value={form.code}
                onChange={handleChange}
                placeholder="PRY-2026-001"
                className={inputCls}
              />
            </div>
            <div className="sm:col-span-2">
              <label className={labelCls}>Nombre del proyecto</label>
              <input
                name="name"
                value={form.name}
                onChange={handleChange}
                placeholder="Ej. Optimización de planta Norte"
                className={inputCls}
                required
              />
            </div>
          </div>

          {/* Service & Responsable */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-3">
            <div>
              <label className={labelCls}>Servicio</label>
              <input
                name="service"
                value={form.service}
                onChange={handleChange}
                placeholder="Ej. DESARROLLO DE TESIS"
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Responsable (opcional)</label>
              <input
                name="manager"
                value={form.manager}
                onChange={handleChange}
                placeholder="Ej. HENRY TORRES RIVERA"
                className={inputCls}
              />
            </div>
          </div>

          {/* Contracted amount */}
          <div>
            <label className={labelCls}>Monto contratado (S/.)</label>
            <input
              type="number"
              inputMode="decimal"
              name="contractedAmount"
              value={form.contractedAmount}
              onChange={handleChange}
              placeholder="0.00"
              min="0"
              step="0.01"
              className={inputCls}
              required
            />
          </div>

          {/* Dates */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-3">
            <div>
              <label className={labelCls}>Fecha de inicio</label>
              <input
                type="date"
                name="startDate"
                value={form.startDate}
                onChange={handleChange}
                className={inputCls}
                required
              />
            </div>
            <div>
              <label className={labelCls}>Fecha de fin prevista</label>
              <input
                type="date"
                name="endDate"
                value={form.endDate}
                onChange={handleChange}
                className={inputCls}
                required
              />
            </div>
          </div>

          {/* Status */}
          <div>
            <label className={labelCls}>Estado inicial</label>
            <select
              name="status"
              value={form.status}
              onChange={handleChange}
              className={inputCls}
            >
              <option value={PROJECT_STATUS.ACTIVO}>Activo</option>
              <option value={PROJECT_STATUS.FINALIZADO}>Culminado</option>
              <option value={PROJECT_STATUS.CANCELADO}>Cancelado</option>
            </select>
            <p className="kpi-nota mt-1">Pasa solo a «Culminado» cuando se paga completo.</p>
          </div>

          {/* Notes */}
          <div>
            <label className={labelCls}>Observación / alcance (opcional)</label>
            <textarea
              name="notes"
              value={form.notes}
              onChange={handleChange}
              placeholder="Detalle o alcance del contrato…"
              rows={2}
              className={inputCls}
            />
          </div>

          {/* Error message */}
          {error && (
            <div className="p-3 bg-rust/10 border border-rust/30 rounded-card">
              <p className="bb-body text-rust text-xs">{error}</p>
            </div>
          )}

          {/* Success message */}
          {success && (
            <div className="p-3 bg-belt-activo/10 border border-belt-activo/30 rounded-card">
              <p className="bb-body text-belt-activo text-xs font-medium">
                ✓ Proyecto creado exitosamente
              </p>
            </div>
          )}

        </form>
    </ModalShell>
  );
}
