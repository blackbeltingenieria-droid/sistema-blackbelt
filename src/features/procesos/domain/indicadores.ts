import { resumenMensual } from './avance.js';
import type { Objetivo } from './objetivos.js';
// features/procesos/domain/indicadores.ts
// Cálculo de los indicadores del portafolio de procesos a partir de los registros (formatos).
// Funciones puras: las usan la página y las pruebas. Los códigos coinciden con las fichas de indicador
// de procesos.blackbeltcorp.com (#/i/<código>).

import { CATALOGO, CATALOGO_POR_COD, type Sentido } from './catalogo.js';
import type { Registro } from './tablas.js';

export interface Datos {
  plan?: Objetivo[];
  contactos: Registro[]; casos: Registro[]; partes: Registro[]; entregas: Registro[]; encuestas: Registro[];
  muestreos: Registro[]; no_conformidades: Registro[]; reclamos: Registro[]; acuerdos: Registro[]; metas: Registro[];
  /** Valores registrados a mano (indicadores de origen 'manual'). Opcional para no romper llamadas antiguas. */
  mediciones?: Registro[];
}

export type Semaforo = 'verde' | 'amarillo' | 'rojo' | 'sin_meta' | 'sin_datos';

export interface Indicador {
  resumen?: ReturnType<typeof resumenMensual>;
  cod: string;
  nombre: string;
  proceso: string;
  unidad: string;
  valor: number | null;
  numerador: number;
  denominador: number;
  detalle: string;
  semaforo: Semaforo;
  sentido: Sentido;
  responsable: string;
  frecuencia: string;
  origen: 'auto' | 'manual';
  /** Hay meta pero aún no la aprueba Henry. */
  metaProvisional: boolean;
  /** Meta usada para el semáforo (si hay). */
  meta: { verde: number; amarillo: number } | null;
}

const fechaLima = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Lima' });
function fechaLocal(v: unknown) {
  if (typeof v !== 'string') return '';
  if (!v.includes('T') || !/(Z|[+-]\d\d:\d\d)$/.test(v)) return v;
  const t = Date.parse(v);
  return Number.isFinite(t) ? fechaLima.format(t) : '';
}
const mesDe = (v: unknown): string | null => fechaLocal(v).slice(0, 7) || null;
const dia = (v: unknown): string | null => (typeof v === 'string' && v.length >= 10 ? v.slice(0, 10) : null);
const si = (v: unknown) => v === true || v === 'true';
const num = (v: unknown): number | null => (v === null || v === undefined || v === '' || Number.isNaN(Number(v)) ? null : Number(v));
const diasEntre = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
const pct = (n: number, d: number) => (d === 0 ? null : Math.round((1000 * n) / d) / 10);
const prom = (xs: number[]) => (xs.length ? Math.round((10 * xs.reduce((a, b) => a + b, 0)) / xs.length) / 10 : null);

export function semaforo(valor: number | null, meta: Registro | undefined): Semaforo {
  if (valor === null) return 'sin_datos';
  if (!meta) return 'sin_meta';
  const verde = Number(meta.verde), amarillo = Number(meta.amarillo);
  if (meta.sentido === 'menor') return valor <= verde ? 'verde' : valor <= amarillo ? 'amarillo' : 'rojo';
  return valor >= verde ? 'verde' : valor >= amarillo ? 'amarillo' : 'rojo';
}

type MetaAnterior = { hasta: string; verde: unknown; amarillo: unknown; sentido: unknown; estado: unknown };
/** Meta que regía en `mes`. Cambiar una meta no altera los meses cerrados. */
export function metaDelMes(meta: Registro, mes: string): Registro {
  const previas = (meta.anteriores as MetaAnterior[] | null | undefined) ?? [];
  const previa = previas.filter((m) => m.hasta >= mes).sort((a, b) => a.hasta.localeCompare(b.hasta))[0];
  return previa ? { ...meta, ...previa } : meta;
}
/** Conserva la meta vigente hasta `hasta` (AAAA-MM) cuando sus valores cambian. */
export function reemplazarMeta(actual: Registro, nueva: Registro, hasta: string): Registro {
  const previas = (actual.anteriores as MetaAnterior[] | null | undefined) ?? [];
  const igual = ['verde', 'amarillo', 'sentido'].every((k) => String(actual[k]) === String(nueva[k]));
  if (igual || previas.some((m) => m.hasta === hasta)) return { ...actual, ...nueva, anteriores: previas };
  return { ...actual, ...nueva, anteriores: [...previas, { hasta, verde: actual.verde, amarillo: actual.amarillo, sentido: actual.sentido, estado: actual.estado }] };
}

