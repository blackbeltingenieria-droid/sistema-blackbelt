import { describe, expect, it } from 'vitest';
import { SEED_AREAS, SEED_BUSINESS_UNITS, SEED_COST_CATEGORIES } from '../../catalogs/services/seed-data';
import type { ProjectRow } from '../../clients-projects/types';
import { computeControl, enrichMovement } from './movement-rules';
import {
  buildCashPair, buildMainMovement, groupEvents, pairedCode, pendingBalances, quickInputFromMovement,
  buildConceptMemory, elegirProyecto, findConcept, lastPaymentMethod, projectIncomeFill, projectPaymentNote, suggestCategoryCode, validateQuick, type QuickEntryInput,
} from './quick-entry';

const project: ProjectRow = {
  id: 1, code: 'PRY-2026-001', clientId: 1, clientName: 'WILMER SANCHEZ', projectName: 'Desarrollo de tesis',
  businessUnitId: 3, businessUnitCode: 'UN03', businessUnitName: 'Investigación y Desarrollo', businessUnitColor: '#6C3FC5',
  status: 'activo', contractedAmount: 3000, paidAmount: 0, pendingBalance: 3000,
} as ProjectRow;
const C = { units: SEED_BUSINESS_UNITS, areas: SEED_AREAS, categories: SEED_COST_CATEGORIES, projects: [project] };
const code = (list: { id: number; code: string }[], id: number) => list.find((x) => x.id === id)?.code;
const unitCode = (id: number) => code(SEED_BUSINESS_UNITS, id) ?? '';

const base: QuickEntryInput = {
  kind: 'EGRESO', date: '2026-10-08', amount: 39.9, concept: 'Bitel mensajes y llamadas', settled: true,
  paymentMethod: 'YAPE', counterparty: null, unitId: null, projectId: null, categoryId: null,
};

describe('suggestCategoryCode — conceptos del Excel (12_LEGADO)', () => {
  it.each([
    ['Bitel servicio telefónico', 'SERV'],
    ['CANVA diseño', 'SOFT'],
    ['Google Meet reuniones', 'SOFT'],
    ['Página web', 'SOFT'],
    ['Pago a la notaría', 'ADM'],
    ['Trámite en la SUNARP', 'ADM'],
    ['Meta Ads desarrollo web', 'PUB'],
    ['Honorario especialista tesis', 'MO'],
    ['Taxi a obra', 'MOV'],
    ['Algo raro', null],
  ])('%s → %s', (concept, expected) => {
    expect(suggestCategoryCode(concept)).toBe(expected);
  });
});

describe('buildMainMovement — egreso sin clasificar', () => {
  it('va a toda la empresa (CORP), se clasifica solo y cuenta al guardar', () => {
    const v = buildMainMovement(base, C);
    expect(v.record_type).toBe('COSTO_RECONOCIDO');
    expect(unitCode(v.business_unit_id)).toBe('CORP');
    expect(code(SEED_COST_CATEGORIES, v.cost_category_id)).toBe('SERV');
    expect(code(SEED_AREAS, v.area_id)).toBe('ADM');
    expect(v.expense_class).toBe('COMPARTIDO');
    expect(computeControl({ movement_code: 'X', ...v }, 'CORP')).toBe('OK');
    expect(v.status).toBe('VALIDADO');
  });
  it('con unidad elegida → ATRIBUIBLE; con proyecto → DIRECTO en la unidad del proyecto', () => {
    const a = buildMainMovement({ ...base, concept: 'Meta Ads tesis', unitId: 3 }, C);
    expect([unitCode(a.business_unit_id), a.expense_class, code(SEED_AREAS, a.area_id)]).toEqual(['UN03', 'ATRIBUIBLE', 'MKT']);
    const d = buildMainMovement({ ...base, concept: 'Honorario especialista', projectId: 1 }, C);
    expect([unitCode(d.business_unit_id), d.expense_class, d.status]).toEqual(['UN03', 'DIRECTO', 'VALIDADO']);
  });
  it('sin palabra conocida → categoría Otros, y sigue contando', () => {
    const v = buildMainMovement({ ...base, concept: 'Varios' }, C);
    expect(code(SEED_COST_CATEGORIES, v.cost_category_id)).toBe('OTR');
    expect(v.status).toBe('VALIDADO');
  });
});

