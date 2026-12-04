import { describe, expect, it } from 'vitest';
import { calcularIndicadores, mesesConDatos, semaforo, type Datos } from './indicadores';
import { TABLAS, validar } from './tablas';

const vacio = (): Datos => ({ contactos: [], casos: [], partes: [], entregas: [], encuestas: [], muestreos: [], no_conformidades: [], reclamos: [], acuerdos: [], metas: [] });
const ind = (d: Datos, cod: string, mes = '2026-12', hoy = '2026-12-31') => calcularIndicadores(d, mes, hoy).find((i) => i.cod === cod)!;

describe('semaforo', () => {
  it('sin datos y sin meta', () => {
    expect(semaforo(null, undefined)).toBe('sin_datos');
    expect(semaforo(50, undefined)).toBe('sin_meta');
  });
  it('mayor es mejor', () => {
    const m = { indicador: 'X', verde: 60, amarillo: 40, sentido: 'mayor' };
    expect(semaforo(70, m)).toBe('verde');
    expect(semaforo(50, m)).toBe('amarillo');
    expect(semaforo(10, m)).toBe('rojo');
  });
  it('menor es mejor', () => {
    const m = { indicador: 'X', verde: 3, amarillo: 10, sentido: 'menor' };
    expect(semaforo(2, m)).toBe('verde');
    expect(semaforo(5, m)).toBe('amarillo');
    expect(semaforo(30, m)).toBe('rojo');
  });
});

describe('M.01 Gestión comercial', () => {
  it('conversión = contratos ÷ Meet del mes', () => {
    const d = vacio();
    d.contactos = [
      { id: 1, fecha_contacto: '2026-12-01T10:00:00Z', meet_realizado: true, fecha_meet: '2026-12-02', resultado: 'contratado', canal: 'facebook' },
      { id: 2, fecha_contacto: '2026-12-03T10:00:00Z', meet_realizado: true, fecha_meet: '2026-12-04', resultado: 'no_cerrado', canal: 'whatsapp' },
      { id: 3, fecha_contacto: '2026-12-05T10:00:00Z', meet_realizado: false, resultado: 'en_seguimiento', canal: 'facebook' },
      { id: 4, fecha_contacto: '2026-11-05T10:00:00Z', meet_realizado: true, fecha_meet: '2026-11-06', resultado: 'contratado', canal: 'instagram' },
    ];
    const i = ind(d, 'M.01.I01');
    expect(i.valor).toBe(50);
    expect([i.numerador, i.denominador]).toEqual([1, 2]);
    expect(ind(d, 'E.03.I01').detalle).toBe('facebook 2 · whatsapp 1');
  });
  it('primera respuesta en minutos (menor es mejor)', () => {
    const d = vacio();
    d.contactos = [
      { id: 1, fecha_contacto: '2026-12-01T10:00:00Z', fecha_respuesta: '2026-12-01T10:02:00Z', canal: 'facebook' },
      { id: 2, fecha_contacto: '2026-12-01T11:00:00Z', fecha_respuesta: '2026-12-01T11:04:00Z', canal: 'facebook' },
    ];
    const i = ind(d, 'M.01.I05');
    expect(i.valor).toBe(3);
    expect(i.sentido).toBe('menor');
  });
  it('tiempo de cierre y contratos completos', () => {
    const d = vacio();
    d.contactos = [{ id: 7, fecha_contacto: '2026-12-01T09:00:00Z', canal: 'whatsapp' }];
    d.casos = [
      { id: 1, contacto_id: 7, fecha_contrato: '2026-12-03', contrato_cotizacion_cronograma: true, anexo_rondas_cambios: true },
      { id: 2, fecha_contrato: '2026-12-10', contrato_cotizacion_cronograma: true, anexo_rondas_cambios: false },
    ];
    expect(ind(d, 'M.01.I02').valor).toBe(2);
    expect(ind(d, 'M.01.I03').valor).toBe(50);
  });
});

