import { beforeEach, describe, expect, it } from 'vitest';
import { diaDe, esLibre, fijarFuente, jornada, procesosDe } from './jornadas';

const dia = (x: object) => ({ id: 'MKT/E.03', usuario: 4, dia: '2026-12-22', horas: 3, cantidad: 2, actividades: ['Publicar'], nota: '', anotado: '2026-12-22', version: 1, ...x });
describe('días leídos de la base', () => {
  beforeEach(() => fijarFuente({ inicio: '2026-12-21', libres: [{ usuario: 4, dia: '2026-12-21' }], dias: [dia({}), dia({ id: 'MKT/M.01', horas: 1.5, anotado: '2026-12-23' }), dia({ id: 'DIR/E.04', usuario: 3, horas: 8 })] }));
  const estado = (d: string, p: 'Teddy' | 'Jeferson' = 'Jeferson') => jornada(p, d, '2026-12-24').estado;
  it('suma solo lo de esa persona y avisa si se anotó tarde', () => {
    const j = jornada('Jeferson', '2026-12-22', '2026-12-24'); expect(j.horas).toBe(4.5); expect(j.anotaciones).toHaveLength(2); expect(j.tarde).toBe(true); expect(jornada('Teddy', '2026-12-22', '2026-12-24').horas).toBe(8);
  });
  it('distingue falta, libre, hoy, fin de semana y lo anterior al registro diario', () => {
    expect(estado('2026-12-23')).toBe('falta'); expect(estado('2026-12-21')).toBe('libre'); expect(estado('2026-12-21', 'Teddy')).toBe('falta'); expect(estado('2026-12-24')).toBe('hoy'); expect(estado('2026-12-20')).toBe('descanso'); expect(estado('2026-12-18')).toBe('antes'); expect(estado('2026-12-25')).toBe('futuro');
    fijarFuente({ inicio: null, dias: [], libres: [] }); expect(estado('2026-12-23')).toBe('antes');
  });
  it('ofrece la versión para corregir y no pide las líneas en pausa', () => {
    expect(diaDe('MKT/E.03', '2026-12-22')?.version).toBe(1); expect(diaDe('MKT/E.03', '2026-12-23')).toBeUndefined(); expect(esLibre('Teddy', '2026-12-21')).toBe(false); expect(procesosDe('Teddy').map((t) => t.codigo)).toContain('M.02'); expect(procesosDe('Teddy').some((t) => ['M.03', 'M.05'].includes(t.codigo))).toBe(false);
  });
});
