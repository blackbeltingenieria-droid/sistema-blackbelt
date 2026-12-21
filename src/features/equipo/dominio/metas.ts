// features/equipo/dominio/metas.ts
// Evaluación única de metas. «Avance» es cuánto se logró; «cumple» es si la meta está lograda.

export type ReglaMeta = 'mayor' | 'menor' | 'exacta' | 'binaria';
export type EstadoMeta = 'sin_meta' | 'sin_registro' | 'en_curso' | 'cumplida' | 'incumplida';
export interface Evaluacion { estado: EstadoMeta; /** Porcentaje real; puede superar 100. null = no calculable. */ avance: number | null }

/**
 * valor null = no se registró (no equivale a cero).
 * cerrado = el período terminó; antes de eso un tope («menor») o un valor exacto no se dan por cumplidos.
 */
export function evaluarMeta(regla: ReglaMeta, meta: number | null, valor: number | null, cerrado: boolean): Evaluacion {
  if (meta === null || !Number.isFinite(meta)) return { estado: 'sin_meta', avance: null };
  if (valor === null || !Number.isFinite(valor)) return { estado: 'sin_registro', avance: null };
  const abierto: EstadoMeta = cerrado ? 'incumplida' : 'en_curso';
  if (regla === 'binaria') return { estado: valor > 0 ? 'cumplida' : abierto, avance: valor > 0 ? 100 : 0 };
  if (regla === 'menor') {
    if (valor > meta) return { estado: 'incumplida', avance: (100 * meta) / valor };
    return { estado: cerrado ? 'cumplida' : 'en_curso', avance: 100 };
  }
  if (regla === 'exacta') {
    if (valor === meta) return { estado: cerrado ? 'cumplida' : 'en_curso', avance: 100 };
    return { estado: abierto, avance: meta === 0 ? 0 : Math.max(0, 100 - (100 * Math.abs(valor - meta)) / Math.abs(meta)) };
  }
  if (meta === 0) return { estado: 'cumplida', avance: 100 };
  return { estado: valor >= meta ? 'cumplida' : abierto, avance: (100 * valor) / meta };
}

/** % = suma de numeradores / suma de denominadores. Nunca el promedio de porcentajes. Sin casos → null. */
export function razon(partes: { num: number; den: number }[]): number | null {
  const den = partes.reduce((s, p) => s + p.den, 0);
  return den ? (100 * partes.reduce((s, p) => s + p.num, 0)) / den : null;
}

/** Meta que rige en un período: la última cuya vigencia empezó antes o al inicio. */
export function metaVigente<T extends { desde: string }>(metas: T[], inicioPeriodo: string): T | undefined {
  return metas.filter((m) => m.desde <= inicioPeriodo).sort((a, b) => b.desde.localeCompare(a.desde))[0];
}