/** Indicadores del mes `mes` (AAAA-MM). `hoy` (AAAA-MM-DD) decide qué plazos ya vencieron. */
export function calcularIndicadores(d: Datos, mes: string, hoy: string): Indicador[] {
  const metas = new Map(d.metas.map((m) => [String(m.indicador), metaDelMes(m, mes)]));
  const casoPorId = new Map(d.casos.map((c) => [Number(c.id), c]));
  const contactoPorId = new Map(d.contactos.map((c) => [Number(c.id), c]));
  const fechaParte = new Map(d.partes.map((p) => [`${p.caso_id}-${p.numero}`, dia(p.fecha_comprometida)]));
  const out: Indicador[] = [];
  const add = (cod: string, nombre: string, proceso: string, unidad: string, valor: number | null,
    numerador: number, denominador: number, detalle: string, sentido: Sentido = 'mayor', origen: 'auto' | 'manual' = 'auto') => {
    const meta = metas.get(cod);
    const cat = CATALOGO_POR_COD.get(cod);
    const indicador: Indicador = {
      cod, nombre, proceso, unidad, valor, numerador, denominador, detalle,
      sentido: meta?.sentido === 'menor' || meta?.sentido === 'mayor' ? meta.sentido : sentido,
      semaforo: semaforo(valor, meta),
      responsable: cat?.responsable ?? 'Por definir', frecuencia: cat?.frecuencia ?? 'Mensual', origen,
      metaProvisional: !!meta && meta.estado !== 'aprobada',
      meta: meta ? { verde: Number(meta.verde), amarillo: Number(meta.amarillo) } : null,
    };
    out.push(indicador);
    return indicador;
  };

  // ---------- M.01 Gestión comercial
  const contactosMes = d.contactos.filter((c) => mesDe(c.fecha_contacto) === mes);
  const meets = d.contactos.filter((c) => si(c.meet_realizado) && mesDe(c.fecha_meet ?? c.fecha_contacto) === mes);
  const contratados = meets.filter((c) => c.resultado === 'contratado').length;
  add('M.01.I01', 'Tasa de conversión', 'M.01', '%', pct(contratados, meets.length), contratados, meets.length,
    `${contratados} contratos de ${meets.length} Meet`);

  const respuestas = contactosMes.filter((c) => c.fecha_respuesta)
    .map((c) => (Date.parse(String(c.fecha_respuesta)) - Date.parse(String(c.fecha_contacto))) / 60000)
    .filter((m) => m >= 0);
  add('M.01.I05', 'Tiempo de primera respuesta', 'M.01', 'min', prom(respuestas), respuestas.length, contactosMes.length,
    `${respuestas.length} de ${contactosMes.length} contactos con hora de respuesta`, 'menor');

  const casosContratoMes = d.casos.filter((c) => mesDe(c.fecha_contrato) === mes);
  const cierres = casosContratoMes.map((c) => {
    const ct = contactoPorId.get(Number(c.contacto_id));
    const a = ct ? dia(fechaLocal(ct.fecha_contacto)) : null, b = dia(c.fecha_contrato);
    return a && b ? diasEntre(a, b) : null;
  }).filter((x): x is number => x !== null && x >= 0);
  add('M.01.I02', 'Tiempo de cierre', 'M.01', 'días', prom(cierres), cierres.length, casosContratoMes.length,
    `${cierres.length} casos con contacto enlazado`, 'menor');

  const completos = casosContratoMes.filter((c) => si(c.contrato_cotizacion_cronograma) && si(c.anexo_rondas_cambios)).length;
  add('M.01.I03', 'Contratos completos', 'M.01', '%', pct(completos, casosContratoMes.length), completos, casosContratoMes.length,
    `${completos} de ${casosContratoMes.length} con cotización, cronograma y anexo`);

  // ---------- E.03 Marketing
  const porCanal = contactosMes.reduce<Record<string, number>>((acc, c) => { const k = String(c.canal); acc[k] = (acc[k] ?? 0) + 1; return acc; }, {});
  add('E.03.I01', 'Contactos por canal', 'E.03', 'n.º', contactosMes.length ? contactosMes.length : null, contactosMes.length, contactosMes.length,
    Object.entries(porCanal).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(' · ') || 'Sin contactos');

  // ---------- M.02 Investigación
  const entregasMes = d.entregas.filter((e) => mesDe(e.fecha_envio) === mes);
  const primeras = entregasMes.filter((e) => Number(e.ronda) === 1 && e.resultado !== 'pendiente');
  const aceptadas = primeras.filter((e) => e.resultado === 'aceptada').length;
  add('M.02.I01', 'Aceptación en primera entrega', 'M.02', '%', pct(aceptadas, primeras.length), aceptadas, primeras.length,
    `${aceptadas} de ${primeras.length} primeras entregas sin observaciones`);

  const casosCerradosMes = d.casos.filter((c) => c.estado === 'cerrado' && mesDe(c.fecha_cierre) === mes);
  const idsCerrados = new Set(casosCerradosMes.map((c) => Number(c.id)));
  const correcciones = d.entregas.filter((e) => idsCerrados.has(Number(e.caso_id)) && Number(e.ronda) > 1).length;
  add('M.02.I02', 'Rondas de corrección por caso', 'M.02', 'rondas',
    casosCerradosMes.length ? Math.round((10 * correcciones) / casosCerradosMes.length) / 10 : null, correcciones, casosCerradosMes.length,
    `${correcciones} reenvíos en ${casosCerradosMes.length} casos cerrados`, 'menor');

  // Se cuentan los compromisos del mes, también los que vencieron sin entrega: omitirlos mejoraría el resultado.
  const compromisos = new Map<string, { limite: string; enviada: string | null }>();
  for (const [clave, limite] of fechaParte) if (limite) compromisos.set(clave, { limite, enviada: null });
  for (const e of d.entregas.filter((x) => Number(x.ronda) === 1)) {
    const clave = `${e.caso_id}-${e.parte_numero}`; const limite = dia(e.fecha_comprometida) ?? fechaParte.get(clave);
    if (limite) compromisos.set(clave, { limite, enviada: dia(e.fecha_envio) });
  }
  const conFecha = [...compromisos.values()].filter((x) => mesDe(x.limite) === mes && (x.enviada || x.limite < hoy));
  const aTiempo = conFecha.filter((x) => x.enviada && x.enviada <= x.limite).length;
  add('M.02.I03', 'Entregas a tiempo', 'M.02', '%', pct(aTiempo, conFecha.length), aTiempo, conFecha.length,
    `${aTiempo} de ${conFecha.length} entregas comprometidas para el mes`);

  const sv = new Set(['SV-01', 'SV-02', 'SV-03']);
  const entregasConReporte = entregasMes.filter((e) => sv.has(String(casoPorId.get(Number(e.caso_id))?.servicio)));
  const conReporte = entregasConReporte.filter((e) => num(e.sim_pct) !== null && num(e.ia_pct) !== null && si(e.reportes_archivados)).length;
  add('M.02.I05', 'Avances con reporte de %SIM e %IA', 'M.02', '%', pct(conReporte, entregasConReporte.length), conReporte, entregasConReporte.length,
    `${conReporte} de ${entregasConReporte.length} avances de SV-01 a SV-03`);

  // ---------- M.07 Satisfacción y cierre
  const respondidas = d.encuestas.filter((e) => mesDe(e.fecha_respuesta) === mes && num(e.puntaje) !== null);
  add('M.07.I01', 'Satisfacción del cliente', 'M.07', 'pts', prom(respondidas.map((e) => Number(e.puntaje))), respondidas.length, respondidas.length,
    `${respondidas.length} encuestas respondidas (escala 1 a 5)`);

  const enviadas = d.encuestas.filter((e) => mesDe(e.fecha_envio) === mes);
  const contestadas = enviadas.filter((e) => e.fecha_respuesta).length;
  const inter = enviadas.filter((e) => e.tipo === 'intermedia'), fin = enviadas.filter((e) => e.tipo === 'final');
  add('M.07.I02', 'Tasa de respuesta de encuestas', 'M.07', '%', pct(contestadas, enviadas.length), contestadas, enviadas.length,
    `Intermedia ${inter.filter((e) => e.fecha_respuesta).length}/${inter.length} · final ${fin.filter((e) => e.fecha_respuesta).length}/${fin.length}`);

  const conConformidad = casosCerradosMes.filter((c) => si(c.conformidad_registrada)).length;
  add('M.07.I03', 'Casos cerrados con conformidad', 'M.07', '%', pct(conConformidad, casosCerradosMes.length), conConformidad, casosCerradosMes.length,
    `${conConformidad} de ${casosCerradosMes.length} casos cerrados`);

  // ---------- S.04 Legal
  const iniciados = d.casos.filter((c) => mesDe(c.fecha_inicio) === mes);
  const conContrato = iniciados.filter((c) => dia(c.fecha_contrato) && String(dia(c.fecha_contrato)) <= String(dia(c.fecha_inicio))).length;
  add('S.04.I01', 'Casos con contrato antes de iniciar', 'S.04', '%', pct(conContrato, iniciados.length), conContrato, iniciados.length,
    `${conContrato} de ${iniciados.length} casos iniciados`);

  // ---------- E.01 Reunión de calidad y planeamiento
  const vencidos = d.acuerdos.filter((a) => mesDe(a.fecha_limite) === mes && String(dia(a.fecha_limite)) <= hoy);
  const cumplidos = vencidos.filter((a) => dia(a.fecha_cumplido) && String(dia(a.fecha_cumplido)) <= String(dia(a.fecha_limite))).length;
  add('E.01.I02', 'Cumplimiento de acuerdos', 'E.01', '%', pct(cumplidos, vencidos.length), cumplidos, vencidos.length,
    `${cumplidos} de ${vencidos.length} acuerdos con fecha vencida`);

  // ---------- E.02 Calidad
  const ncVencidas = d.no_conformidades.filter((n) => mesDe(n.fecha_limite) === mes && String(dia(n.fecha_limite)) <= hoy);
  const ncATiempo = ncVencidas.filter((n) => dia(n.fecha_cierre) && String(dia(n.fecha_cierre)) <= String(dia(n.fecha_limite))).length;
  add('E.02.I03', 'Acciones correctivas cerradas a tiempo', 'E.02', '%', pct(ncATiempo, ncVencidas.length), ncATiempo, ncVencidas.length,
    `${ncATiempo} de ${ncVencidas.length} acciones con fecha vencida`);

  const muestras = d.muestreos.filter((m) => mesDe(m.fecha) === mes);
  const conformes = muestras.filter((m) => si(m.conforme)).length;
  add('E.02.I04', 'Avances conformes en el muestreo', 'E.02', '%', pct(conformes, muestras.length), conformes, muestras.length,
    `${conformes} de ${muestras.length} avances revisados`);

  const reclamosMes = d.reclamos.filter((r) => mesDe(r.fecha) === mes);
  const enPlazo = reclamosMes.filter((r) => dia(r.fecha_respuesta) && diasEntre(String(dia(r.fecha)), String(dia(r.fecha_respuesta))) <= Number(r.plazo_dias ?? 3)).length;
  add('E.02.I05', 'Reclamos atendidos en plazo', 'E.02', '%', pct(enPlazo, reclamosMes.length), enPlazo, reclamosMes.length,
    `${enPlazo} de ${reclamosMes.length} reclamos`);

  // E.01.I01 se alimenta del plan cuando está habilitado el seguimiento de objetivos.
  const general = CATALOGO_POR_COD.get('E.01.I01')!;
  {
    const r = resumenMensual(d.plan ?? [], mes);
    const detalle = !r.total ? 'Sin objetivos mensuales' : r.avance === null ? 'Sin avances registrados' :
      r.cumplidos + ' de ' + r.total + ' objetivos cumplidos · Avance promedio ' + r.avance + ' % · ' + r.sinDato + ' sin dato';
    add(general.cod, general.nombre, general.proceso, general.unidad, r.cumplimiento, r.cumplidos, r.total, detalle).resumen = r;
  }
  const medidas = new Map((d.mediciones ?? []).filter((m) => m.periodo === mes).map((m) => [String(m.indicador), m]));
  for (const cat of CATALOGO.filter((c) => c.origen === 'manual')) {

    const m = medidas.get(cat.cod);
    const valor = m ? num(m.valor) : null;
    const n = m ? num(m.numerador) : null, den = m ? num(m.denominador) : null;
    const detalle = !m
      ? (cat.frecuencia === 'Mensual' ? 'Sin registro este mes' : `${cat.frecuencia}: se registra al cierre del periodo`)
      : [n !== null && den !== null ? (cat.cod === 'E.03.I02' ? `S/ ${n} en anuncios · ${den} contratos` : `${n} de ${den}`) : null, m.comentario ? String(m.comentario) : null].filter(Boolean).join(' · ') || 'Registrado a mano';
    add(cat.cod, cat.nombre, cat.proceso, cat.unidad, valor, n ?? 0, den ?? 0, detalle, cat.sentido, 'manual');
  }

  return out;
}