describe('área del gasto', () => {
  const area = (o: Partial<QuickEntryInput>) => code(SEED_AREAS, buildMainMovement({ ...base, ...o }, C).area_id);
  it.each([
    ['Adelanto a practicante Jeferson Rodríguez', 'MKT'], ['Especialista Teddy García', 'U03-MET'], ['Sueldo de Johann', 'ADM'],
    ['Sueldo de otra persona', 'RRHH'], ['Canva', 'MKT'], ['Dominio de la página web', 'MKT'], ['Turnitin', 'U03-MET'],
    ['Plataforma de aula virtual', 'U05-CAP'], ['Comisión por transferencia a Teddy', 'FIN'], ['Claude ai', 'U03-MET'],
    ['Chat gpt plus', 'U03-MET'], ['Google One · reuniones Meet', 'U03-MET'], ['Google Ads', 'MKT'], ['Suscripción Spotify', 'ADM'],
  ])('%s → %s', (concept, expected) => { expect(area({ concept })).toBe(expected); });
  it('la elegida manda sobre la propuesta', () => {
    expect(area({ concept: 'Claude ai', areaId: SEED_AREAS.find((a) => a.code === 'ADM')!.id })).toBe('ADM');
  });
  it('editar un gasto conserva su área y repetirlo la recuerda', () => {
    const mkt = SEED_AREAS.find((a) => a.code === 'MKT')!.id;
    const m = { movement_code: 'MOV-1', ...buildMainMovement({ ...base, areaId: mkt }, C) };
    expect(buildMainMovement(quickInputFromMovement(m, true, C), C).area_id).toBe(mkt);
    expect(findConcept(buildConceptMemory([m], 6), base.concept)?.areaId).toBe(mkt);
  });
});

describe('ingreso', () => {
  it('exige unidad o proyecto', () => {
    expect(validateQuick({ ...base, kind: 'INGRESO' }, C).unit).toBeTruthy();
    expect(validateQuick({ ...base, kind: 'INGRESO', projectId: 1 }, C)).toEqual({});
  });
  it('del proyecto: unidad del proyecto, NO_APLICA, control OK', () => {
    const v = buildMainMovement({ ...base, kind: 'INGRESO', concept: 'Cuota tesis', amount: 1500, projectId: 1 }, C);
    expect([v.record_type, unitCode(v.business_unit_id), v.expense_class, v.status]).toEqual(['INGRESO_RECONOCIDO', 'UN03', 'NO_APLICA', 'VALIDADO']);
  });
});

describe('cobro/pago enlazado', () => {
  it('el pago copia monto y unidad, va a FIN/CXP y apunta al gasto', () => {
    const main = buildMainMovement(base, C);
    const pay = buildCashPair(main, 'MOV-2026-0007', C);
    expect([pay.record_type, pay.amount, unitCode(pay.business_unit_id), code(SEED_AREAS, pay.area_id), code(SEED_COST_CATEGORIES, pay.cost_category_id)])
      .toEqual(['PAGO', 39.9, 'CORP', 'FIN', 'CXP']);
    expect(pairedCode(pay.notes)).toBe('MOV-2026-0007');
    expect(computeControl({ movement_code: 'X', ...pay }, 'CORP')).toBe('OK');
  });
  it('un cobro de ingreso es COBRO + CXC', () => {
    const main = buildMainMovement({ ...base, kind: 'INGRESO', projectId: 1 }, C);
    expect(buildCashPair(main, 'MOV-1', C).record_type).toBe('COBRO');
  });
});

describe('groupEvents y pendientes', () => {
  const main = { id: 1, movement_code: 'MOV-1', ...buildMainMovement(base, C) };
  const pay = { id: 2, movement_code: 'MOV-2', ...buildCashPair(main, 'MOV-1', C) };
  const other = { id: 3, movement_code: 'MOV-3', ...buildMainMovement({ ...base, settled: false, amount: 100 }, C) };

  it('el pago enlazado no aparece aparte; el gasto lo lleva', () => {
    const g = groupEvents([main, pay, other]);
    expect(g.map((e) => [e.main.movement_code, e.pair?.movement_code ?? null])).toEqual([['MOV-1', 'MOV-2'], ['MOV-3', null]]);
  });
  it('debes = gastos − pagos', () => {
    const rows = [main, pay, other].map((r) => enrichMovement(r, unitCode(r.business_unit_id)));
    expect(pendingBalances(rows, '2026-10')).toEqual({ receivable: 0, payable: 100 });
  });
  it('editar recupera los datos del formulario simple', () => {
    const q = quickInputFromMovement(main, true, C);
    expect([q.kind, q.amount, q.unitId, q.settled, q.concept]).toEqual(['EGRESO', 39.9, null, true, base.concept]);
  });
});

