import { describe, expect, it } from 'vitest';
import { addDays } from '../../lib/autofill';
import { avisosDelDia, simularEnvio } from './dominio/avisos';
import { centimos, conciliar, costoHoras, costoProyecto, repartir, tarifaVigente, type GastoProyecto } from './dominio/costos';
import { avanceProyecto, entregablesAprobados, mesDe, objetivosDe, primeraRevision, puntualidad, semanaDe, situacion } from './dominio/indicadores';
import { evaluarMeta, razon } from './dominio/metas';
import { ejecutar, type Operacion } from './dominio/operaciones';
import { PERFILES, accionesDe, pantallasDe, vistaPara } from './dominio/permisos';
import { ID, sembrar } from './datos/semilla';
import { claveTemporal, huellaDe, motivoClaveDebil } from './datos/claves';
import { jornada } from './datos/servicio';
import type { Estado, Persona } from './dominio/tipos';

const HOY = '2026-12-21';
const base = sembrar(HOY);
const hacer = (e: Estado, actor: number, op: Operacion, hoy = HOY) => ejecutar(e, actor, op, hoy);
const nueva = (cambios: Partial<Persona> = {}): Extract<Operacion, { tipo: 'persona.guardar' }>['datos'] => ({
  nombre: 'Marta Solís Rey', correo: 'marta.solis@example.com', telefono: '', cargo: 'Asistente', funcion: 'Apoya', perfil: 'investigacion',
  area: 'U03-MET', procesos: ['M.02'], supervisorId: ID.teddy, ingreso: HOY, fin: null, excepciones: { conceder: [], quitar: [] }, actividades: [], ...cambios,
});
const ultima = <T,>(l: T[]) => l[l.length - 1];

describe('metas', () => {
  it.each([
    ['mayor', 4, 4, false, 'cumplida', 100], ['mayor', 24, 72, true, 'cumplida', 300], ['mayor', 20, 5, false, 'en_curso', 25],
    ['mayor', 20, 5, true, 'incumplida', 25], ['mayor', 10, null, true, 'sin_registro', null], ['mayor', 10, 0, true, 'incumplida', 0],
    ['menor', 3, 0, false, 'en_curso', 100], ['menor', 3, 2, true, 'cumplida', 100], ['menor', 3, 4, false, 'incumplida', 75],
    ['exacta', 5, 9, true, 'incumplida', 20], ['exacta', 5, 5, true, 'cumplida', 100], ['binaria', 1, 0, false, 'en_curso', 0],
    ['binaria', 1, 1, false, 'cumplida', 100], ['mayor', null, 7, true, 'sin_meta', null], ['menor', 0, 0, true, 'cumplida', 100],
  ] as const)('%s: meta %s, valor %s, cerrado %s → %s', (regla, meta, valor, cerrado, estado, avance) => {
    expect(evaluarMeta(regla, meta, valor, cerrado)).toEqual({ estado, avance });
  });
  it('una razón suma numeradores y denominadores; sin casos no es cero', () => {
    expect(razon([{ num: 1, den: 1 }, { num: 1, den: 9 }])).toBe(20);
    expect(razon([{ num: 0, den: 0 }])).toBeNull();
  });
  it('cambiar la meta no altera los períodos anteriores', () => {
    const e = hacer(base, ID.teddy, { tipo: 'meta.fijar', personaId: ID.lucia, indicador: 'entregables', periodo: 'mes', valor: 9, desde: '2027-01-01' });
    const meta = (dia: string) => objetivosDe(e, ID.lucia, dia, HOY).find((o) => o.indicador === 'entregables')?.meta;
    expect([meta('2026-12-10'), meta('2027-01-10')]).toEqual([3, 9]);
  });
  it('semana entre dos años y límites de mes', () => {
    expect(semanaDe('2027-01-02')).toEqual({ inicio: '2026-12-28', fin: '2027-01-03' });
    expect(mesDe('2028-02-10')).toEqual({ inicio: '2028-02-01', fin: '2028-02-29' });
  });
});

