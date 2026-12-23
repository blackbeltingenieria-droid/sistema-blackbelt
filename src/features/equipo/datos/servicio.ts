// features/equipo/datos/servicio.ts
// «Servidor» de la demo: guarda el estado completo, autoriza cada operación y entrega a cada persona solo su vista.
// Las pantallas nunca reciben el estado completo. En producción este papel lo cumplen las funciones y políticas de
// supabase/borradores/equipo_investigacion.sql (segunda entrega, sin aplicar).

import { useSyncExternalStore } from 'react';
import { DEMO_MODE, PRESENTACION } from '../../../lib/demo-mode';
import { isSupabaseConfigured } from '../../../lib/supabase';
import { ahora, adelantar, diasAdelantados } from '../../../lib/reloj';
import { addDays, todayIso } from '../../../lib/autofill';
import { userStore } from '../../auth/services/seed-data';
import type { DbUser } from '../../../types/database';
import { ejecutar, type Operacion } from '../dominio/operaciones';
import { avisosDelDia, simularEnvio, type DatosGerencia } from '../dominio/avisos';
import { accesoVigente, perfilDe, puede, vistaPara } from '../dominio/permisos';
import { entregablesAprobados, semanaDe } from '../dominio/indicadores';
import { costoHoras } from '../dominio/costos';
import { ESTADO_VACIO, type Estado, type Persona } from '../dominio/tipos';
import { borrarDemo, guardarDemo, leerDemo } from './almacen';
import { claveTemporal, huellaDe, motivoClaveDebil } from './claves';
import { sembrar as sembrarDemo } from './semilla';
import { diaDeLosEjemplos, escenarioActual, type Escenario } from './escenario';

const CLAVE = 'equipo';
const oyentes = new Set<() => void>();
let estado: Estado = ESTADO_VACIO;
let version = 0;
let conexion = true;

const instante = () => { const d = ahora(); return `${todayIso(d)}T${d.toTimeString().slice(0, 8)}`; };

/** El inicio de sesión y el resto del sistema leen `userStore`: se mantiene igual a la lista de colaboradores. */
function sincronizarCuentas() {
  const hoy = todayIso();
  const cuentas = new Map(userStore.users.map((u) => [u.id, u]));
  for (const p of estado.personas) {
    const previa = cuentas.get(p.id);
    const fila: DbUser = { id: p.id, email: p.correo, full_name: p.nombre, role_id: perfilDe(p.perfil).alcance === 'organizacion' ? 1 : 2, specialist_id: previa?.specialist_id ?? null, active: accesoVigente(p, hoy) };
    cuentas.set(p.id, fila);
  }
  userStore.users = [...cuentas.values()];
}
function publicar() { version += 1; sincronizarCuentas(); oyentes.forEach((f) => f()); }
// Las personas ficticias no viajan en la compilación de producción.
const sembrar: typeof sembrarDemo = DEMO_MODE ? sembrarDemo : () => { throw new Error('Solo disponible en la demo.'); };
function guardar(nuevo: Estado) { guardarDemo(CLAVE, nuevo); estado = nuevo; publicar(); }
/** Otra pestaña pudo guardar antes: se parte siempre de lo último almacenado. */
const actual = () => leerDemo<Estado>(CLAVE) ?? estado;

if (PRESENTACION) {
  estado = leerDemo<Estado>(CLAVE) ?? sembrar(escenarioActual() === 'marcha' ? diaDeLosEjemplos(todayIso()) : todayIso(), escenarioActual());
  try { guardarDemo(CLAVE, estado); } catch { /* sigue en memoria */ }
  sincronizarCuentas();
  if (typeof window !== 'undefined') window.addEventListener('storage', (ev) => {
    if (ev.key === 'bb.demo.' + CLAVE && ev.newValue) { estado = JSON.parse(ev.newValue) as Estado; publicar(); }
  });
}

const suscribir = (f: () => void) => { oyentes.add(f); return () => { oyentes.delete(f); }; };

