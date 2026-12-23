// Orden de trabajo: un paso se abre cuando el anterior está listo. Sigue los diagramas M.01, M.02 y E.03 del portafolio.
import type { Registro } from './tablas';

export type EstadoPaso = 'hecho' | 'actual' | 'falta';
export interface Avance<P extends string> { pasos: { id: P; nombre: string; estado: EstadoPaso }[]; actual: P | null }
function avance<P extends string>(nombres: Record<P, string>, actual: P | null): Avance<P> {
  const ids = Object.keys(nombres) as P[]; const n = actual ? ids.indexOf(actual) : ids.length;
  return { actual, pasos: ids.map((id, i) => ({ id, nombre: nombres[id], estado: i < n ? 'hecho' : i === n ? 'actual' : 'falta' })) };
}

// ─── Investigación: contrato → partes → (revisión → similitud e IA → envío → respuesta) por cada parte → cierre
export const PASOS_CASO = { contrato: 'Contrato', plan: 'Partes', revision: 'Revisión', reportes: 'Similitud e IA', envio: 'Entrega', respuesta: 'Respuesta', cierre: 'Cierre' } as const;
export type PasoCaso = keyof typeof PASOS_CASO;
/** Límite provisional: cada universidad fija el suyo y se anota con el contrato. */
export const LIMITE = 20;
export interface Medicion { fecha: string; sim: number; ia: number; archivado: boolean }
/** Lo que se prepara antes de enviar una ronda. */
export interface Borrador { revision: string | null; mediciones: Medicion[] }

const num = (v: unknown) => (v === null || v === undefined || v === '' ? null : Number(v)); const si = (v: unknown) => v === true || v === 'true';
export const contratoListo = (c: Registro) => !!c.fecha_contrato && si(c.contrato_cotizacion_cronograma);
export const limites = (c: Registro) => ({ sim: num(c.sim_max) ?? LIMITE, ia: num(c.ia_max) ?? LIMITE });
/** El asesoramiento por horas (SV-05) no entrega documento, así que no lleva reportes. */
export const llevaReportes = (c: Registro) => c.servicio !== 'SV-05';
export const cumple = (c: Registro, m: Medicion | undefined) => !!m && m.archivado && m.sim <= limites(c).sim && m.ia <= limites(c).ia;
export const claveRonda = (caso: unknown, parte: unknown, ronda: number) => `${caso}-${parte}-${ronda}`;

export type EstadoParte = 'aceptada' | 'espera' | 'corregir' | 'en_curso' | 'bloqueada';
export interface ParteDelCaso { fila: Registro; estado: EstadoParte; ronda: number; ultimo?: Registro }
export function partesDelCaso(caso: Registro, partes: Registro[], entregas: Registro[]): ParteDelCaso[] {
  let abierta = false;
  return partes.filter((p) => p.caso_id === caso.id).sort((a, b) => Number(a.numero) - Number(b.numero)).map((fila) => {
    const ultimo = entregas.filter((e) => e.caso_id === caso.id && Number(e.parte_numero) === Number(fila.numero)).sort((a, b) => Number(b.ronda) - Number(a.ronda))[0]; const n = Number(ultimo?.ronda ?? 0);
    if (ultimo?.resultado === 'aceptada') return { fila, ultimo, ronda: n, estado: 'aceptada' };
    const estado: EstadoParte = abierta ? 'bloqueada' : ultimo?.resultado === 'pendiente' ? 'espera' : ultimo ? 'corregir' : 'en_curso'; abierta = true;
    return { fila, ultimo, estado, ronda: ultimo?.resultado === 'pendiente' ? n : n + 1 };
  });
}
export function flujoCaso(caso: Registro, partes: Registro[], entregas: Registro[], borradores: Record<string, Borrador>) {
  const lista = partesDelCaso(caso, partes, entregas); const parte = lista.find((p) => p.estado !== 'aceptada');
  const borrador = parte && borradores[claveRonda(caso.id, parte.fila.numero, parte.ronda)];
  const actual: PasoCaso | null = caso.estado === 'cerrado' ? null : !contratoListo(caso) ? 'contrato' : !lista.length || (parte && !parte.fila.fecha_comprometida) ? 'plan' : !parte ? 'cierre'
    : parte.estado === 'espera' ? 'respuesta' : !borrador?.revision ? 'revision' : llevaReportes(caso) && !cumple(caso, borrador.mediciones.at(-1)) ? 'reportes' : 'envio';
  const a = avance(PASOS_CASO, actual); return { actual, pasos: a.pasos.filter((p) => p.id !== 'reportes' || llevaReportes(caso)), partes: lista, parte, borrador };
}

