export { justificar } from '../../procesos/areas/gastos';
import { enlaces, operaciones } from '../../procesos/areas/gastos';
// features/movements/services/movement-service.ts
// Capa de datos del libro único de movimientos. Los componentes nunca llaman a supabase.from().
// Sin Supabase configurado (desarrollo local) opera sobre datos de ejemplo en memoria.
// `mes` y `control` se calculan aquí (dominio) y nunca se guardan.

import { isSupabaseConfigured, supabase } from '../../../lib/supabase';
import { MOVEMENT_STATUS, RECORD_TYPE } from '../../../types/database';
import type { DbMovement, MovementStatus } from '../../../types/database';
import { getAreas, getBusinessUnits, getCostCategories } from '../../catalogs/services/catalog-service';
import { addProjectPayment, getProjectRows, removeProjectPayment } from '../../clients-projects/services/project-service';
import { enrichMovement, nextMovementCode } from '../domain/movement-rules';
import { validateMovementForm } from '../domain/movement-validation';
import { buildCashPair, buildMainMovement, type QuickCatalogs, type QuickEntryInput } from '../domain/quick-entry';
import type { EnrichedMovement, MovementFormValues, MovementRow } from '../types';
import { SEED_MOVEMENTS } from './seed-data';

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- patrón del proyecto: filas tipadas en types/database.ts
const sb = () => supabase as any;

const mem: { rows: DbMovement[] } = { rows: SEED_MOVEMENTS.map((r) => ({ ...r })) };

function toRow(r: DbMovement): DbMovement {
  return { ...r, amount: Number(r.amount) };
}

async function fetchRaw(): Promise<DbMovement[]> {
  if (!isSupabaseConfigured()) return mem.rows.map((r) => ({ ...r }));
  const { data, error } = await sb().from('movements').select('*').order('movement_date', { ascending: false }).order('id', { ascending: false });
  if (error) throw new Error(`getMovements: ${error.message}`);
  return ((data ?? []) as DbMovement[]).map(toRow);
}

/** Movimientos con mes/control calculados. Base de presupuestos, resultados, caja y dashboard. */
export async function getMovements(): Promise<EnrichedMovement[]> {
  const [raw, units] = await Promise.all([fetchRaw(), getBusinessUnits()]);
  const codeById = new Map(units.map((u) => [u.id, u.code]));
  return raw.map((r) => enrichMovement(r, codeById.get(r.business_unit_id) ?? '—'));
}

/** Filas para el listado: movimientos enriquecidos + nombres de catálogo. */
export async function getMovementRows(): Promise<MovementRow[]> {
  const [movs, units, areas, cats, projects] = await Promise.all([
    getMovements(), getBusinessUnits(), getAreas(), getCostCategories(), getProjectRows(),
  ]);
  const [vinculos,banco]=isSupabaseConfigured()?await Promise.all([enlaces(),operaciones()]):[null,null];
  const u = new Map(units.map((x) => [x.id, x]));
  const a = new Map(areas.map((x) => [x.id, x]));
  const c = new Map(cats.map((x) => [x.id, x]));
  const p = new Map(projects.map((x) => [x.id, x]));
  return movs.map((r) => ({
    ...r,
    ...banco?.[r.id],vinculo:vinculos?.[r.id],
    unitName: u.get(r.business_unit_id)?.name ?? '—',
    unitColor: u.get(r.business_unit_id)?.color ?? '',
    areaCode: a.get(r.area_id)?.code ?? '—',
    categoryCode: c.get(r.cost_category_id)?.code ?? '—',
    projectCode: r.project_id ? (p.get(r.project_id)?.code ?? null) : null,
  }));
}

function assertValid(values: MovementFormValues): void {
  const errors = validateMovementForm(values);
  const first = Object.values(errors)[0];
  if (first) throw new Error(first);
}

async function guardarCosto(valores:MovementFormValues & {movement_code?:string},editar:number|null){
  const {data,error}=await sb().schema('procesos').rpc('costo_finanzas',{valores,editar}).single();
  if(error?.code==='P4101')throw Error('Esta operación ya existe o es inválida. Verifique su número bancario.');
  if(error?.code==='P4102'||error?.code==='P4103')throw Error('Gasto coincidente. Solo Henry puede justificarlo con una operación distinta y un motivo de al menos 10 caracteres.');
  if(error?.code==='23505')throw Error('Posible duplicado. Revise el comprobante, fecha, concepto e importe en Finanzas.');
  if(error||!data)throw Error('No se pudo guardar el costo. Revise su clasificación y permisos.');
  return toRow(data);
}

export async function createMovement(values: MovementFormValues): Promise<DbMovement> {
  assertValid(values);
  const existing = await fetchRaw();
  const code = nextMovementCode(existing.map((r) => r.movement_code), values.movement_date);

  if (!isSupabaseConfigured()) {
    const nextId = mem.rows.reduce((mx, r) => Math.max(mx, r.id), 0) + 1;
    const row: DbMovement = { id: nextId, movement_code: code, ...values, created_at: new Date().toISOString() };
    mem.rows.push(row);
    return { ...row };
  }

  if(values.record_type==='COSTO_RECONOCIDO')return guardarCosto({...values,movement_code:code},null);
  const { data, error } = await sb().from('movements').insert({ movement_code: code, ...values }).select().single();
  if (error) throw new Error(`createMovement: ${error.message}`);
  return toRow(data as DbMovement);
}

