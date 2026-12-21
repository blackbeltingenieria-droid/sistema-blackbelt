// features/equipo/dominio/indicadores.ts
// Indicadores calculados desde actividades, registros y entregas. Nadie los escribe a mano.

import { addDays, addMonths } from '../../../lib/autofill';
import { evaluarMeta, metaVigente, razon, type Evaluacion } from './metas';
import type { Actividad, Entrega, Estado, IndicadorMeta, Proyecto } from './tipos';

export const lunes = (dia: string) => addDays(dia, -((new Date(dia).getUTCDay() + 6) % 7));
export const inicioMes = (dia: string) => `${dia.slice(0, 7)}-01`;
export interface Rango { inicio: string; fin: string }
export const semanaDe = (dia: string): Rango => ({ inicio: lunes(dia), fin: addDays(lunes(dia), 6) });
export const mesDe = (dia: string): Rango => ({ inicio: inicioMes(dia), fin: addDays(addMonths(inicioMes(dia), 1), -1) });
const dentro = (d: string | null, r: Rango) => !!d && d >= r.inicio && d <= r.fin;

export const rondasDe = (e: Estado, id: number): Entrega[] => e.entregas.filter((x) => x.actividadId === id).sort((a, b) => a.ronda - b.ronda);
export const aprobacion = (e: Estado, id: number) => rondasDe(e, id).find((x) => x.estado === 'aprobada');
export const vencida = (a: Actividad, hoy: string) => a.entrega < hoy && ['pendiente', 'en_proceso', 'observado'].includes(a.estado);
export const abierta = (a: Actividad) => a.estado !== 'aprobado';
export const horasDe = (e: Estado, filtro: (r: Estado['registros'][number]) => boolean) => e.registros.filter(filtro).reduce((s, r) => s + r.horas, 0);

/** Actividades de proyectos activos: las archivadas o cerradas no generan pendientes. */
export function actividadesActivas(e: Estado): Actividad[] {
  const activos = new Set(e.proyectos.filter((p) => p.estado === 'activo').map((p) => p.id));
  return e.actividades.filter((a) => activos.has(a.proyectoId));
}

/** Resultado = entregable aprobado. Una actividad cuenta una sola vez, sin importar cuántas rondas tuvo. */
export function entregablesAprobados(e: Estado, r: Rango, personaId?: number): Actividad[] {
  return e.actividades.filter((a) => a.entregable && (!personaId || aprobacion(e, a.id)?.autorId === personaId) && dentro(aprobacion(e, a.id)?.revisada ?? null, r));
}

/** A tiempo = la PRIMERA entrega llegó en la fecha acordada. Cuentan las que vencieron o ya se entregaron. */
export function puntualidad(e: Estado, actividades: Actividad[], hoy: string) {
  const casos = actividades.map((a) => ({ a, primera: rondasDe(e, a.id)[0]?.fecha })).filter(({ a, primera }) => primera || a.entrega < hoy);
  const num = casos.filter(({ a, primera }) => primera && primera <= a.entrega).length;
  return { num, den: casos.length, pct: razon([{ num, den: casos.length }]) };
}

/** Aprobados sin observaciones entre los que ya recibieron una decisión en su primera ronda. */
export function primeraRevision(e: Estado, actividades: Actividad[]) {
  const decididas = actividades.map((a) => rondasDe(e, a.id)[0]).filter((x) => x && x.estado !== 'por_revisar');
  const num = decididas.filter((x) => x.estado === 'aprobada').length;
  return { num, den: decididas.length, pct: razon([{ num, den: decididas.length }]) };
}

/** Avance = horas estimadas de lo aprobado / horas estimadas totales. Lo entregado sin aprobar no suma. */
export function avanceProyecto(e: Estado, id: number) {
  const lista = e.actividades.filter((a) => a.proyectoId === id);
  const num = lista.filter((a) => a.estado === 'aprobado').reduce((s, a) => s + a.horasEstimadas, 0);
  const den = lista.reduce((s, a) => s + a.horasEstimadas, 0);
  return { num, den, pct: razon([{ num, den }]), aprobadas: lista.filter((a) => a.estado === 'aprobado').length, total: lista.length };
}

