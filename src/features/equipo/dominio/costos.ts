// features/equipo/dominio/costos.ts
// Modelo de costos. Finanzas es la única fuente de los gastos; las horas solo REPARTEN el costo del personal.
//   costo del proyecto = horas × costo por hora vigente + gastos validados vinculados (sin planilla)
//   costo del área (contable) = movimientos validados de Finanzas, planilla incluida
// Nunca se suman ambos: la planilla ya está en Finanzas. La conciliación muestra la diferencia.

import type { Actividad, Estado } from './tipos';

export const centimos = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
export const CATEGORIA_PERSONAL = 1; // MO · Mano de obra y especialistas

export interface GastoProyecto { id: number; importe: number; proyectoId: number | null; validado: boolean; categoria: number; fecha: string }

export function tarifaVigente(e: Estado, personaId: number, fecha: string): number | null {
  return e.costos.filter((c) => c.personaId === personaId && c.desde <= fecha).sort((a, b) => b.desde.localeCompare(a.desde))[0]?.valor ?? null;
}

export function costoHoras(e: Estado, registros: Estado['registros']) {
  let total = 0; let sinTarifa = 0;
  for (const r of registros) {
    const t = tarifaVigente(e, r.personaId, r.fecha);
    if (t === null) sinTarifa += r.horas; else total += r.horas * t;
  }
  return { total: centimos(total), sinTarifa };
}

export interface CostoProyecto {
  horas: number; estimadas: number; desviacion: number | null;
  personal: number; gastos: number; total: number; porValidar: number; sinTarifa: number;
  aprobados: number; porEntregable: number | null; ingreso: number | null; margen: number | null; margenPct: number | null;
}

export function costoProyecto(e: Estado, proyectoId: number, movimientos: GastoProyecto[]): CostoProyecto {
  const actividades = e.actividades.filter((a) => a.proyectoId === proyectoId);
  const ids = new Set(actividades.map((a) => a.id));
  const registros = e.registros.filter((r) => ids.has(r.actividadId));
  const propios = movimientos.filter((m) => m.proyectoId === proyectoId && m.categoria !== CATEGORIA_PERSONAL);
  const suma = (l: GastoProyecto[]) => centimos(l.reduce((s, m) => s + m.importe, 0));
  const { total: personal, sinTarifa } = costoHoras(e, registros);
  const gastos = suma(propios.filter((m) => m.validado));
  const total = centimos(personal + gastos);
  const horas = registros.reduce((s, r) => s + r.horas, 0);
  // La desviación solo compara lo terminado: comparar un proyecto a medias siempre daría «ahorro».
  const listas = actividades.filter((a) => a.estado === 'aprobado');
  const estimadoListo = listas.reduce((s, a) => s + a.horasEstimadas, 0);
  const realListo = registros.filter((r) => listas.some((a) => a.id === r.actividadId)).reduce((s, r) => s + r.horas, 0);
  const aprobados = listas.filter((a) => a.entregable).length;
  const p = e.proyectos.find((x) => x.id === proyectoId)!;
  const cerrado = p.estado === 'terminado';
  const margen = p.ingreso !== null && cerrado ? centimos(p.ingreso - total) : null;
  return {
    horas, estimadas: actividades.reduce((s, a) => s + a.horasEstimadas, 0),
    desviacion: estimadoListo ? (100 * (realListo - estimadoListo)) / estimadoListo : null,
    personal, gastos, total, porValidar: suma(propios.filter((m) => !m.validado)), sinTarifa,
    aprobados, porEntregable: aprobados ? centimos(total / aprobados) : null,
    ingreso: p.ingreso, margen, margenPct: margen !== null && p.ingreso ? (100 * margen) / p.ingreso : null,
  };
}

export function costoPorTipo(e: Estado, actividades: Actividad[]) {
  const tipos = [...new Set(actividades.map((a) => a.tipo))];
  return tipos.map((tipo) => {
    const ids = new Set(actividades.filter((a) => a.tipo === tipo).map((a) => a.id));
    const registros = e.registros.filter((r) => ids.has(r.actividadId));
    return { tipo, casos: ids.size, horas: registros.reduce((s, r) => s + r.horas, 0), costo: costoHoras(e, registros).total };
  }).filter((x) => x.horas > 0).sort((a, b) => b.costo - a.costo);
}

/** Conciliación de un mes: planilla en Finanzas frente a horas valorizadas. No se suman. */
export function conciliar(planilla: number, valorizado: number, otrosGastos: number) {
  return {
    contable: centimos(planilla + otrosGastos),
    planilla: centimos(planilla), otrosGastos: centimos(otrosGastos), valorizado: centimos(valorizado),
    /** > 0: planilla que las horas no explican. < 0: horas valorizadas por encima de lo pagado. */
    sinExplicar: centimos(planilla - valorizado),
  };
}

/** Reparte un gasto compartido al céntimo: la suma de las partes siempre es el importe original. */
export function repartir(importe: number, pesos: number[]): number[] {
  const total = pesos.reduce((s, p) => s + p, 0);
  if (!total || pesos.some((p) => p < 0)) throw new Error('Indique porcentajes válidos para repartir el gasto.');
  const cent = Math.round(importe * 100);
  const exactos = pesos.map((p) => (cent * p) / total);
  const partes = exactos.map(Math.floor);
  const orden = exactos.map((x, i) => [x - partes[i], i] as const).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  for (let falta = cent - partes.reduce((s, x) => s + x, 0), k = 0; falta > 0; falta -= 1, k += 1) partes[orden[k][1]] += 1;
  return partes.map((x) => x / 100);
}