describe('datos de demostración', () => {
  it.each(['2026-12-21', '2027-03-06', '2028-02-29'])('son coherentes con fecha %s', (hoy) => {
    for (const escenario of ['normal', 'retrasos', 'al_dia'] as const) {
      const e = sembrar(hoy, escenario);
      expect(e.personas).toHaveLength(11);
      expect(e.proyectos.length).toBeGreaterThanOrEqual(8);
      expect(e.actividades.length).toBeGreaterThanOrEqual(60);
      expect(new Set(e.registros.map((r) => semanaDe(r.fecha).inicio)).size).toBeGreaterThanOrEqual(12);
      expect(e.personas.filter((p) => p.id > 9100).every((p) => p.correo.endsWith('@example.com'))).toBe(true);
      expect(e.registros.every((r) => r.fecha <= hoy)).toBe(true);
      const dias = new Map<string, number>();
      e.registros.forEach((r) => dias.set(r.personaId + r.fecha, (dias.get(r.personaId + r.fecha) ?? 0) + r.horas));
      expect(Math.max(...dias.values())).toBeLessThanOrEqual(8);
      for (const a of e.actividades) {
        const rondas = e.entregas.filter((x) => x.actividadId === a.id);
        expect(rondas.map((x) => x.ronda)).toEqual(rondas.map((_, i) => i + 1));
        expect(a.estado === 'aprobado').toBe(ultima(rondas)?.estado === 'aprobada');
        expect(e.proyectos[a.proyectoId - 1].miembros).toContain(a.asignadoId);
      }
    }
  });
  it('cubre proyectos terminados, atrasados y nuevos', () => {
    const tipos = new Set(base.proyectos.map((p) => situacion(base, p, HOY)));
    for (const t of ['terminado', 'atrasado', 'por_iniciar', 'en_plazo'] as const) expect(tipos).toContain(t);
    expect(sembrar(HOY, 'al_dia').proyectos.some((p) => situacion(sembrar(HOY, 'al_dia'), p, HOY) === 'atrasado')).toBe(false);
  });
  it.each(['2026-12-21', '2027-03-06', '2028-02-29'])('el escenario normal incluye observados, por revisar y aprobados con fecha %s', (hoy) => {
    const estados = new Set(sembrar(hoy).actividades.map((x) => x.estado));
    for (const x of ['pendiente', 'en_proceso', 'en_revision', 'observado', 'aprobado'] as const) expect(estados).toContain(x);
  });
  it('las jornadas simuladas avanzan con las reglas reales', () => {
    let e = base; for (let i = 1; i <= 7; i += 1) e = jornada(e, addDays(HOY, i));
    expect(e.registros.length).toBeGreaterThan(base.registros.length);
    expect(e.entregas.length).toBeGreaterThan(base.entregas.length);
  });
});

