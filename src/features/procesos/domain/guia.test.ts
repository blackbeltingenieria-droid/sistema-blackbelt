import { expect, it } from 'vitest';
import { resultado, siguienteParte } from './guia';
import { calcularIndicadores, mesesConDatos } from './indicadores';

it('calcula porcentajes y conserva el cero real', () => {
  expect(resultado({ indicador: 'E.04.I01', numerador: 9, denominador: 10 })).toBe(90);
  expect(resultado({ indicador: 'E.01.I01', numerador: 0, denominador: 10 })).toBe(0);
  expect(resultado({ indicador: 'M.01.I04', numerador: 4800, denominador: 4 })).toBe(1200);
});

it('no inventa un resultado con datos incompletos', () => {
  expect(resultado({ indicador: 'E.04.I01', numerador: 1, denominador: 0 })).toBe('');
  expect(resultado({ indicador: 'E.04.I01', denominador: 10 })).toBe('');
});

it('numera las partes dentro del caso elegido', () => {
  const partes = [{ caso_id: 1, numero: 4 }, { caso_id: 2, numero: 2 }];
  expect(siguienteParte(partes, 2)).toBe(3);
  expect(siguienteParte(partes, 3)).toBe(1);
});

it('asigna la consulta nocturna al mes de Lima y no al siguiente en UTC', () => {
  const datos = { contactos: [{ fecha_contacto: '2027-01-01T03:00:00Z', canal: 'facebook' }], casos: [], partes: [], entregas: [], encuestas: [], muestreos: [], no_conformidades: [], reclamos: [], acuerdos: [], metas: [] };
  expect(mesesConDatos(datos,'2027-01')).toContain('2026-12');
  expect(calcularIndicadores(datos,'2026-12','2027-01-01').find(i => i.cod === 'E.03.I01')?.valor).toBe(1);
});