let memo: { version: number; id: number; hoy: string; vista: Estado } | null = null;
function leerVista(id: number): Estado {
  const hoy = todayIso();
  if (memo && memo.version === version && memo.id === id && memo.hoy === hoy) return memo.vista;
  const vista = accesoVigente(estado.personas.find((p) => p.id === id), hoy) ? vistaPara(estado, id, hoy) : ESTADO_VACIO;
  memo = { version, id, hoy, vista };
  return vista;
}

/** Lo que `id` está autorizado a ver. Se actualiza solo al guardar, también desde otra pestaña. */
export function useEquipo(id: number | undefined): Estado {
  return useSyncExternalStore(suscribir, () => (id === undefined ? ESTADO_VACIO : leerVista(id)));
}
/** Ficha de la propia sesión, o null si el acceso ya no está vigente. */
export function useFicha(id: number | undefined): Persona | null {
  return useSyncExternalStore(suscribir, () => leerVista(id ?? 0).personas.find((p) => p.id === id) ?? null);
}
export const useHoy = () => useSyncExternalStore(suscribir, () => todayIso());

const PAUSA = 120;
const pausar = () => new Promise((r) => { setTimeout(r, PAUSA); });

export async function operar(actorId: number, op: Operacion): Promise<void> {
  if (!PRESENTACION) throw new Error('Este módulo todavía no está habilitado en producción.');
  await pausar();
  if (!conexion) throw new Error('Sin conexión. Sus datos siguen en el formulario; vuelva a guardar cuando se restablezca.');
  guardar(ejecutar(actual(), actorId, op, todayIso(), instante()));
}

/** Gastos vinculados a proyectos: el libro de Finanzas pide permiso aquí antes de escribir. */
export function autorizarGasto(actorId: number, proyectoId: number | null): Persona {
  const hoy = todayIso(); const e = actual(); const yo = e.personas.find((p) => p.id === actorId);
  if (!accesoVigente(yo, hoy) || !puede(yo, 'registrar_gasto')) throw new Error('No tiene permiso para registrar gastos.');
  if (proyectoId !== null && !vistaPara(e, actorId, hoy).proyectos.some((p) => p.id === proyectoId)) throw new Error('No participa en ese proyecto.');
  return yo;
}
export function autorizarValidacion(actorId: number): Persona {
  const yo = actual().personas.find((p) => p.id === actorId);
  if (!accesoVigente(yo, todayIso()) || !puede(yo, 'validar_gasto')) throw new Error('Solo Gerencia puede validar u observar gastos.');
  return yo;
}
export function validaGastos(id: number): boolean { return actual().personas.some((p) => p.id === id && accesoVigente(p, todayIso()) && puede(p, 'validar_gasto')); }
export const useValidaGastos = (id: number | undefined) => useSyncExternalStore(suscribir, () => (PRESENTACION ? validaGastos(id ?? 0) : isSupabaseConfigured() && (id === 1 || id === 2)));
export function alcanceGastos(actorId: number): { todos: boolean; registra: boolean; nombre: string } {
  const yo = actual().personas.find((p) => p.id === actorId);
  if (!accesoVigente(yo, todayIso())) return { todos: false, registra: false, nombre: '' };
  return { todos: puede(yo, 'ver_costos'), registra: puede(yo, 'registrar_gasto'), nombre: yo.nombre };
}
export function anotarGasto(actorId: number, id: number, accion: string, detalle: string) {
  const e = actual();
  guardar({ ...e, bitacora: [...e.bitacora, { id: e.bitacora.reduce((m, b) => Math.max(m, b.id), 0) + 1, fecha: instante(), actorId, accion, entidad: 'gasto', entidadId: id, detalle }] });
}

/** Id de una cuenta recién creada, solo para quien puede verla. */
export const idPorCorreo = (actorId: number, correo: string) => leerVista(actorId).personas.find((p) => p.correo === correo.trim().toLowerCase())?.id ?? null;