const ORDEN_TIPO = 'EMS';
/** Orden del mapa: estratégicos, misionales y de soporte; luego por código. */
export const compararProceso = (a: string, b: string) =>
  a[0] === b[0] ? a.localeCompare(b) : ORDEN_TIPO.indexOf(a[0]) - ORDEN_TIPO.indexOf(b[0]);

export interface FilaHistorial { cod: string; nombre: string; proceso: string; unidad: string; meses: Record<string, Indicador> }

/** Valor y semáforo de cada indicador en cada mes de `meses` (AAAA-MM). */
export function historial(d: Datos, meses: string[], hoy: string): FilaHistorial[] {
  const filas = new Map<string, FilaHistorial>();
  for (const mes of meses) {
    for (const i of calcularIndicadores(d, mes, hoy)) {
      const f = filas.get(i.cod) ?? { cod: i.cod, nombre: i.nombre, proceso: i.proceso, unidad: i.unidad, meses: {} };
      f.meses[mes] = i;
      filas.set(i.cod, f);
    }
  }
  return [...filas.values()].sort((a, b) => compararProceso(a.proceso, b.proceso) || a.cod.localeCompare(b.cod));
}

export interface ResumenProceso {
  proceso: string; verde: number; amarillo: number; rojo: number; sin_meta: number; sin_datos: number; total: number;
  /** % en meta sobre los que tienen meta y dato; null si ninguno. */
  pctEnMeta: number | null;
}