describe('escenarios A y B: incorporación, observación y corrección', () => {
  let e = hacer(base, ID.henry, { tipo: 'persona.guardar', datos: nueva() });
  const marta = ultima(e.personas).id;
  e = hacer(e, ID.henry, { tipo: 'actividad.guardar', datos: { proyectoId: 9, tipo: 'Búsqueda bibliográfica', titulo: 'Reunir normas vigentes', asignadoId: marta, entrega: addDays(HOY, 5), horasEstimadas: 6, entregable: true } });
  const act = ultima(e.actividades).id;
  it('la nueva persona ve solo su proyecto y su tarea', () => {
    const v = vistaPara(e, marta, HOY);
    expect(v.proyectos.map((p) => p.id)).toEqual([9]);
    expect(v.actividades.map((a) => a.id)).toEqual([act]);
  });
  it('se observa, se corrige, se aprueba y cuenta una sola vez', () => {
    const antes = entregablesAprobados(e, mesDe(HOY)).length;
    let x = hacer(e, marta, { tipo: 'registro.guardar', actividadId: act, fecha: HOY, horas: 3, nota: '', dificultad: '' });
    expect(x.actividades.find((a) => a.id === act)?.estado).toBe('en_proceso');
    x = hacer(x, marta, { tipo: 'entrega.enviar', actividadId: act, enlace: 'https://example.com/a', archivo: '', nota: '' });
    expect(() => hacer(x, marta, { tipo: 'entrega.enviar', actividadId: act, enlace: 'https://example.com/a', archivo: '', nota: '' })).toThrow('espera revisión');
    x = hacer(x, ID.teddy, { tipo: 'entrega.revisar', id: ultima(x.entregas).id, aprobar: false, observacion: 'Faltan dos normas.' });
    expect(entregablesAprobados(x, mesDe(HOY)).length).toBe(antes);
    x = hacer(x, marta, { tipo: 'entrega.enviar', actividadId: act, enlace: 'https://example.com/b', archivo: '', nota: '' });
    expect(x.actividades.find((a) => a.id === act)?.estado).toBe('corregido');
    x = hacer(x, ID.teddy, { tipo: 'entrega.revisar', id: ultima(x.entregas).id, aprobar: true, observacion: '' });
    expect(entregablesAprobados(x, mesDe(HOY)).length).toBe(antes + 1);
    expect(x.entregas.filter((y) => y.actividadId === act).map((y) => y.estado)).toEqual(['observada', 'aprobada']);
    expect(primeraRevision(x, x.actividades.filter((a) => a.id === act)).pct).toBe(0);
    expect(puntualidad(x, x.actividades.filter((a) => a.id === act), HOY).pct).toBe(100);
    expect(avanceProyecto(x, 9).num).toBe(6);
    expect(() => hacer(x, ID.teddy, { tipo: 'entrega.revisar', id: ultima(x.entregas).id, aprobar: true, observacion: '' })).toThrow('ya fue revisada');
  });
  it('un doble clic no guarda dos veces y una versión vieja no pisa la nueva', () => {
    const op: Operacion = { tipo: 'registro.guardar', clave: 'k1', actividadId: act, fecha: HOY, horas: 2, nota: '', dificultad: '' };
    let x = hacer(hacer(e, marta, op), marta, op);
    const mios = x.registros.filter((r) => r.personaId === marta);
    expect(mios).toHaveLength(1);
    x = hacer(x, marta, { ...op, clave: 'k2', id: mios[0].id, version: 1, horas: 4 });
    expect(() => hacer(x, marta, { ...op, clave: 'k3', id: mios[0].id, version: 1, horas: 5 })).toThrow('Otra persona modificó');
  });
  it('valida horas, fechas y enlaces', () => {
    const r = (c: object) => () => hacer(e, marta, { tipo: 'registro.guardar', actividadId: act, fecha: HOY, horas: 2, nota: '', dificultad: '', ...c } as Operacion);
    expect(r({ horas: 0 })).toThrow(); expect(r({ horas: 17 })).toThrow(); expect(r({ fecha: addDays(HOY, 1) })).toThrow('futura'); expect(r({ fecha: '2026-02-30' })).toThrow();
    expect(() => hacer(e, marta, { tipo: 'entrega.enviar', actividadId: act, enlace: 'javascript:alert(1)', archivo: '', nota: '' })).toThrow('https');
    expect(() => hacer(e, marta, { tipo: 'entrega.enviar', actividadId: act, enlace: '', archivo: '', nota: '' })).toThrow('Adjunte');
  });
});

