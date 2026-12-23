// Datos económicos del mes para Gerencia y Administración. Todo sale del libro de Finanzas y de las horas; nada se escribe aquí.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { addDays, addMonths } from '../../../lib/autofill';
import { SEED_AREAS } from '../../catalogs/services/seed-data';
import { getBudgets } from '../../budgets-allocation/services/budget-service';
import type { DbBudget } from '../../../types/database';
import type { EnrichedMovement } from '../../movements/types';
import { comoGastoProyecto, movimientosPara, porValidar } from '../../procesos/areas/gastosDemo';
import { avanceArea, estructura, finanzas, grupoDe, procesosActivos, procesosUnicos, type Encargo } from '../../procesos/areas/modelo';
import { cargarMes } from '../../procesos/areas/semanas';
import { CATEGORIA_PERSONAL, conciliar, costoHoras, type GastoProyecto } from '../dominio/costos';
import { corteAnterior } from '../dominio/empresa';
import { lunes } from '../dominio/indicadores';
import { puede } from '../dominio/permisos';
import type { DatosGerencia } from '../dominio/avisos';
import { useYo } from './comun';

export interface AreaCosto { code: string; nombre: string; costo: number; anterior: number; presupuesto: number; uso: number | null; horas: number; estimado: number; cumplidas: number; metas: number; avance: number | null }

/** Movimientos que la persona puede ver; se vuelve a leer con `refrescar`. */
export function useMovimientos(id: number) {
  const [datos, poner] = useState<EnrichedMovement[] | null>(null); const [error, fallar] = useState(''); const [v, subir] = useState(0);
  useEffect(() => { let vive = true; movimientosPara(id).then((m) => { if (vive) { poner(m); fallar(''); } }).catch(() => { if (vive) fallar('No se pudieron leer los gastos.'); }); return () => { vive = false; }; }, [id, v]);
  const refrescar = useCallback(() => subir((n) => n + 1), []);
  return { movimientos: datos, error, refrescar };
}

export function useGerencia() {
  const { yo, e, hoy } = useYo(); const { movimientos, error, refrescar } = useMovimientos(yo.id);
  const [presupuestos, poner] = useState<DbBudget[] | null>(null);
  const autorizado = puede(yo, 'ver_costos');
  useEffect(() => { let vive = true; if (autorizado) getBudgets().then((b) => { if (vive) poner(b); }).catch(() => { if (vive) poner([]); }); return () => { vive = false; }; }, [autorizado]);
  const calculo = useMemo(() => {
    if (!autorizado || !movimientos || !presupuestos) return null;
    const mes = hoy.slice(0, 7); const previo = addMonths(`${mes}-01`, -1).slice(0, 7); const corte = corteAnterior(movimientos, mes, hoy);
    const semanas = cargarMes(mes); const tarea = (id: string) => procesosUnicos.find((t) => t.id === id)!;
    const areas: AreaCosto[] = estructura.map((g) => {
      const ids = SEED_AREAS.filter((a) => grupoDe(a.code) === g.code).map((a) => a.id); const f = finanzas(mes, ids, movimientos, presupuestos);
      const tareas = procesosActivos.filter((t) => grupoDe(t.area) === g.code); const filas = semanas.filter((r) => tareas.some((t) => t.id === r.id)); const av = avanceArea(tareas, filas, '');
      return { code: g.code, nombre: g.name, costo: f.costo, presupuesto: f.presupuesto, uso: f.uso,
        anterior: finanzas(previo, ids, movimientos.filter((m) => m.movement_date <= corte), []).costo,
        horas: filas.reduce((s, r) => s + r.horas, 0), estimado: filas.reduce((s, r) => s + (r.costo ?? r.horas * (tarea(r.id).tarifa ?? 0)) + r.gasto, 0),
        cumplidas: av.cumplidas, metas: av.total, avance: av.promedio };
    });
    const suma = (k: 'costo' | 'anterior' | 'presupuesto') => Math.round(areas.reduce((s, a) => s + a[k] * 100, 0)) / 100;
    const total = suma('costo'); const presupuesto = suma('presupuesto');
    const validados = movimientos.filter((m) => m.mes === mes && m.record_type === 'COSTO_RECONOCIDO');
    const planilla = finanzas(mes, SEED_AREAS.map((a) => a.id), validados.filter((m) => m.cost_category_id === CATEGORIA_PERSONAL), []).costo;
    const otros = new Set(e.actividades.filter((a) => e.proyectos.find((p) => p.id === a.proyectoId)?.proceso !== 'M.02').map((a) => a.id));
    const valorizado = costoHoras(e, e.registros.filter((r) => r.fecha.startsWith(mes) && otros.has(r.actividadId))).total + semanas.reduce((s, r) => s + (r.costo ?? r.horas * (tarea(r.id).tarifa ?? 0)), 0);
    const cola = movimientos.filter(porValidar); const decidir = cola.filter((m) => !m.procesoDemo!.observacion);
    // Se piden solo las semanas ya terminadas: la actual todavía se puede completar.
    const pasada = addDays(lunes(hoy), -7); const hechas = cargarMes(pasada.slice(0, 7)).filter((r) => r.semana === pasada).map((r) => r.id);
    const sinSemana = new Map<string, Encargo[]>();
    procesosActivos.filter((t) => t.codigo !== 'M.02' && !hechas.includes(t.id)).forEach((t) => sinSemana.set(t.persona, [...(sinSemana.get(t.persona) ?? []), t]));
    const mayor = [...areas].sort((a, b) => b.costo - a.costo)[0];
    const datos: DatosGerencia = { gastosPorValidar: decidir.length, importePorValidar: decidir.reduce((s, m) => s + m.amount, 0), costoMes: total, costoMesAnterior: suma('anterior'), areaMayor: mayor.costo ? mayor.nombre : 'sin costos validados' };
    return { mes, previo, areas, total, anterior: suma('anterior'), presupuesto, uso: presupuesto ? (100 * total) / presupuesto : null, decidir, observados: cola.filter((m) => m.procesoDemo!.observacion), sinSemana, conciliacion: conciliar(planilla, valorizado, total - planilla), datos };
  }, [autorizado, movimientos, presupuestos, hoy, e]);
  /** Costo y presupuesto de cada área en cualquier mes, para acompañar al mes elegido en el Inicio. */
  const areasDe = useCallback((mes: string) => estructura.map((g) => {
    const f = finanzas(mes, SEED_AREAS.filter((a) => grupoDe(a.code) === g.code).map((a) => a.id), movimientos ?? [], presupuestos ?? []);
    return { code: g.code, nombre: g.name, costo: f.costo, uso: f.uso };
  }), [movimientos, presupuestos]);
  const gastos: GastoProyecto[] = useMemo(() => (movimientos ?? []).map(comoGastoProyecto), [movimientos]);
  return { calculo, areasDe, gastos, movimientos: movimientos ?? [], error, refrescar };
}