// ───────────────────────────── Acceso
export const VIGENCIA_HORAS = 48;
/** Genera una clave temporal de un solo uso. Se muestra una vez; solo se guarda su huella. */
export async function crearAcceso(actorId: number, personaId: number): Promise<string> {
  const clave = claveTemporal();
  const { huella, sal } = await huellaDe(clave);
  await operar(actorId, { tipo: 'persona.acceso', id: personaId, huella, sal, vence: new Date(ahora().getTime() + VIGENCIA_HORAS * 3_600_000).toISOString() });
  return clave;
}
const fallos = new Map<string, { n: number; hasta: number }>();
const NO_COINCIDE = 'El correo o la clave no coinciden, o la cuenta no está vigente.';
export async function entrarConClave(correo: string, clave: string): Promise<{ id: number; cambiar: boolean }> {
  const c = correo.trim().toLowerCase(); const f = fallos.get(c);
  if (f && f.n >= 5 && f.hasta > Date.now()) throw new Error('Demasiados intentos. Espere un minuto.');
  const p = actual().personas.find((x) => x.correo.toLowerCase() === c);
  const { huella } = await huellaDe(clave.trim(), p?.acceso.sal ?? '00');
  if (!accesoVigente(p, todayIso()) || !p.acceso.huella || huella !== p.acceso.huella) {
    fallos.set(c, { n: (f && f.hasta > Date.now() ? f.n : 0) + 1, hasta: Date.now() + 60_000 });
    throw new Error(NO_COINCIDE);
  }
  if (p.acceso.estado === 'clave_temporal' && (p.acceso.vence ?? '') < ahora().toISOString()) throw new Error('La clave temporal venció. Pida una nueva a su administrador.');
  fallos.delete(c);
  return { id: p.id, cambiar: p.acceso.estado === 'clave_temporal' };
}
export async function definirClave(correo: string, temporal: string, nueva: string): Promise<number> {
  const { id } = await entrarConClave(correo, temporal);
  const p = actual().personas.find((x) => x.id === id)!;
  const motivo = nueva === temporal ? 'Elija una clave distinta de la temporal.' : motivoClaveDebil(nueva, p);
  if (motivo) throw new Error(motivo);
  await operar(id, { tipo: 'persona.clave', ...(await huellaDe(nueva)) });
  return id;
}
export const sesionDe = (id: number) => estado.personas.find((p) => p.id === id)?.acceso.sesion ?? 0;
export const vigente = (id: number) => { const p = estado.personas.find((x) => x.id === id); return !p || accesoVigente(p, todayIso()); };

// ───────────────────────────── Herramientas de la demo
export const demo = {
  conexion: () => conexion,
  cambiarConexion(activa: boolean) { conexion = activa; publicar(); },
  reiniciar(escenario: Escenario = escenarioActual()) {
    borrarDemo(); adelantar(0);
    guardarDemo(CLAVE, sembrar(todayIso(), escenario)); guardarDemo('escenario', escenario);
  },
  escenario: escenarioActual,
  adelantado: diasAdelantados,
  /** Avanza días hábiles usando las MISMAS operaciones que las pantallas. */
  avanzar(dias: number) {
    let e = actual(); const base = diasAdelantados(); let hoy = todayIso();
    for (let n = 1; n <= dias; n += 1) { hoy = addDays(hoy, 1); e = jornada(e, hoy); }
    adelantar(base + dias); guardar(e);
  },
  enviarAvisos(actorId: number, gerencia: DatosGerencia | undefined, falla: boolean) {
    const e = actual(); const yo = e.personas.find((p) => p.id === actorId);
    if (!yo || perfilDe(yo.perfil).alcance !== 'organizacion') throw new Error('No tiene permiso para esta acción.');
    const lista = avisosDelDia(e, todayIso(), gerencia);
    guardar({ ...e, envios: simularEnvio(e.envios, lista, instante(), falla ? (a) => a === lista[0] : undefined) });
  },
};