describe('escenario C: costos', () => {
  const gasto = (id: number, importe: number, validado: boolean, proyectoId: number | null = 1, categoria = 7): GastoProyecto => ({ id, importe, validado, proyectoId, categoria, fecha: HOY });
  const e: Estado = { ...base, actividades: [1, 2, 3].map((id) => ({ ...base.actividades[0], id, asignadoId: id, estado: id === 1 ? 'aprobado' : 'en_proceso', horasEstimadas: 10 })),
    registros: [[1, 10], [2, 5.5], [3, 2.25]].map(([id, horas]) => ({ id, actividadId: id, personaId: id, horas, fecha: HOY, nota: '', dificultad: '', version: 1 })),
    costos: [[1, 18], [2, 20], [3, 15.5]].map(([personaId, valor]) => ({ personaId, valor, desde: '2026-01-01' })) };
  it('tres personas, un gasto validado y otro pendiente', () => {
    const c = costoProyecto(e, 1, [gasto(1, 150, true), gasto(2, 40, false), gasto(3, 999, true, 2), gasto(4, 500, true, 1, 1)]);
    expect(c.personal).toBe(180 + 110 + 34.88); // 2.25 × 15.5 = 34.875
    expect([c.gastos, c.porValidar, c.total]).toEqual([150, 40, 474.88]);
    expect(c.porEntregable).toBe(474.88);
    expect(c.margen).toBe(centimos(base.proyectos[0].ingreso! - 474.88));
  });
  it('sin costo por hora lo advierte en lugar de sumar cero en silencio', () => {
    expect(costoHoras({ ...e, costos: [] }, e.registros)).toEqual({ total: 0, sinTarifa: 17.75 });
  });
  it('un nuevo costo por hora no cambia lo anterior', () => {
    expect([tarifaVigente(base, ID.lucia, '2026-11-30'), tarifaVigente(base, ID.lucia, '2026-12-01')]).toEqual([18, 20]);
  });
  it('la planilla y las horas se concilian, no se suman', () => {
    expect(conciliar(1000, 870.5, 200)).toEqual({ contable: 1200, planilla: 1000, otrosGastos: 200, valorizado: 870.5, sinExplicar: 129.5 });
  });
  it('un gasto compartido se reparte al céntimo', () => {
    expect(repartir(100, [1, 1, 1])).toEqual([33.34, 33.33, 33.33]);
    for (const n of [0.01, 0.05, 123.45, 999.99]) expect(centimos(repartir(n, [40, 35, 25]).reduce((s, x) => s + x, 0))).toBe(n);
    expect(() => repartir(10, [0, 0])).toThrow();
  });
});

