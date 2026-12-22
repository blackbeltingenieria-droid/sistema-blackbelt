// features/movements/services/seed-data.ts
// Sin Supabase: movimientos REALES del Excel «CUADRO DE COSTOS» (ingresos, egresos e inversiones),
// ya traducidos al Modelo C (ver features/excel-data). Con `npm run dev:demo`: datos de demostración.

import type { DbMovement } from '../../../types/database';
import { demoData } from '../../demo/demo-data';
import { EXCEL_DB_MOVEMENTS } from '../../excel-data/excel-local';

import { PRESENTACION } from '../../../lib/demo-mode';
import { todayIso } from '../../../lib/autofill';
import { gastosSemilla, ID } from '../../equipo/datos/semilla';
import { diaDeLosEjemplos, escenarioActual } from '../../equipo/datos/escenario';
import { marcha } from '../../demo/marcha-actual';
import type { VinculoDemo } from '../types';

export const SEED_MOVEMENTS: DbMovement[] = demoData ? [...demoData.movements, ...(PRESENTACION ? gastosDeProyectos() : [])] : EXCEL_DB_MOVEMENTS.map((m) => ({ ...m }));

/** Gastos ficticios de los proyectos de investigación: viven en el mismo libro que los demás movimientos. */
function gastosDeProyectos(): DbMovement[] {
  const hoy = marcha ? diaDeLosEjemplos(todayIso()) : todayIso();
  return gastosSemilla(hoy, escenarioActual()).map((g, i) => {
    const validado = g.situacion === 'validado';
    const paso = (accion: string, actorId: number, detalle = '') => ({ fecha: `${g.fecha}T10:00:00`, actorId, accion, detalle });
    const procesoDemo: VinculoDemo = {
      tarea: 'U03-MET/M.02', semana: g.fecha, persona: 'Investigación', personaId: g.personaId, proyectoId: g.proyectoId,
      existente: g.vinculado, observacion: g.observacion,
      historial: [paso(g.vinculado ? 'Vinculó el gasto' : 'Registró el gasto', g.personaId), ...(validado ? [paso('Validó', ID.henry)] : []), ...(g.observacion ? [paso('Observó', ID.henry, g.observacion)] : [])],
    };
    return {
      id: 9800 + i, movement_code: `DEMO-INV-${String(i + 1).padStart(3, '0')}`, movement_date: g.fecha, amount: g.importe,
      record_type: 'COSTO_RECONOCIDO', status: validado ? 'VALIDADO' : 'BORRADOR', business_unit_id: 3, area_id: 13, project_id: null,
      cost_category_id: g.categoria, expense_class: 'DIRECTO', counterparty: null, detail: g.concepto, payment_method: 'YAPE',
      voucher_number: null, responsible: 'Investigación', notes: null, operacion: g.operacion, procesoDemo,
    } as DbMovement;
  });
}
