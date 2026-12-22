import { describe, expect, it } from 'vitest';
import { CATALOGO } from './catalogo';
import { calcularIndicadores, historial, incumplidos, mesesConDatos, metaDelMes, reemplazarMeta, resumenPorProceso, semaforo, type Datos } from './indicadores';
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

describe('indicadores de registro manual', () => {
  it('la medición del mes da el valor y el semáforo; sin medición queda sin datos', () => {
    const d = vacio();
    d.mediciones = [
      { indicador: 'S.01.I02', periodo: '2026-12', valor: 85, numerador: 17, denominador: 20 },
      { indicador: 'S.01.I02', periodo: '2026-11', valor: 95 },
    ];
    d.metas = [{ indicador: 'S.01.I02', sentido: 'mayor', verde: 90, amarillo: 75, estado: 'aprobada' }];
    const i = ind(d, 'S.01.I02');
    expect(i.origen).toBe('manual');
    expect(i.valor).toBe(85);
    expect(i.semaforo).toBe('amarillo');
    expect(i.detalle).toBe('17 de 20');
    expect(i.metaProvisional).toBe(false);
    expect(ind(d, 'S.01.I02', '2026-11').semaforo).toBe('verde');
    expect(ind(d, 'S.01.I02', '2026-10').semaforo).toBe('sin_datos');
    expect(ind(d, 'E.01.I01').detalle).toBe('Sin objetivos mensuales');
  });
  it('una meta sin aprobar se marca provisional y su sentido manda', () => {
    const d = vacio();
    d.mediciones = [{ indicador: 'S.05.I01', periodo: '2026-12', valor: 3 }];
    d.metas = [{ indicador: 'S.05.I01', sentido: 'menor', verde: 0, amarillo: 2, estado: 'provisional' }];
    const i = ind(d, 'S.05.I01');
    expect(i.metaProvisional).toBe(true);
    expect(i.semaforo).toBe('rojo');
    expect(i.meta).toEqual({ verde: 0, amarillo: 2 });
  });
  it('el tablero trae los 35 indicadores del catálogo', () => {
    expect(calcularIndicadores(vacio(), '2026-12', '2026-12-31')).toHaveLength(CATALOGO.length);
  });
  it('meses con datos incluye los periodos registrados', () => {
    const d = vacio();
    d.mediciones = [{ indicador: 'M.01.I04', periodo: '2026-08', valor: 1000 }];
    expect(mesesConDatos(d, '2026-12')).toEqual(['2026-12', '2026-08']);
  });
});

describe('vistas: historial, resumen e incumplidos', () => {
  const d = vacio();
  d.mediciones = [
    { indicador: 'S.01.I02', periodo: '2026-11', valor: 95 }, { indicador: 'S.01.I02', periodo: '2026-12', valor: 60 },
    { indicador: 'S.01.I01', periodo: '2026-12', valor: 35 }, { indicador: 'M.01.I04', periodo: '2026-12', valor: 1200 },
  ];
  d.metas = [
    { indicador: 'S.01.I02', sentido: 'mayor', verde: 90, amarillo: 75, estado: 'aprobada' },
    { indicador: 'S.01.I01', sentido: 'mayor', verde: 40, amarillo: 30 },
  ];
  const dic = calcularIndicadores(d, '2026-12', '2026-12-31');

  it('historial por mes', () => {
    const h = historial(d, ['2026-11', '2026-12'], '2026-12-31');
    const fila = h.find((f) => f.cod === 'S.01.I02')!;
    expect(fila.meses['2026-11'].semaforo).toBe('verde');
    expect(fila.meses['2026-12'].semaforo).toBe('rojo');
    expect(h[0].proceso[0]).toBe('E');
  });
  it('resumen por proceso cuenta % en meta solo con meta y dato', () => {
    const s01 = resumenPorProceso(dic).find((r) => r.proceso === 'S.01')!;
    expect([s01.verde, s01.amarillo, s01.rojo, s01.total]).toEqual([0, 1, 1, 2]);
    expect(s01.pctEnMeta).toBe(0);
    expect(resumenPorProceso(dic).find((r) => r.proceso === 'M.01')!.pctEnMeta).toBeNull();
  });
  it('incumplidos: rojos primero, con responsable', () => {
    const l = incumplidos(dic);
    expect(l.map((i) => [i.cod, i.semaforo])).toEqual([['S.01.I02', 'rojo'], ['S.01.I01', 'amarillo']]);
    expect(l[0].responsable).toBe('Henry');
  });
});

