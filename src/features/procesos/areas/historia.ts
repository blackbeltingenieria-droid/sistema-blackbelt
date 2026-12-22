// Cómo ha ido cada área, mes a mes. Funciones puras: juntan lo que ya calculan Áreas (avance, horas) y Finanzas (costo).
import type { DbBudget } from '../../../types/database';
import type { EnrichedMovement } from '../../movements/types';
import { avanceArea, finanzas, resumen, ritmoEsperado, type Encargo, type Registro } from './modelo';

export type Nivel = 'bien' | 'regular' | 'bajo' | 'sin_dato';
export interface MesArea { mes: string; avance: number | null; costo: number; presupuesto: number; horas: number; cumplidas: number; total: number; nivel: Nivel; enCurso: boolean }
export interface DatosMes { mes: string; tareas: Encargo[]; registros: Registro[] }

/** Igual que el semáforo de Áreas: en un mes abierto se compara con la parte del mes ya transcurrida. */
export function nivelDe(avance: number | null, ritmo: number | null): Nivel {
  if (avance === null) return 'sin_dato';
  const v = ritmo ? Math.min(100, (100 * avance) / ritmo) : avance;
  return v >= 90 ? 'bien' : v >= 70 ? 'regular' : 'bajo';
}

export function historiaArea(meses: DatosMes[], esDelArea: (t: Encargo) => boolean, areaIds: number[], movimientos: EnrichedMovement[], presupuestos: DbBudget[], hoy: string): MesArea[] {
  return meses.map(({ mes, tareas, registros }) => {
    const propias = tareas.filter(esDelArea); const r = resumen(registros, propias); const a = avanceArea(propias, r.registros, ''); const f = finanzas(mes, areaIds, movimientos, presupuestos);
    return { mes, avance: a.promedio, costo: f.costo, presupuesto: f.presupuesto, horas: r.horas, cumplidas: a.cumplidas, total: a.total, nivel: nivelDe(a.promedio, ritmoEsperado(mes, hoy)?.pct ?? null), enCurso: hoy.startsWith(mes) };
  });
}

/** Compara el primer y el último mes cerrados con registro. Hacen falta dos. */
export function tendencia(historia: MesArea[]): { de: MesArea; a: MesArea; cambio: number; sentido: 'mejora' | 'igual' | 'baja' } | null {
  const cerrados = historia.filter((m) => !m.enCurso && m.avance !== null); if (cerrados.length < 2) return null;
  const de = cerrados[0]; const a = cerrados[cerrados.length - 1]; const cambio = Math.round(a.avance!) - Math.round(de.avance!);
  return { de, a, cambio, sentido: cambio >= 5 ? 'mejora' : cambio <= -5 ? 'baja' : 'igual' };
}
export const totales = (h: MesArea[]) => ({ costo: Math.round(h.reduce((s, m) => s + m.costo * 100, 0)) / 100, horas: h.reduce((s, m) => s + m.horas, 0), cumplidas: h.reduce((s, m) => s + m.cumplidas, 0), total: h.reduce((s, m) => s + m.total, 0) });

/** Resultado acumulado de cada proceso, con lo que logró cada mes. */
export function resultados(meses: DatosMes[], esDelArea: (t: Encargo) => boolean) {
  const ids = [...new Set(meses.flatMap((m) => m.tareas.filter(esDelArea).map((t) => t.id)))];
  return ids.map((id) => {
    const porMes = meses.map(({ mes, tareas, registros }) => { const t = tareas.find((x) => x.id === id); const r = t ? resumen(registros, [t]) : null; return { mes, cantidad: r?.registros.length ? r.cantidad : null, meta: t?.meta ?? 0 }; });
    return { tarea: meses.flatMap((m) => m.tareas).find((t) => t.id === id)!, porMes, total: porMes.reduce((s, m) => s + (m.cantidad ?? 0), 0) };
  });
}
/** Meses, del más antiguo al actual, desde el primero con algo registrado. */
export const desdeElPrimero = (meses: string[], conDato: (mes: string) => boolean) => { const o = [...new Set(meses)].sort(); const i = o.findIndex(conDato); return i < 0 ? [] : o.slice(i); };