export function jornada(previo: Estado, hoy: string): Estado {
  let e = previo; const dia = new Date(hoy).getUTCDay();
  if (dia % 6 === 0) return e;
  const aplicar = (actor: number, op: Operacion) => { try { e = ejecutar(e, actor, op, hoy); } catch { /* una regla lo impidió: ese día no se registra */ } };
  for (const p of e.personas.filter((x) => e.actividades.some((a) => a.asignadoId === x.id) && accesoVigente(x, hoy) && puede(x, 'registrar'))) {
    const activos = new Set(e.proyectos.filter((x) => x.estado === 'activo').map((x) => x.id));
    const a = e.actividades.filter((x) => x.asignadoId === p.id && activos.has(x.proyectoId) && ['pendiente', 'en_proceso', 'observado'].includes(x.estado)).sort((x, y) => x.entrega.localeCompare(y.entrega))[0];
    if (!a) continue;
    aplicar(p.id, { tipo: 'registro.guardar', actividadId: a.id, fecha: hoy, horas: 4, nota: 'Jornada simulada', dificultad: '' });
    const hechas = e.registros.filter((r) => r.actividadId === a.id).reduce((s, r) => s + r.horas, 0);
    if (a.estado === 'observado' || hechas >= a.horasEstimadas) aplicar(p.id, { tipo: 'entrega.enviar', actividadId: a.id, enlace: `https://example.com/entregas/simulada-${a.id}`, archivo: '', nota: '' });
  }
  for (const x of e.entregas.filter((y) => y.estado === 'por_revisar' && y.fecha <= addDays(hoy, -2))) {
    const p = e.proyectos.find((y) => y.id === e.actividades.find((a) => a.id === x.actividadId)?.proyectoId);
    const observar = x.ronda === 1 && x.id % 4 === 0;
    if (p) aplicar(p.responsableId, { tipo: 'entrega.revisar', id: x.id, aprobar: !observar, observacion: observar ? 'Complete las referencias que faltan.' : '' });
  }
  return e;
}

// ───────────────────────────── Sesión de la demo
const SESION = 'sesion';
export const tieneFicha = (id: number) => estado.personas.some((p) => p.id === id);
export function abrirSesion(id: number) { if (PRESENTACION && tieneFicha(id)) guardarDemo(SESION, { id, sesion: sesionDe(id) }); }
/** Deja de valer si la cuenta se desactiva, vence su período o se restablece su acceso. */
export function useSesionValida(id: number | undefined): boolean {
  return useSyncExternalStore(suscribir, () => {
    if (!PRESENTACION || id === undefined || !tieneFicha(id)) return true;
    const s = leerDemo<{ id: number; sesion: number }>(SESION);
    return vigente(id) && (!s || s.id !== id || s.sesion === sesionDe(id));
  });
}

/** Resumen de M.02 en una semana: resultados aprobados y horas del equipo, sin volver a pedirlos. */
export function semanaInvestigacion(inicio: string) {
  const r = semanaDe(inicio); const e = estado;
  const propios = new Set(e.proyectos.filter((p) => p.proceso === 'M.02').map((p) => p.id)); const suyas = new Set(e.actividades.filter((a) => propios.has(a.proyectoId)).map((a) => a.id));
  const registros = e.registros.filter((x) => x.fecha >= r.inicio && x.fecha <= r.fin && suyas.has(x.actividadId));
  const aprobados = entregablesAprobados(e, r).filter((a) => suyas.has(a.id));
  if (!registros.length && !aprobados.length) return null;
  const ids = new Set(registros.map((x) => x.actividadId));
  return {
    aprobados: aprobados.length, horas: registros.reduce((s, x) => s + x.horas, 0), costo: costoHoras(e, registros).total,
    tipos: [...new Set(e.actividades.filter((a) => ids.has(a.id)).map((a) => a.tipo))],
    ultima: registros.map((x) => x.fecha).sort().at(-1) ?? r.fin,
  };
}

/** Horas de una persona en proyectos durante un día: ya se anotan en Investigación y no se piden otra vez. */
export function investigacionDelDia(personaId: number, dia: string) {
  return estado.registros.filter((r) => r.personaId === personaId && r.fecha === dia).map((r) => {
    const a = estado.actividades.find((x) => x.id === r.actividadId); return { titulo: a?.titulo ?? 'Actividad', proyecto: estado.proyectos.find((p) => p.id === a?.proyectoId)?.nombre ?? '', horas: r.horas, nota: r.nota };
  });
}