describe('escenario D: permisos', () => {
  it('un colaborador no recibe costos, clientes, correos ni trabajo ajeno', () => {
    const v = vistaPara(base, ID.camila, HOY);
    expect(v.costos).toEqual([]);
    expect(v.proyectos.every((p) => p.cliente === '' && p.ingreso === null && p.miembros.every((m) => m === ID.camila))).toBe(true);
    expect(v.actividades.every((a) => a.asignadoId === ID.camila)).toBe(true);
    expect(v.registros.every((r) => r.personaId === ID.camila)).toBe(true);
    expect(v.personas.filter((p) => p.id !== ID.camila).every((p) => !p.correo && !p.telefono && !p.ingreso)).toBe(true);
    expect(v.metas.every((m) => m.personaId === ID.camila)).toBe(true);
    expect(JSON.stringify(v)).not.toMatch(/huella|Cliente ficticio/);
  });
  it('Teddy ve el trabajo del equipo, sin costos ni ingresos; Henry y Johann ven todo', () => {
    const t = vistaPara(base, ID.teddy, HOY);
    expect(t.actividades).toHaveLength(base.actividades.length);
    expect([t.costos.length, t.proyectos.filter((p) => p.ingreso !== null).length]).toEqual([0, 0]);
    for (const id of [ID.henry, ID.johann]) expect(vistaPara(base, id, HOY).costos.length).toBe(base.costos.length);
    expect(vistaPara(base, ID.jeferson, HOY).proyectos).toEqual([]);
  });
  it('Bruno, temporal, pierde el acceso al día siguiente de su término', () => {
    const fin = base.personas.find((p) => p.id === ID.bruno)!.fin!;
    expect(vistaPara(base, ID.bruno, fin).personas.length).toBeGreaterThan(0);
    expect(() => vistaPara(base, ID.bruno, addDays(fin, 1))).toThrow('no está vigente');
    expect(() => vistaPara(base, ID.renzo, HOY)).toThrow();
  });
  it('nadie otorga más de lo que tiene ni cambia sus propios permisos', () => {
    const crear = (actor: number, c: Partial<Persona>) => () => hacer(base, actor, { tipo: 'persona.guardar', datos: nueva(c) });
    expect(crear(ID.teddy, {})).toThrow('no administra');
    expect(crear(ID.lucia, {})).toThrow('no administra');
    expect(crear(ID.johann, { perfil: 'gerente_general' })).toThrow('una sola cuenta');
    expect(crear(ID.henry, { perfil: 'admin_calidad', supervisorId: ID.henry, excepciones: { conceder: [], quitar: ['validar_gasto'] } })).toThrow('no llevan excepciones');
    expect(crear(ID.henry, { excepciones: { conceder: ['validar_gasto'], quitar: [] } })).toThrow('exclusivo');
    const johann = base.personas.find((p) => p.id === ID.johann)!;
    expect(() => hacer(base, ID.johann, { tipo: 'persona.guardar', id: ID.johann, datos: johann })).toThrow('sus propios permisos');
    // La Gerencia General nunca queda vacante, y fuera de Gerencia nadie toca un perfil superior.
    expect(() => hacer(base, ID.johann, { tipo: 'persona.desactivar', id: ID.henry, reasignarA: null })).toThrow('no se desactiva');
    for (const id of [ID.henry, ID.johann]) expect(() => hacer(base, ID.teddy, { tipo: 'persona.desactivar', id, reasignarA: null })).toThrow();
  });
  it('Henry y Johann tienen los mismos permisos y administran por igual', () => {
    const [h, j] = [ID.henry, ID.johann].map((id) => base.personas.find((p) => p.id === id)!);
    expect(accionesDe(j)).toEqual(accionesDe(h));
    expect(pantallasDe(j)).toEqual(pantallasDe(h));
    for (const [actor, otro] of [[h, j], [j, h]]) {
      const { id, acceso: _a, version, activo: _b, guiaVista: _g, ...datos } = otro; void _a; void _b; void _g;
      expect(hacer(base, actor.id, { tipo: 'persona.guardar', id, version, datos: { ...datos, telefono: '999111222' } }).personas.find((p) => p.id === id)!.telefono).toBe('999111222');
    }
  });
  it('validar gastos es solo de Gerencia', () => {
    expect(base.personas.filter((p) => accionesDe(p).includes('validar_gasto')).map((p) => p.id)).toEqual([ID.henry, ID.johann]);
    expect(PERFILES.filter((p) => p.acciones.includes('validar_gasto')).map((p) => p.id)).toEqual(['gerente_general', 'admin_calidad']);
  });
  it('un colaborador no opera sobre lo ajeno', () => {
    const ajena = base.actividades.find((a) => a.asignadoId === ID.diego && a.estado !== 'aprobado')!;
    expect(() => hacer(base, ID.camila, { tipo: 'registro.guardar', actividadId: ajena.id, fecha: HOY, horas: 1, nota: '', dificultad: '' })).toThrow('sus actividades');
    const entrega = base.entregas.find((x) => x.estado === 'por_revisar')!;
    for (const id of [ID.camila, ID.jeferson, entrega.autorId]) expect(() => hacer(base, id, { tipo: 'entrega.revisar', id: entrega.id, aprobar: true, observacion: '' })).toThrow('permiso');
    expect(() => hacer(base, ID.teddy, { tipo: 'costo.fijar', personaId: ID.lucia, valor: 9, desde: HOY })).toThrow('permiso');
  });
  it('las pantallas dependen del perfil', () => {
    const rutas = (id: number) => pantallasDe(base.personas.find((p) => p.id === id)!).map((x) => x.ruta);
    expect(rutas(ID.lucia)).toEqual(['/inicio', '/investigacion', '/reuniones']);
    expect(rutas(ID.teddy)).toEqual(['/inicio', '/investigacion', '/procesos', '/reuniones']);
    expect(rutas(ID.johann)).toContain('/colaboradores');
  });
  it('rechaza correos repetidos', () => {
    expect(() => hacer(base, ID.henry, { tipo: 'persona.guardar', datos: nueva({ correo: 'LUCIA.paredes@example.com' }) })).toThrow('Ya existe');
  });
});

