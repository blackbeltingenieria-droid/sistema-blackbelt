import { describe, expect, it } from 'vitest';
import { SEED_BUSINESS_UNITS } from '../catalogs/services/seed-data';
import { enrichMovement } from '../movements/domain/movement-rules';
import { entregablesAprobados, puntualidad, mesDe } from '../equipo/dominio/indicadores';
import { ID } from '../equipo/datos/escenario';
import { sembrar } from '../equipo/datos/semilla';
import { procesosUnicos } from '../procesos/areas/modelo';
import { calcularIndicadores } from '../procesos/domain/indicadores';
import { EN_PAUSA } from '../procesos/domain/investigacion';
import { metasMarcha } from '../procesos/services/demo-procesos';
import { empresaEnMarcha } from './marcha';

const CUATRO: number[] = [ID.henry, ID.johann, ID.teddy, ID.jeferson];
// También a inicio de mes y con cambio de año: la demo se abre cualquier día.
describe.each(['2026-12-22', '2027-01-04', '2027-03-01'])('Empresa en marcha, abierta el %s', (hoy) => {
  const m = empresaEnMarcha(hoy); const meses = Object.keys(m.semanas); const cerrados = meses.slice(0, -1);
  it('trabajan solo las cuatro personas y nadie pasa de ocho horas al día', () => {
    expect(sembrar(hoy, 'marcha').personas.map((p) => p.id).sort()).toEqual([...CUATRO].sort());
    const dia = new Map<string, number>();
    for (const r of m.equipo.registros) { expect(CUATRO).toContain(r.personaId); expect(r.fecha <= hoy).toBe(true); const k = r.personaId + r.fecha; dia.set(k, (dia.get(k) ?? 0) + r.horas); }
    expect(Math.max(...dia.values())).toBeLessThanOrEqual(8);
  });
  it('los indicadores que se miden tienen dato y meta en cada mes cerrado; los que están en pausa, no', () => {
    for (const mes of cerrados) {
      const lista = calcularIndicadores({ ...m.formatos, metas: metasMarcha(), plan: m.objetivos }, mes, hoy);
      expect(lista).toHaveLength(35); expect(lista.filter((i) => i.cod in EN_PAUSA).map((i) => i.semaforo)).toEqual(Array(5).fill('sin_datos'));
      expect(lista.filter((i) => !(i.cod in EN_PAUSA) && !['verde', 'amarillo', 'rojo'].includes(i.semaforo)).map((i) => `${mes} ${i.cod}`)).toEqual([]);
    }
  });
  it('cada movimiento cumple las reglas y cada pago o cobro tiene su contrapartida del mismo importe', () => {
    const porCodigo = new Map(m.dataset.movements.map((x) => [x.movement_code, x])); expect(porCodigo.size).toBe(m.dataset.movements.length);
    for (const x of m.dataset.movements) {
      expect(x.movement_date <= hoy).toBe(true); expect(enrichMovement(x, SEED_BUSINESS_UNITS.find((u) => u.id === x.business_unit_id)!.code).control).toBe('OK');
      if (['PAGO', 'COBRO'].includes(x.record_type)) expect(porCodigo.get(x.notes!.match(/Contrapartida de (\S+)/)![1])?.amount).toBe(x.amount);
    }
  });
  it('los objetivos semanales dicen lo mismo que Mi semana', () => {
    for (const t of procesosUnicos) for (const mes of meses) {
      const plan = m.objetivos.filter((o) => o.proceso === t.codigo && o.frecuencia === 'Semana' && o.inicio.startsWith(mes)).reduce((s, o) => s + o.avances[0].valor, 0);
      const real = m.semanas[mes].filter((r) => r.id === t.id).reduce((s, r) => s + r.cantidad, 0);
      if (t.codigo !== 'M.02') expect(`${t.codigo} ${mes} ${plan}`).toBe(`${t.codigo} ${mes} ${real}`);
    }
  });
  it('hay proyectos terminados y en proceso, y las entregas del último mes cerrado llegan a tiempo', () => {
    expect(m.equipo.proyectos.filter((p) => p.estado === 'activo').length).toBeGreaterThan(4); expect(m.equipo.proyectos.filter((p) => p.estado === 'terminado').length).toBeGreaterThan(8);
    const mes = mesDe(`${cerrados.at(-1)}-01`); const e = { ...m.equipo, personas: [] };
    expect(entregablesAprobados(e, mes).length).toBeGreaterThan(8); expect(puntualidad(e, e.actividades.filter((a) => a.entrega >= mes.inicio && a.entrega <= mes.fin), hoy).pct).toBeGreaterThanOrEqual(85);
    expect(m.equipo.reuniones.some((r) => r.estado === 'programada')).toBe(true);
  });
});