/** Motivo por el que un registro se salta el orden, o null. Lo ya guardado no se vuelve a juzgar. */
export function saltaPaso(tabla: string, nuevo: Registro, original: Registro | undefined, d: { casos: Registro[]; partes: Registro[]; entregas: Registro[] }, hoy: string): string | null {
  const caso = d.casos.find((c) => c.id === (tabla === 'casos' ? nuevo.id : nuevo.caso_id));
  if (tabla === 'partes' && !original && caso && !contratoListo(caso)) return 'Primero el contrato: falta la firma con cotización y cronograma.';
  if (tabla === 'entregas' && caso) {
    const f = { ...original, ...nuevo }; const soloRespuesta = original && ['ronda', 'parte_numero', 'fecha_envio', 'sim_pct', 'ia_pct', 'reportes_archivados', 'revision_tecnica'].every((k) => (original[k] ?? null) === (f[k] ?? null)); if (soloRespuesta) return null;
    if (!contratoListo(caso)) return 'Primero el contrato: falta la firma con cotización y cronograma.';
    if (!original) {
      const lista = partesDelCaso(caso, d.partes, d.entregas); const p = lista.find((x) => Number(x.fila.numero) === Number(f.parte_numero));
      if (!p) return 'Primero agregue esta parte con su fecha.';
      if (p.estado === 'bloqueada') return `Primero termine «${lista.find((x) => x.estado !== 'aceptada')!.fila.nombre}».`;
      if (p.estado === 'espera') return 'Primero registre la respuesta del cliente a lo ya enviado.';
      if (p.estado === 'aceptada') return 'El cliente ya aceptó esta parte.';
      if (Number(f.ronda) !== p.ronda) return `La entrega que sigue es la ronda ${p.ronda}.`;
    }
    if (!f.fecha_envio || String(f.fecha_envio).slice(0, 10) > hoy) return 'La fecha de entrega no puede ser posterior a hoy.';
    if (String(f.fecha_envio).slice(0, 10) < String(caso.fecha_contrato).slice(0, 10)) return 'La entrega no puede ser anterior al contrato.';
    if (!si(f.revision_tecnica)) return 'Primero la revisión del documento.';
    if (llevaReportes(caso)) {
      const m = num(f.sim_pct) === null || num(f.ia_pct) === null ? undefined : { fecha: '', sim: Number(f.sim_pct), ia: Number(f.ia_pct), archivado: si(f.reportes_archivados) };
      if (!m || !m.archivado) return 'Primero los dos reportes de esta entrega, similitud e IA, guardados en la carpeta.';
      if (!cumple(caso, m)) return `Los reportes pasan el límite (${limites(caso).sim} % de similitud y ${limites(caso).ia} % de IA). Corrija y mida otra vez.`;
    }
  }
  if (tabla === 'casos' && nuevo.estado === 'cerrado' && original?.estado !== 'cerrado') {
    const lista = partesDelCaso({ ...original, ...nuevo }, d.partes, d.entregas);
    if (!lista.length || lista.some((p) => p.estado !== 'aceptada')) return 'Para cerrar, el cliente debe haber aceptado todas las partes.';
    if (!si(nuevo.conformidad_registrada ?? original?.conformidad_registrada)) return 'Para cerrar falta la conformidad del cliente.';
  }
  if (tabla === 'contactos') {
    const f = { ...original, ...nuevo };
    if (si(f.meet_realizado) && !si(original?.meet_realizado) && !f.fecha_respuesta) return 'Primero registre cuándo se le respondió.';
    if (f.resultado === 'contratado' && original?.resultado !== 'contratado' && !si(f.meet_realizado)) return 'Primero registre la reunión con el cliente.';
  }
  return null;
}