describe('escenario E: retiro', () => {
  it('transfiere lo pendiente, conserva el historial y revoca el acceso', () => {
    const abiertas = base.actividades.filter((a) => a.asignadoId === ID.camila && a.estado !== 'aprobado').map((a) => a.id);
    expect(() => hacer(base, ID.henry, { tipo: 'persona.desactivar', id: ID.camila, reasignarA: null })).toThrow('quién continuará');
    const e = hacer(base, ID.henry, { tipo: 'persona.desactivar', id: ID.camila, reasignarA: ID.lucia });
    expect(e.registros).toEqual(base.registros);
    expect(e.entregas).toEqual(base.entregas);
    expect(e.actividades.filter((a) => abiertas.includes(a.id)).every((a) => a.asignadoId === ID.lucia)).toBe(true);
    expect(entregablesAprobados(e, mesDe(HOY), ID.camila)).toHaveLength(entregablesAprobados(base, mesDe(HOY), ID.camila).length);
    for (const p of base.proyectos) expect(costoProyecto(e, p.id, []).total).toBe(costoProyecto(base, p.id, []).total);
    expect(e.bitacora.filter((b) => b.accion === 'Transfirió la actividad').every((b) => b.actorId === ID.henry)).toBe(true);
    expect(() => vistaPara(e, ID.camila, HOY)).toThrow();
    expect(() => hacer(e, ID.camila, { tipo: 'persona.guia', vista: true })).toThrow();
  });
});

describe('avisos', () => {
  it('lunes resume; otros días solo lo urgente; fin de semana nada', () => {
    const lunesAvisos = avisosDelDia(base, HOY);
    expect(lunesAvisos.find((a) => a.personaId === ID.henry)?.lineas.join()).toContain('Semana pasada');
    expect(avisosDelDia(base, '2026-12-20')).toEqual([]);
    expect(avisosDelDia(base, '2026-12-22').length).toBeLessThan(lunesAvisos.length);
    expect(lunesAvisos.some((a) => a.personaId === ID.renzo)).toBe(false);
  });
  it('no filtra costos a quien no debe y deja de avisar lo entregado', () => {
    const g = { gastosPorValidar: 2, importePorValidar: 100, costoMes: 1000, costoMesAnterior: 900, areaMayor: 'Marketing' };
    const avisos = avisosDelDia(base, HOY, g);
    expect(avisos.filter((a) => /S\//.test(a.lineas.join())).map((a) => a.personaId)).toEqual([ID.henry, ID.johann]);
    const a = base.actividades.find((x) => x.estado === 'observado')!;
    const e = hacer(base, a.asignadoId, { tipo: 'entrega.enviar', actividadId: a.id, enlace: 'https://example.com/c', archivo: '', nota: '' });
    const lineas = (x: Estado) => avisosDelDia(x, HOY).find((y) => y.personaId === a.asignadoId)?.lineas.filter((l) => l === `Corregir: ${a.titulo}`).length ?? 0;
    expect(lineas(e)).toBe(lineas(base) - 1);
  });
  it('no duplica envíos y reintenta los fallidos hasta tres veces', () => {
    const avisos = avisosDelDia(base, HOY);
    let envios = simularEnvio([], avisos, HOY, (a) => a === avisos[0]);
    for (let i = 0; i < 4; i += 1) envios = simularEnvio(envios, avisos, HOY, (a) => a === avisos[0]);
    expect(envios).toHaveLength(avisos.length);
    expect(envios[0]).toMatchObject({ intentos: 3, estado: 'fallido' });
    expect(envios.slice(1).every((x) => x.intentos === 1)).toBe(true);
  });
});

describe('claves', () => {
  it('son aleatorias, se guardan como huella con sal y se exige una clave razonable', async () => {
    const clave = claveTemporal();
    expect(clave).toMatch(/^[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
    const a = await huellaDe(clave); const b = await huellaDe(clave);
    expect(a.huella).not.toBe(b.huella);
    expect((await huellaDe(clave, a.sal)).huella).toBe(a.huella);
    const p = { nombre: 'Lucía Paredes', correo: 'lucia@example.com' };
    expect([motivoClaveDebil('corta', p), motivoClaveDebil('paredes12345', p), motivoClaveDebil('aaaaaaaaaaaa', p)].every(Boolean)).toBe(true);
    expect(motivoClaveDebil('mesa verde 48 ríos', p)).toBeNull();
  });
});