export type Situacion = 'terminado' | 'archivado' | 'por_iniciar' | 'atrasado' | 'en_riesgo' | 'en_plazo';
export const NOMBRE_SITUACION: Record<Situacion, string> = {
  terminado: 'Terminado', archivado: 'Archivado', por_iniciar: 'Por iniciar', atrasado: 'Atrasado', en_riesgo: 'Entrega próxima', en_plazo: 'En plazo',
};
export function situacion(e: Estado, p: Proyecto, hoy: string): Situacion {
  if (p.estado !== 'activo') return p.estado === 'terminado' ? 'terminado' : 'archivado';
  const lista = e.actividades.filter((a) => a.proyectoId === p.id);
  if (lista.some((a) => vencida(a, hoy)) || (p.entrega < hoy && lista.some(abierta))) return 'atrasado';
  if (lista.every((a) => a.estado === 'pendiente') && !lista.some((a) => e.registros.some((r) => r.actividadId === a.id))) return 'por_iniciar';
  return p.entrega <= addDays(hoy, 7) && lista.some(abierta) ? 'en_riesgo' : 'en_plazo';
}

/** Horas estimadas que faltan, por persona, frente a su meta semanal de horas. */
export function carga(e: Estado, personaId: number, hoy: string) {
  const abiertas = actividadesActivas(e).filter((a) => a.asignadoId === personaId && abierta(a));
  const porHacer = abiertas.filter((a) => ['pendiente', 'en_proceso', 'observado'].includes(a.estado));
  const pendientes = porHacer.reduce((s, a) => s + Math.max(0, a.horasEstimadas - horasDe(e, (r) => r.actividadId === a.id)), 0);
  const capacidad = metaDe(e, personaId, 'horas', 'semana', lunes(hoy))?.valor ?? null;
  const quincena = porHacer.filter((a) => a.entrega <= addDays(hoy, 13)).reduce((s, a) => s + Math.max(0, a.horasEstimadas - horasDe(e, (r) => r.actividadId === a.id)), 0);
  return { abiertas: abiertas.length, pendientes, capacidad, uso: capacidad ? (100 * quincena) / (2 * capacidad) : null };
}

export function metaDe(e: Estado, personaId: number, indicador: IndicadorMeta, periodo: 'semana' | 'mes', inicio: string) {
  return metaVigente(e.metas.filter((m) => m.personaId === personaId && m.indicador === indicador && m.periodo === periodo), inicio);
}

export interface Objetivo { indicador: IndicadorMeta; periodo: 'semana' | 'mes'; meta: number; valor: number | null; evaluacion: Evaluacion }
/** Objetivos vigentes de una persona en el período que contiene `dia`. */
export function objetivosDe(e: Estado, personaId: number, dia: string, hoy: string): Objetivo[] {
  const lista: Objetivo[] = [];
  for (const periodo of ['semana', 'mes'] as const) {
    const r = periodo === 'semana' ? semanaDe(dia) : mesDe(dia);
    for (const indicador of ['entregables', 'horas', 'plazo'] as const) {
      const m = metaDe(e, personaId, indicador, periodo, r.inicio);
      if (!m) continue;
      const registros = e.registros.filter((x) => x.personaId === personaId && dentro(x.fecha, r));
      let valor: number | null;
      if (indicador === 'horas') valor = registros.length ? registros.reduce((s, x) => s + x.horas, 0) : null;
      else if (indicador === 'entregables') {
        const n = entregablesAprobados(e, r, personaId).length;
        valor = n || registros.length || r.fin < hoy ? n : null;
      } else valor = puntualidad(e, e.actividades.filter((a) => a.asignadoId === personaId && dentro(a.entrega, r)), hoy).pct;
      lista.push({ indicador, periodo, meta: m.valor, valor, evaluacion: evaluarMeta('mayor', m.valor, valor, r.fin < hoy) });
    }
  }
  return lista;
}

export function sinRegistro(e: Estado, hoy: string) {
  const r = semanaDe(hoy);
  const conTrabajo = new Set(actividadesActivas(e).filter((a) => ['pendiente', 'en_proceso', 'observado'].includes(a.estado)).map((a) => a.asignadoId));
  const registraron = new Set(e.registros.filter((x) => dentro(x.fecha, r)).map((x) => x.personaId));
  return e.personas.filter((p) => p.activo && conTrabajo.has(p.id) && !registraron.has(p.id));
}

/** Horas por actividad del mismo tipo: solo compara trabajos equivalentes y con al menos tres casos. */
export function tiempoPorTipo(e: Estado) {
  const grupos = new Map<string, Actividad[]>();
  e.actividades.filter((a) => a.estado === 'aprobado').forEach((a) => grupos.set(a.tipo, [...(grupos.get(a.tipo) ?? []), a]));
  return [...grupos].filter(([, l]) => l.length >= 3).map(([tipo, l]) => ({
    tipo, casos: l.length,
    real: l.reduce((s, a) => s + horasDe(e, (r) => r.actividadId === a.id), 0) / l.length,
    estimado: l.reduce((s, a) => s + a.horasEstimadas, 0) / l.length,
  })).sort((a, b) => b.real - b.estimado - (a.real - a.estimado));
}