describe('validar avance y metas', () => {
  it('mediciones: mes, porcentaje y numerador', () => {
    const base = { indicador: 'S.01.I02', periodo: '2026-12', valor: 80 };
    expect(validar(TABLAS.mediciones, base)).toBeNull();
    expect(validar(TABLAS.mediciones, { ...base, periodo: '2026-13' })).toBe('Mes: usa el formato AAAA-MM');
    expect(validar(TABLAS.mediciones, { ...base, valor: 120 })).toBe('Valor: un porcentaje va de 0 a 100');
    expect(validar(TABLAS.mediciones, { ...base, indicador: 'M.01.I04', valor: 1500 })).toBeNull();
    expect(validar(TABLAS.mediciones, { ...base, numerador: 5, denominador: 3 })).toBe('El numerador no puede ser mayor que el denominador');
    expect(validar(TABLAS.mediciones, { ...base, indicador: 'M.01.I01' })).toBe('Indicador: opción no válida');
  });
  it('metas: verde y amarillo coherentes con el sentido', () => {
    expect(validar(TABLAS.metas, { indicador: 'S.01.I02', sentido: 'mayor', verde: 70, amarillo: 80, estado: 'provisional' })).toMatch(/mayor o igual/);
    expect(validar(TABLAS.metas, { indicador: 'S.05.I01', sentido: 'menor', verde: 3, amarillo: 1, estado: 'provisional' })).toMatch(/menor o igual/);
    expect(validar(TABLAS.metas, { indicador: 'S.05.I01', sentido: 'menor', verde: 0, amarillo: 2, estado: 'provisional' })).toBeNull();
  });
});

it('calcula el costo de captación en soles por contrato y exige contratos válidos', async () => {
  const { costoPorContrato, validar, TABLAS } = await import('./tablas');
  const registro = { indicador: 'E.03.I02', periodo: '2026-12', numerador: 500, denominador: 3, valor: costoPorContrato(500, 3) };
  expect(registro.valor).toBe(166.67);
  expect(validar(TABLAS.mediciones, registro)).toBeNull();
  expect(validar(TABLAS.mediciones, { ...registro, denominador: 0 })).toBeTruthy();
});

it('E.01.I01 usa el cumplimiento automático para el semáforo y descarta la copia manual',()=>{
  const d = vacio();
  d.mediciones = [{indicador:'E.01.I01',periodo:'2026-12',valor:100}];
  d.metas = [{indicador:'E.01.I01',sentido:'mayor',verde:90,amarillo:75}];
  d.plan = [5,4].map((valor,id)=>({
    id, responsable:id, nombre:'Plan', proceso:'E.01', indicador:'Fichas', unidad:'fichas',
    meta:5, menor:false, frecuencia:'Mes',inicio:'2026-12-01',fin:'2026-12-31',
    avances:[{valor,autor:'Johann',nota:'',fecha:'2026-12-14'}],
  }));
  const filas = calcularIndicadores(d,'2026-12','2026-12-15');
  expect(filas).toHaveLength(35);
  expect(filas.filter(i=>i.cod==='E.01.I01')).toMatchObject([{
    valor:50, origen:'auto', numerador:1, denominador:2, semaforo:'rojo', resumen:{avance:90,cumplimiento:50},
  }]);
});

describe('correcciones de la auditoría', () => {
  it('cuenta como fuera de plazo una entrega vencida que nunca se envió', () => {
    const d = vacio();
    d.partes = [1, 2, 3].map((numero) => ({ caso_id: 1, numero, fecha_comprometida: `2026-12-0${numero + 1}` }));
    d.entregas = [{ caso_id: 1, parte_numero: 1, ronda: 1, fecha_envio: '2026-12-02', resultado: 'aceptada' }];
    const i = calcularIndicadores(d, '2026-12', '2026-12-04').find((x) => x.cod === 'M.02.I03')!;
    // La parte 3 vence hoy: todavía no se cuenta.
    expect([i.numerador, i.denominador, i.valor]).toEqual([1, 2, 50]);
  });
  it('cambiar una meta no altera los meses cerrados', () => {
    const vieja = { indicador: 'M.07.I01', sentido: 'mayor', verde: 4, amarillo: 3, estado: 'aprobada' };
    const nueva = reemplazarMeta(vieja, { ...vieja, verde: 4.8 }, '2026-11');
    expect(metaDelMes(nueva, '2026-10').verde).toBe(4);
    expect(metaDelMes(nueva, '2026-11').verde).toBe(4);
    expect(metaDelMes(nueva, '2026-12').verde).toBe(4.8);
    const otra = reemplazarMeta(nueva, { ...nueva, verde: 4.5 }, '2026-11');
    expect(metaDelMes(otra, '2026-11').verde).toBe(4);
    expect(metaDelMes(otra, '2027-01').verde).toBe(4.5);
  });
});
