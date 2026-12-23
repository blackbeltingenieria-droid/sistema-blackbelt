import { describe, expect, it } from 'vitest';
import { avanzarCampana, flujoCampana, flujoCaso, flujoConsulta, saltaPaso, type Campana } from './flujo';

const HOY = '2026-12-23'; const caso = { id: 1, servicio: 'SV-01', estado: 'activo', fecha_contrato: '2026-12-01', contrato_cotizacion_cronograma: true, sim_max: 20, ia_max: 10 };
const partes = [{ id: 1, caso_id: 1, numero: 1, nombre: 'Planteamiento', fecha_comprometida: '2026-12-10' }, { id: 2, caso_id: 1, numero: 2, nombre: 'Marco teórico', fecha_comprometida: '2026-12-20' }];
const envio = (x: object = {}) => ({ caso_id: 1, parte_numero: 1, ronda: 1, fecha_envio: '2026-12-09', revision_tecnica: true, sim_pct: 12, ia_pct: 5, reportes_archivados: true, resultado: 'pendiente', ...x });
const juzgar = (x: object, d: object = {}) => saltaPaso('entregas', envio(x), undefined, { casos: [caso], partes, entregas: [], ...d }, HOY);

describe('investigación: un paso después de otro', () => {
  it('sin contrato completo no hay partes ni entregas', () => {
    const sin = { ...caso, contrato_cotizacion_cronograma: false };
    expect(saltaPaso('partes', { caso_id: 1 }, undefined, { casos: [sin], partes: [], entregas: [] }, HOY)).toMatch(/contrato/); expect(juzgar({}, { casos: [sin] })).toMatch(/contrato/); expect(flujoCaso(sin, partes, [], {}).actual).toBe('contrato');
  });
  it('cada entrega necesita revisión y sus dos reportes dentro del límite', () => {
    expect(juzgar({})).toBeNull(); expect(juzgar({ revision_tecnica: false })).toMatch(/revisión/); expect(juzgar({ ia_pct: null })).toMatch(/dos reportes/); expect(juzgar({ reportes_archivados: false })).toMatch(/dos reportes/);
    expect(juzgar({ sim_pct: 21 })).toMatch(/límite/); expect(juzgar({ ia_pct: 11 })).toMatch(/límite/); expect(juzgar({ sim_pct: 20, ia_pct: 10 })).toBeNull(); expect(juzgar({ sim_pct: 0, ia_pct: 0 })).toBeNull();
    expect(juzgar({ sim_pct: null, ia_pct: null, reportes_archivados: false }, { casos: [{ ...caso, servicio: 'SV-05' }] })).toBeNull();
  });
  it('la parte 2 espera a que se acepte la 1 y una corrección repite los reportes', () => {
    expect(juzgar({ parte_numero: 2 })).toMatch(/Planteamiento/); const con = (resultado: string) => ({ entregas: [envio({ id: 1, resultado })] });
    expect(juzgar({ parte_numero: 2 }, con('pendiente'))).toMatch(/Planteamiento/); expect(juzgar({ parte_numero: 2 }, con('aceptada'))).toBeNull();
    expect(juzgar({ ronda: 2 }, con('pendiente'))).toMatch(/respuesta/); expect(juzgar({ ronda: 2, sim_pct: null }, con('con_observaciones'))).toMatch(/dos reportes/); expect(juzgar({ ronda: 2 }, con('con_observaciones'))).toBeNull(); expect(juzgar({ ronda: 3 }, con('con_observaciones'))).toMatch(/ronda 2/);
  });
  it('muestra el paso que toca', () => {
    const paso = (b: object, entregas: object[] = []) => flujoCaso(caso, partes, entregas as never, b as never).actual; const m = (sim: number) => ({ fecha: HOY, sim, ia: 5, archivado: true });
    expect(paso({})).toBe('revision'); expect(paso({ '1-1-1': { revision: HOY, mediciones: [] } })).toBe('reportes'); expect(paso({ '1-1-1': { revision: HOY, mediciones: [m(35)] } })).toBe('reportes'); expect(paso({ '1-1-1': { revision: HOY, mediciones: [m(35), m(14)] } })).toBe('envio');
    expect(paso({}, [envio()])).toBe('respuesta'); expect(paso({ '1-1-1': { revision: HOY, mediciones: [m(5)] } }, [envio({ resultado: 'con_observaciones' })])).toBe('revision');
    expect(paso({}, [envio({ resultado: 'aceptada' }), envio({ parte_numero: 2, resultado: 'aceptada' })])).toBe('cierre');
  });
  it('solo cierra con todo aceptado y conforme, y no juzga lo ya cerrado ni impide anotar la respuesta', () => {
    const d = { casos: [caso], partes, entregas: [envio({ id: 1, resultado: 'aceptada' })] }; const cerrar = { id: 1, estado: 'cerrado', conformidad_registrada: true };
    expect(saltaPaso('casos', cerrar, caso, d, HOY)).toMatch(/todas las partes/); const todo = { ...d, entregas: [...d.entregas, envio({ id: 2, parte_numero: 2, resultado: 'aceptada' })] };
    expect(saltaPaso('casos', cerrar, caso, todo, HOY)).toBeNull(); expect(saltaPaso('casos', { ...cerrar, conformidad_registrada: false }, caso, todo, HOY)).toMatch(/conformidad/); expect(saltaPaso('casos', { id: 1, cliente: 'x', estado: 'cerrado' }, { ...caso, estado: 'cerrado' }, d, HOY)).toBeNull();
    const vieja = envio({ id: 9, sim_pct: null }); expect(saltaPaso('entregas', { ...vieja, resultado: 'aceptada' }, vieja, d, HOY)).toBeNull();
  });
});
describe('marketing: un paso después de otro', () => {
  it('una consulta se responde, se reúne y recién se contrata', () => {
    const c = { id: 1, resultado: 'en_seguimiento' }; const v = (x: object, o: object = c) => saltaPaso('contactos', { ...o, ...x } as never, o as never, { casos: [], partes: [], entregas: [] }, HOY);
    expect(flujoConsulta(c).actual).toBe('respuesta'); expect(v({ meet_realizado: true })).toMatch(/respondió/); expect(v({ resultado: 'contratado' })).toMatch(/reunión/); expect(v({ resultado: 'contratado' }, { ...c, fecha_respuesta: HOY, meet_realizado: true })).toBeNull();
  });
  it('una campaña no se publica sin aprobación de Gerencia y una observación la devuelve a diseño', () => {
    const c: Campana = { id: 1, nombre: 'a', canal: 'Facebook', objetivo: 'b', presupuesto: 100, limite: HOY, creada: '2026-12-01', pieza: '', observacion: '', aprobada: null, aprobo: '', publicada: null, consultas: null, gasto: null, aprendizaje: '', cerrada: null };
    const jeferson = { nombre: 'Jeferson', gerente: false }; const henry = { nombre: 'Henry', gerente: true }; const d = avanzarCampana(c, 'diseno', { pieza: 'https://example.com' }, jeferson, HOY);
    expect(() => avanzarCampana(d, 'publicacion', { publicada: HOY }, jeferson, HOY)).toThrow('Aprobación'); expect(() => avanzarCampana(d, 'aprobacion', {}, jeferson, HOY)).toThrow('Gerencia');
    expect(flujoCampana(avanzarCampana(d, 'aprobacion', { observacion: 'Cambie el título' }, henry, HOY)).actual).toBe('diseno');
    let x = avanzarCampana(d, 'aprobacion', {}, henry, HOY); x = avanzarCampana(x, 'publicacion', { publicada: HOY }, jeferson, HOY); x = avanzarCampana(x, 'medicion', { consultas: 0, gasto: 0 }, jeferson, HOY); expect(flujoCampana(x).actual).toBe('cierre');
  });
});