describe('cobro de un proyecto', () => {
  it('rellena monto con lo que falta, concepto y cliente', () => {
    expect(projectIncomeFill(project, 1500)).toEqual({
      amount: 1500, concept: 'Pago de WILMER SANCHEZ – Desarrollo de tesis', counterparty: 'WILMER SANCHEZ', unitId: 3,
    });
  });
  it('no repite al cliente si el proyecto ya lleva su nombre', () => {
    expect(projectIncomeFill({ ...project, projectName: 'TESIS – Wilmer Sánchez' }, 10).concept).toBe('Pago de TESIS – Wilmer Sánchez');
  });
  describe('al elegir el proyecto', () => {
    const vacio: QuickEntryInput = { ...base, kind: 'INGRESO', amount: 0, concept: '', counterparty: null, unitId: null, projectId: null, settled: true };
    const uno = { proyecto: project, saldo: 1500 };
    const otro = { proyecto: { ...project, id: 2, clientName: 'OTRO CLIENTE', projectName: 'Artículo' }, saldo: 200 };
    it('completa unidad, cliente, concepto y monto', () => {
      expect(elegirProyecto(vacio, uno, null)).toMatchObject({ projectId: 1, unitId: 3, amount: 1500, counterparty: 'WILMER SANCHEZ', concept: 'Pago de WILMER SANCHEZ – Desarrollo de tesis' });
    });
    it('respeta el monto escrito antes y completa lo demás; la fila queda validada en Investigación', () => {
      const v = elegirProyecto({ ...vacio, amount: 300 }, uno, null);
      expect(v).toMatchObject({ amount: 300, unitId: 3, counterparty: 'WILMER SANCHEZ' });
      const fila = buildMainMovement(v, C);
      expect([unitCode(fila.business_unit_id), code(SEED_AREAS, fila.area_id), fila.status]).toEqual(['UN03', 'U03-MET', 'VALIDADO']);
    });
    it('al cambiar de proyecto reemplaza lo del anterior, pero no lo escrito a mano', () => {
      const v = elegirProyecto(vacio, uno, null);
      expect(elegirProyecto(v, otro, uno)).toMatchObject({ projectId: 2, amount: 200, counterparty: 'OTRO CLIENTE', concept: 'Pago de OTRO CLIENTE – Artículo' });
      expect(elegirProyecto({ ...v, concept: 'Segunda cuota', counterparty: 'Su madre' }, otro, uno)).toMatchObject({ concept: 'Segunda cuota', counterparty: 'Su madre' });
    });
    it('al quitar el proyecto limpia lo que este puso', () => {
      expect(elegirProyecto(elegirProyecto(vacio, uno, null), null, uno)).toMatchObject({ projectId: null, amount: 0, concept: '', counterparty: null });
    });
    it('«Cobrar lo que falta» pone todo el saldo', () => { expect(elegirProyecto({ ...vacio, amount: 5, settled: false }, uno, null, true)).toMatchObject({ amount: 1500, settled: true }); });
  });
  it('dice cuánto quedará, si queda pagado o si se pasa', () => {
    expect(projectPaymentNote(1500, 500)).toEqual({ tone: 'ok', text: 'Después de este pago faltarán S/ 1,000.00.' });
    expect(projectPaymentNote(1500, 1500)?.text).toContain('queda pagado por completo y culminado');
    expect(projectPaymentNote(1500, 2000)?.tone).toBe('warn');
    expect(projectPaymentNote(1500, 0)).toBeNull();
  });
});

describe('memoria de conceptos (repetir un gasto conocido)', () => {
  const old = { id: 10, movement_code: 'MOV-10', ...buildMainMovement({ ...base, concept: 'Bitel mensajes', amount: 35 }, C) };
  const recent = { id: 11, movement_code: 'MOV-11', ...buildMainMovement({ ...base, concept: 'BITEL  mensajes', amount: 39.9, unitId: 3 }, C) };
  const pay = { id: 12, movement_code: 'MOV-12', ...buildCashPair(recent, 'MOV-11', C) };
  const mem = buildConceptMemory([pay, recent, old], 6);

  it('recuerda el último registro de cada concepto (sin importar mayúsculas ni espacios)', () => {
    const m = findConcept(mem, 'bitel mensajes');
    expect(m).toMatchObject({ kind: 'EGRESO', amount: 39.9, unitId: 3, paymentMethod: 'YAPE', settled: true });
    expect(mem.size).toBe(1);
  });
  it('medio de pago más reciente', () => {
    expect(lastPaymentMethod([{ payment_method: null }, { payment_method: 'PLIN' }, { payment_method: 'YAPE' }])).toBe('PLIN');
  });
});
