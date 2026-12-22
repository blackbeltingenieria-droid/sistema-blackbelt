import { describe, expect, it } from 'vitest';
import { buildMovements } from '../../demo/finance';
import { DEMO_MONTHS } from '../../demo/constants';
import { enrichMovement } from '../../movements/domain/movement-rules';
import type { EnrichedMovement } from '../../movements/types';
import { computeResults } from '../../results-cash/domain/calculations';
import { corteAnterior, mesesHasta, resumenMes, variacion } from './empresa';

const CODIGO: Record<number, string> = { 1: 'UN01', 2: 'UN02', 3: 'UN03', 4: 'UN04', 5: 'UN05', 6: 'CORP' };
const libro = buildMovements(true).map((m) => enrichMovement(m, CODIGO[m.business_unit_id]));
const mov = (fecha: string, tipo: string, monto: number, estado = 'VALIDADO', control = 'OK') => ({ mes: fecha.slice(0, 7), movement_date: fecha, record_type: tipo, amount: monto, status: estado, control }) as EnrichedMovement;

describe('cómo va la empresa', () => {
  it('coincide con Resultados en todos los meses de la demo', () => {
    for (const mes of DEMO_MONTHS) {
      const r = resumenMes(libro, mes); const t = computeResults(libro, mes, {}).totals;
      expect(r.ingresos).toBeCloseTo(t.income, 2); expect(r.ganancia).toBeCloseTo(t.finalResult, 2); expect(r.ingresos - r.egresos).toBeCloseTo(r.ganancia, 2);
    }
  });
  it('no cuenta borradores, observados, cobros ni pagos', () => {
    const l = [mov('2026-12-02', 'INGRESO_RECONOCIDO', 1000), mov('2026-12-03', 'COSTO_RECONOCIDO', 400.1), mov('2026-12-03', 'COSTO_RECONOCIDO', 0.2), mov('2026-12-04', 'COSTO_RECONOCIDO', 99, 'BORRADOR'), mov('2026-12-04', 'INGRESO_RECONOCIDO', 99, 'VALIDADO', 'REVISAR'), mov('2026-12-05', 'COBRO', 1000), mov('2026-12-05', 'PAGO', 400)];
    expect(resumenMes(l, '2026-12')).toEqual({ mes: '2026-12', ingresos: 1000, egresos: 400.3, ganancia: 599.7, quedan: 59.97 });
  });
  it('una pérdida es negativa y un mes sin ingresos no inventa porcentaje', () => {
    expect(resumenMes([mov('2026-12-01', 'COSTO_RECONOCIDO', 50)], '2026-12')).toMatchObject({ ganancia: -50, quedan: null });
    expect(variacion(50, 0)).toBeNull(); expect(variacion(50, 100)).toBe(-50);
  });
  it('compara contra el mes anterior al mismo día y cruza el año', () => {
    expect(corteAnterior([], '2027-01', '2027-01-09')).toBe('2026-12-09'); expect(corteAnterior([], '2026-11', '2026-12-21')).toBe('2026-10-31');
    expect(corteAnterior([mov('2026-12-26', 'COSTO_RECONOCIDO', 1)], '2026-12', '2026-12-21')).toBe('2026-11-26');
    expect(mesesHasta('2027-01', 3)).toEqual(['2026-11', '2026-12', '2027-01']);
  });
});