// ─── Marketing: cada consulta y cada campaña
export const PASOS_CONSULTA = { consulta: 'Consulta', respuesta: 'Respuesta', reunion: 'Reunión', resultado: 'Resultado' } as const;
export type PasoConsulta = keyof typeof PASOS_CONSULTA;
export const flujoConsulta = (c: Registro) => avance(PASOS_CONSULTA, c.resultado !== 'en_seguimiento' ? null : !c.fecha_respuesta ? 'respuesta' : !si(c.meet_realizado) ? 'reunion' : 'resultado');

export const PASOS_CAMPANA = { plan: 'Plan', diseno: 'Diseño', aprobacion: 'Aprobación', publicacion: 'Publicación', medicion: 'Medición', cierre: 'Cierre' } as const;
export type PasoCampana = keyof typeof PASOS_CAMPANA;
export interface Campana {
  id: number; nombre: string; canal: string; objetivo: string; presupuesto: number; limite: string; creada: string;
  pieza: string; observacion: string; aprobada: string | null; aprobo: string; publicada: string | null; consultas: number | null; gasto: number | null; aprendizaje: string; cerrada: string | null;
}
export const flujoCampana = (c: Campana) => avance(PASOS_CAMPANA, c.cerrada ? null : !c.pieza ? 'diseno' : !c.aprobada ? 'aprobacion' : !c.publicada ? 'publicacion' : c.consultas === null || c.gasto === null ? 'medicion' : 'cierre');
/** Aplica un paso y solo ese: rechaza cualquier dato de un paso que todavía no toca. */
export function avanzarCampana(c: Campana, paso: PasoCampana, d: Partial<Campana>, actor: { nombre: string; gerente: boolean }, hoy: string): Campana {
  const { actual } = flujoCampana(c); if (actual !== paso) throw Error(actual ? `Primero complete «${PASOS_CAMPANA[actual]}».` : 'Esta campaña ya se cerró.');
  if (paso === 'diseno') { if (!d.pieza?.trim()) throw Error('Pegue el enlace o el nombre de la pieza.'); return { ...c, pieza: d.pieza.trim(), observacion: '' }; }
  if (paso === 'aprobacion') {
    if (!actor.gerente) throw Error('La aprobación la da Gerencia.');
    if (d.observacion !== undefined) { if (d.observacion.trim().length < 5) throw Error('Explique qué debe cambiar.'); return { ...c, pieza: '', observacion: d.observacion.trim() }; }
    return { ...c, aprobada: hoy, aprobo: actor.nombre };
  }
  if (paso === 'publicacion') { if (!d.publicada || d.publicada > hoy) throw Error('Indique una fecha que ya llegó.'); if (d.publicada < c.aprobada!) throw Error('No puede publicarse antes de la aprobación.'); return { ...c, publicada: d.publicada }; }
  if (paso === 'medicion') { if (!Number.isSafeInteger(d.consultas) || d.consultas! < 0 || !Number.isFinite(d.gasto) || d.gasto! < 0) throw Error('Revise las consultas y la inversión.'); return { ...c, consultas: d.consultas!, gasto: d.gasto! }; }
  if (!d.aprendizaje?.trim()) throw Error('Anote qué se hará en la próxima campaña.');
  return { ...c, aprendizaje: d.aprendizaje.trim(), cerrada: hoy };
}
