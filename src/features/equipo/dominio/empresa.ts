// Cómo va la empresa, mes a mes. Usa la misma regla que Resultados: solo cuenta lo validado y bien clasificado.
import { addMonths } from '../../../lib/autofill';
import { isEligible } from '../../movements/domain/movement-rules';
import type { EnrichedMovement } from '../../movements/types';

export interface MesEmpresa { mes: string; ingresos: number; egresos: number; ganancia: number; /** De cada S/ 100 que entran, cuántos quedan. Null si no hubo ingresos. */ quedan: number | null }

const centimos = (l: EnrichedMovement[]) => l.reduce((s, m) => s + Math.round(m.amount * 100), 0);

/** `hasta` (AAAA-MM-DD) corta el mes para comparar períodos de la misma duración. */
export function resumenMes(movimientos: EnrichedMovement[], mes: string, hasta = '9999'): MesEmpresa {
  const del = movimientos.filter((m) => m.mes === mes && m.movement_date <= hasta && isEligible(m));
  const i = centimos(del.filter((m) => m.record_type === 'INGRESO_RECONOCIDO')); const s = centimos(del.filter((m) => m.record_type === 'COSTO_RECONOCIDO'));
  return { mes, ingresos: i / 100, egresos: s / 100, ganancia: (i - s) / 100, quedan: i ? (100 * (i - s)) / i : null };
}
/** Todos los meses, desde el primer registro que cuenta hasta el actual, sin saltos. */
export function mesesDesdeInicio(movimientos: EnrichedMovement[], actual: string): string[] {
  const con = movimientos.filter((m) => m.mes && isEligible(m) && (m.record_type === 'INGRESO_RECONOCIDO' || m.record_type === 'COSTO_RECONOCIDO')).map((m) => m.mes);
  const fin = con.reduce((a, b) => (b > a ? b : a), actual); const lista = [con.reduce((a, b) => (b < a ? b : a), actual)];
  while (lista[lista.length - 1] < fin) lista.push(addMonths(`${lista[lista.length - 1]}-01`, 1).slice(0, 7));
  return lista;
}
/** Suma de varios meses, en céntimos para no perder redondeos. */
export function resumenTotal(lista: MesEmpresa[]): MesEmpresa {
  const suma = (k: 'ingresos' | 'egresos') => lista.reduce((s, m) => s + Math.round(m[k] * 100), 0); const i = suma('ingresos'); const s = suma('egresos');
  return { mes: '', ingresos: i / 100, egresos: s / 100, ganancia: (i - s) / 100, quedan: i ? (100 * (i - s)) / i : null };
}
export const mesesHasta = (mes: string, n: number) => Array.from({ length: n }, (_, k) => addMonths(`${mes}-01`, k - n + 1).slice(0, 7));

/** Mes anterior cortado al mismo día. Si el mes ya tiene registros con fecha posterior a hoy, el corte los acompaña. */
export function corteAnterior(movimientos: EnrichedMovement[], mes: string, hoy: string): string {
  const previo = addMonths(`${mes}-01`, -1).slice(0, 7);
  if (!hoy.startsWith(mes)) return `${previo}-31`;
  const ultimo = movimientos.reduce((d, m) => (m.mes === mes && isEligible(m) && m.movement_date > d ? m.movement_date : d), hoy);
  return `${previo}-${ultimo.slice(8, 10)}`;
}
/** Diferencia en %. Null cuando no hay con qué comparar. */
export const variacion = (ahora: number, antes: number) => (antes > 0 ? (100 * (ahora - antes)) / antes : null);