describe('M.02 Investigación', () => {
  it('aceptación a la primera, entregas a tiempo y reportes', () => {
    const d = vacio();
    d.casos = [{ id: 1, servicio: 'SV-01' }, { id: 2, servicio: 'SV-05' }];
    d.partes = [{ caso_id: 1, numero: 1, fecha_comprometida: '2026-12-05' }];
    d.entregas = [
      { caso_id: 1, parte_numero: 1, ronda: 1, fecha_envio: '2026-12-04', resultado: 'aceptada', sim_pct: 12, ia_pct: 5, reportes_archivados: true },
      { caso_id: 1, parte_numero: 2, ronda: 1, fecha_envio: '2026-12-10', fecha_comprometida: '2026-12-08', resultado: 'con_observaciones', sim_pct: 30 },
      { caso_id: 2, ronda: 1, fecha_envio: '2026-12-11', resultado: 'pendiente' },
    ];
    expect(ind(d, 'M.02.I01').valor).toBe(50);
    expect(ind(d, 'M.02.I03').valor).toBe(50);
    const r = ind(d, 'M.02.I05');
    expect([r.numerador, r.denominador]).toEqual([1, 2]);
  });
  it('rondas por caso cerrado', () => {
    const d = vacio();
    d.casos = [{ id: 1, estado: 'cerrado', fecha_cierre: '2026-12-20', conformidad_registrada: true }, { id: 2, estado: 'cerrado', fecha_cierre: '2026-12-21' }];
    d.entregas = [{ caso_id: 1, ronda: 2, fecha_envio: '2026-12-10' }, { caso_id: 1, ronda: 3, fecha_envio: '2026-12-12' }, { caso_id: 2, ronda: 1, fecha_envio: '2026-12-12' }];
    expect(ind(d, 'M.02.I02').valor).toBe(1);
    expect(ind(d, 'M.07.I03').valor).toBe(50);
  });
});

describe('M.07, E.01, E.02 y S.04', () => {
  it('encuestas', () => {
    const d = vacio();
    d.encuestas = [
      { caso_id: 1, tipo: 'intermedia', fecha_envio: '2026-12-01', fecha_respuesta: '2026-12-02', puntaje: 5 },
      { caso_id: 1, tipo: 'final', fecha_envio: '2026-12-15', fecha_respuesta: '2026-12-16', puntaje: 4 },
      { caso_id: 2, tipo: 'final', fecha_envio: '2026-12-20' },
    ];
    expect(ind(d, 'M.07.I01').valor).toBe(4.5);
    expect(ind(d, 'M.07.I02').valor).toBe(66.7);
  });
  it('acuerdos y acciones solo cuentan si ya vencieron', () => {
    const d = vacio();
    d.acuerdos = [
      { reunion_id: 1, fecha_limite: '2026-12-05', fecha_cumplido: '2026-12-04' },
      { reunion_id: 1, fecha_limite: '2026-12-06' },
      { reunion_id: 1, fecha_limite: '2026-12-28' },
    ];
    expect(ind(d, 'E.01.I02', '2026-12', '2026-12-10').denominador).toBe(2);
    expect(ind(d, 'E.01.I02', '2026-12', '2026-12-10').valor).toBe(50);
  });
  it('reclamos en plazo y contrato antes de iniciar', () => {
    const d = vacio();
    d.reclamos = [{ fecha: '2026-12-01', plazo_dias: 3, fecha_respuesta: '2026-12-03' }, { fecha: '2026-12-05', plazo_dias: 3, fecha_respuesta: '2026-12-12' }];
    d.casos = [{ id: 1, fecha_inicio: '2026-12-02', fecha_contrato: '2026-12-01' }, { id: 2, fecha_inicio: '2026-12-02' }];
    expect(ind(d, 'E.02.I05').valor).toBe(50);
    expect(ind(d, 'S.04.I01').valor).toBe(50);
  });
  it('meses con datos incluye el actual', () => {
    const d = vacio();
    d.contactos = [{ fecha_contacto: '2026-10-02T00:00:00Z' }];
    expect(mesesConDatos(d, '2026-12')).toEqual(['2026-12', '2026-10']);
  });
});

describe('validar formatos', () => {
  it('pide campos obligatorios y motivo de no cierre', () => {
    expect(validar(TABLAS.contactos, { canal: 'facebook', fecha_contacto: '2026-12-01T10:00', resultado: 'en_seguimiento' })).toBe('Falta: Nombre');
    expect(validar(TABLAS.contactos, { canal: 'facebook', fecha_contacto: '2026-12-01T10:00', nombre: 'Ana', resultado: 'no_cerrado' })).toBe('Registra el motivo de no cierre');
    expect(validar(TABLAS.encuestas, { caso_id: 1, tipo: 'final', fecha_envio: '2026-12-01', puntaje: 7 })).toBe('Puntaje (1 a 5) debe ser como máximo 5');
  });
});
