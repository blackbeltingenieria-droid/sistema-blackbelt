// features/demo/capital.ts — solo demo completa: socios, un préstamo y contratos del equipo, todo ficticio.
// Salen del mismo libro de movimientos, así Inversiones, Mano de obra, caja y resultados cuadran.
import { addDays } from '../../lib/autofill';
import type { DbInvestment, DbLaborContract, DbMovement } from '../../types/database';
import { investmentNote } from '../investments/domain/performance';
import { withLaborTag } from '../labor/domain/labor';
import { pairNote } from '../movements/domain/quick-entry';
import { DEMO_MONTHS } from './constants';

const CORP = 6; const FINANZAS = 4;
const SOCIOS = [{ nombre: 'Socio Ficticio Uno', monto: 30000 }, { nombre: 'Socia Ficticia Dos', monto: 20000 }];
const PERSONAS: { nombre: string; servicio: string; pagos: number; acordado: (pagado: number) => number; vence: number; mensual?: boolean }[] = [
  { nombre: 'ELENA PRUEBA QUISPE', servicio: 'Análisis de datos', pagos: 2, acordado: (p) => p + 600, vence: -4 },
  { nombre: 'MARIO FICTICIO LEÓN', servicio: 'Trabajo de campo', pagos: 1, acordado: (p) => p * 2, vence: 5 },
  { nombre: 'SOFÍA EJEMPLO RÍOS', servicio: 'Diseño gráfico', pagos: 2, acordado: (p) => Math.round(p * 1.4), vence: 20, mensual: true },
  { nombre: 'ANDRÉS DEMO SALINAS', servicio: 'Soporte de sistemas', pagos: 1, acordado: (p) => p, vence: -20 },
];

/** Completa el libro de la demo y devuelve las inversiones y los contratos que se leen de él. */
export function completarDemo(libro: DbMovement[], hoy: string): { inversiones: DbInvestment[]; contratos: DbLaborContract[] } {
  let id = Math.max(...libro.map((m) => m.id)); const anio = hoy.slice(0, 4);
  const agregar = (m: Pick<DbMovement, 'movement_date' | 'record_type' | 'amount' | 'detail' | 'counterparty' | 'notes'> & Partial<DbMovement>) => {
    id += 1; const fila: DbMovement = { ...libro[0], id, movement_code: `DEMO-CAP-${id}`, status: 'VALIDADO', business_unit_id: CORP, area_id: FINANZAS, project_id: null, cost_category_id: 16,
      expense_class: 'NO_APLICA', payment_method: 'TRANSFERENCIA', voucher_number: null, responsible: 'FINANZAS', ...m };
    libro.push(fila); return fila;
  };
  // Los aportes que ya estaban en el libro pasan a ser de los dos socios ficticios.
  const inversiones: DbInvestment[] = libro.filter((m) => m.record_type === 'APORTE_SOCIO').slice(0, 2).map((m, i) => {
    const code = `INV-${m.movement_date.slice(0, 4)}-00${i + 1}`; const s = SOCIOS[i];
    Object.assign(m, { amount: s.monto, counterparty: s.nombre, notes: investmentNote(code) });
    return { id: i + 1, code, kind: 'patrimonio', investor_name: s.nombre, investor_doc: null, amount: s.monto, investment_date: m.movement_date, payment_method: 'TRANSFERENCIA', description: null, interest_rate: 0, term_months: null };
  });
  const meses = [...new Set(libro.map((m) => m.movement_date.slice(0, 7)))].sort().slice(-DEMO_MONTHS.length);
  const code = `INV-${meses[1].slice(0, 4)}-003`; const presta = 'Prestamista Ficticio';
  agregar({ movement_date: `${meses[1]}-05`, record_type: 'PRESTAMO_RECIBIDO', amount: 6000, detail: 'DEMO - Préstamo sin intereses', counterparty: presta, notes: investmentNote(code) });
  meses.slice(2).forEach((m) => agregar({ movement_date: `${m}-05`, record_type: 'PAGO_PRESTAMO', amount: 500, detail: 'DEMO - Cuota del préstamo', counterparty: presta, notes: investmentNote(code) }));
  inversiones.push({ id: 3, code, kind: 'deuda', investor_name: presta, investor_doc: null, amount: 6000, investment_date: `${meses[1]}-05`, payment_method: 'TRANSFERENCIA', description: null, interest_rate: 0, term_months: 12 });
  // La demo suma costos de personal por área: también se pagan, para que la deuda no crezca sin motivo.
  meses.forEach((m) => agregar({ movement_date: `${m}-21`, record_type: 'PAGO', amount: 8300, cost_category_id: 15, detail: 'DEMO - Pago del personal por área', counterparty: 'PERSONAL DE APOYO', notes: null }));

  // Contratos: cada pago es un gasto que ya existía, ahora con nombre y con su salida de caja.
  const gastos = libro.filter((m) => m.record_type === 'COSTO_RECONOCIDO' && m.status === 'VALIDADO' && m.cost_category_id === 1 && m.expense_class === 'DIRECTO' && m.counterparty && m.amount >= 300 && m.movement_date <= hoy)
    .sort((a, b) => b.movement_date.localeCompare(a.movement_date) || b.id - a.id);
  const contratos = PERSONAS.map((p, i): DbLaborContract => {
    const cmo = `CMO-${anio}-00${i + 1}`; const suyos = gastos.splice(0, p.pagos); const pagado = suyos.reduce((s, m) => s + m.amount, 0);
    suyos.forEach((m) => {
      Object.assign(m, { counterparty: p.nombre, notes: withLaborTag(m.notes, cmo) });
      agregar({ movement_date: m.movement_date, record_type: 'PAGO', amount: m.amount, detail: m.detail, counterparty: p.nombre, notes: pairNote(m.movement_code), business_unit_id: m.business_unit_id, cost_category_id: 15 });
    });
    return { id: i + 1, code: cmo, specialist_id: null, worker_name: p.nombre, worker_doc: null, business_unit_id: suyos[0]?.business_unit_id ?? CORP, area_id: null, project_id: null, client_label: null,
      service: p.servicio, description: null, contract_type: p.mensual ? 'MENSUAL' : 'POR_PROYECTO', start_date: suyos.at(-1)?.movement_date ?? hoy, end_date: addDays(hoy, p.vence), agreed_amount: p.acordado(pagado), active: true, notes: null };
  });
  return { inversiones, contratos };
}