export async function updateMovement(id: number, values: MovementFormValues): Promise<DbMovement> {
  assertValid(values);
  if (!isSupabaseConfigured()) {
    const i = mem.rows.findIndex((r) => r.id === id);
    if (i < 0) throw new Error('Movimiento no encontrado.');
    mem.rows[i] = { ...mem.rows[i], ...values, updated_at: new Date().toISOString() };
    return { ...mem.rows[i] };
  }
  if(values.record_type==='COSTO_RECONOCIDO')return guardarCosto(values,id);
  const { data, error } = await sb().from('movements')
    .update({ ...values, updated_at: new Date().toISOString() }).eq('id', id).select().single();
  if (error) throw new Error(`updateMovement: ${error.message}`);
  return toRow(data as DbMovement);
}

export async function setMovementStatus(id: number, status: MovementStatus): Promise<void> {
  if (!isSupabaseConfigured()) {
    const i = mem.rows.findIndex((r) => r.id === id);
    if (i < 0) throw new Error('Movimiento no encontrado.');
    mem.rows[i] = { ...mem.rows[i], status, updated_at: new Date().toISOString() };
    return;
  }
  if(status==='VALIDADO'&&(await enlaces())[id])throw Error('Valide este gasto desde Gastos de Procesos para revisar sus coincidencias.');
  const { error } = await sb().from('movements')
    .update({ status, updated_at: new Date().toISOString() }).eq('id', id);
  if (error) throw new Error(`setMovementStatus: ${error.message}`);
}

/** Solo se pueden eliminar borradores; un movimiento VALIDADO debe pasarse a BORRADOR antes. */
export async function deleteMovement(id: number): Promise<void> {
  const current = (await fetchRaw()).find((r) => r.id === id);
  if (!current) throw new Error('Movimiento no encontrado.');
  if (current.status === MOVEMENT_STATUS.VALIDADO) {
    throw new Error('No se puede eliminar un movimiento VALIDADO: vuelve a BORRADOR primero.');
  }
  if (!isSupabaseConfigured()) {
    mem.rows = mem.rows.filter((r) => r.id !== id);
    return;
  }
  const { error } = await sb().from('movements').delete().eq('id', id);
  if (error) throw new Error(`deleteMovement: ${error.message}`);
}

// ─── Registro rápido (ingreso/egreso + cobro/pago enlazado) ──────────────────
// Usa las mismas funciones de arriba: las reglas del Modelo C no cambian.

type EventMain = Pick<DbMovement, 'id' | 'movement_code' | 'record_type' | 'project_id'>;
type EventPair = Pick<DbMovement, 'id' | 'movement_date' | 'amount'>;

const isProjectIncome = (m: Pick<DbMovement, 'record_type' | 'project_id'>) =>
  m.record_type === RECORD_TYPE.INGRESO_RECONOCIDO && m.project_id !== null;

/** Crea el ingreso/gasto y, si ya se cobró/pagó, su fila de caja enlazada.
 *  Si es el cobro de un proyecto, también lo anota en los pagos del proyecto (baja el "falta pagar"). */
export async function createQuickMovement(input: QuickEntryInput, c: QuickCatalogs): Promise<DbMovement> {
  const main = await createMovement(buildMainMovement(input, c));
  if (input.settled) {
    await createMovement(buildCashPair(main, main.movement_code, c));
    if (isProjectIncome(main)) {
      await addProjectPayment({ project_id: main.project_id as number, amount: main.amount, payment_date: main.movement_date, payment_method: main.payment_method });
    }
  }
  return main;
}

/** Edita un evento del formulario rápido y crea, actualiza o quita su cobro/pago (y el pago del proyecto). */
export async function updateQuickMovement(main: EventMain, pair: EventPair | null, input: QuickEntryInput, c: QuickCatalogs): Promise<void> {
  if (pair && isProjectIncome(main)) {
    await removeProjectPayment({ project_id: main.project_id as number, amount: pair.amount, payment_date: pair.movement_date });
  }
  const values = buildMainMovement(input, c);
  await updateMovement(main.id, values);
  let cashDate: string | null = null;
  if (input.settled && pair) {
    await updateMovement(pair.id, buildCashPair(values, main.movement_code, c, pair.movement_date));
    cashDate = pair.movement_date;
  } else if (input.settled) {
    await createMovement(buildCashPair(values, main.movement_code, c));
    cashDate = values.movement_date;
  } else if (pair) {
    await setMovementStatus(pair.id, MOVEMENT_STATUS.BORRADOR);
    await deleteMovement(pair.id);
  }
  if (cashDate && isProjectIncome(values)) {
    await addProjectPayment({ project_id: values.project_id as number, amount: values.amount, payment_date: cashDate, payment_method: values.payment_method });
  }
}

/** Elimina el evento completo (ingreso/gasto + cobro/pago + pago del proyecto). */
export async function deleteQuickEvent(main: EventMain, pair: EventPair | null): Promise<void> {
  if(isSupabaseConfigured()&&(await enlaces())[main.id])throw Error('Movimiento vinculado a Procesos.');
  const ids = [main.id, ...(pair ? [pair.id] : [])];
  await setEventStatus(ids, MOVEMENT_STATUS.BORRADOR);
  await deleteEvent(ids);
  if (pair && isProjectIncome(main)) {
    await removeProjectPayment({ project_id: main.project_id as number, amount: pair.amount, payment_date: pair.movement_date });
  }
}

/** Cambia el estado del evento completo (el ingreso/gasto y su cobro/pago). */
export async function setEventStatus(ids: number[], status: MovementStatus): Promise<void> {
  for (const id of ids) await setMovementStatus(id, status);
}

/** Elimina el evento completo; solo si está en BORRADOR (regla de protección). */
export async function deleteEvent(ids: number[]): Promise<void> {
  for (const id of ids) await deleteMovement(id);
}