export function resumenPorProceso(indicadores: Indicador[]): ResumenProceso[] {
  const m = new Map<string, ResumenProceso>();
  for (const i of indicadores) {
    const r = m.get(i.proceso) ?? { proceso: i.proceso, verde: 0, amarillo: 0, rojo: 0, sin_meta: 0, sin_datos: 0, total: 0, pctEnMeta: null };
    r[i.semaforo] += 1; r.total += 1;
    m.set(i.proceso, r);
  }
  return [...m.values()].map((r) => {
    const medidos = r.verde + r.amarillo + r.rojo;
    return { ...r, pctEnMeta: medidos ? Math.round((100 * r.verde) / medidos) : null };
  }).sort((a, b) => compararProceso(a.proceso, b.proceso));
}

/** Indicadores en rojo o amarillo, primero los rojos. */
export function incumplidos(indicadores: Indicador[]): Indicador[] {
  const peso = (s: Semaforo) => (s === 'rojo' ? 0 : 1);
  return indicadores.filter((i) => i.semaforo === 'rojo' || i.semaforo === 'amarillo')
    .sort((a, b) => peso(a.semaforo) - peso(b.semaforo) || compararProceso(a.proceso, b.proceso) || a.cod.localeCompare(b.cod));
}

/** Meses (AAAA-MM) con algún registro, del más reciente al más antiguo; incluye siempre el mes actual. */
export function mesesConDatos(d: Datos, mesActual: string): string[] {
  const s = new Set<string>([mesActual]);
  for (const o of d.plan ?? []) if (o.frecuencia === 'Mes') s.add(o.inicio.slice(0,7));
  const campos: [Registro[], string[]][] = [
    [d.contactos, ['fecha_contacto', 'fecha_meet']], [d.casos, ['fecha_contrato', 'fecha_inicio', 'fecha_cierre']],
    [d.entregas, ['fecha_envio']], [d.encuestas, ['fecha_envio', 'fecha_respuesta']], [d.muestreos, ['fecha']],
    [d.no_conformidades, ['fecha_limite']], [d.reclamos, ['fecha']], [d.acuerdos, ['fecha_limite']],
    [d.mediciones ?? [], ['periodo']],
  ];
  for (const [filas, keys] of campos) for (const f of filas) for (const k of keys) { const m = mesDe(f[k]); if (m) s.add(m); }
  return [...s].sort().reverse();
}
