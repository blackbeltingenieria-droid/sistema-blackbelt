// features/equipo/dominio/permisos.ts
// Quién puede hacer qué. Un perfil predeterminado + excepciones por persona.
// Estas reglas se comprueban en cada operación y en cada lectura, no solo al mostrar botones.

import type { Accion, Actividad, Estado, PerfilId, Persona, Proyecto } from './tipos';

export type Alcance = 'organizacion' | 'area' | 'proceso' | 'asignado';

export interface Perfil {
  id: PerfilId; nombre: string; descripcion: string; alcance: Alcance;
  /** Fuera de Gerencia, nadie administra a alguien de su mismo nivel o superior. */
  nivel: number;
  acciones: Accion[];
}

const BASE: Accion[] = ['ver', 'registrar', 'editar_propios'];
const SUPERVISA: Accion[] = [...BASE, 'editar_equipo', 'asignar', 'revisar', 'exportar', 'programar_reunion', 'registrar_gasto'];

/** Henry y Johann: las mismas acciones, sin excepciones. El nivel solo ordena el organigrama. */
export const GERENCIA: PerfilId[] = ['gerente_general', 'admin_calidad'];
const GESTIONA: Accion[] = [...SUPERVISA, 'administrar', 'archivar', 'ver_costos', 'validar_gasto'];

export const PERFILES: Perfil[] = [
  { id: 'gerente_general', nombre: 'Gerente general', nivel: 100, alcance: 'organizacion',
    descripcion: 'Toda la organización: decide, administra y valida gastos.', acciones: GESTIONA },
  { id: 'admin_calidad', nombre: 'Administrador y calidad', nivel: 90, alcance: 'organizacion',
    descripcion: 'Los mismos permisos que Gerencia General.', acciones: GESTIONA },
  { id: 'responsable_area', nombre: 'Responsable de área', nivel: 60, alcance: 'area',
    descripcion: 'Reparte y revisa el trabajo de su área, sin ver costos.', acciones: SUPERVISA },
  { id: 'responsable_proceso', nombre: 'Responsable de proceso', nivel: 50, alcance: 'proceso',
    descripcion: 'Reparte y revisa los proyectos que tiene a su cargo.', acciones: SUPERVISA },
  { id: 'colaborador', nombre: 'Colaborador', nivel: 20, alcance: 'asignado',
    descripcion: 'Registra su propio trabajo y sus gastos.', acciones: [...BASE, 'registrar_gasto'] },
  { id: 'investigacion', nombre: 'Colaborador de investigación', nivel: 20, alcance: 'asignado',
    descripcion: 'Solo ve y registra las actividades de sus proyectos.', acciones: BASE },
  { id: 'temporal', nombre: 'Colaborador temporal', nivel: 10, alcance: 'asignado',
    descripcion: 'Igual que un colaborador de investigación, con fecha de término obligatoria.', acciones: BASE },
  { id: 'lectura', nombre: 'Solo lectura', nivel: 5, alcance: 'asignado',
    descripcion: 'Consulta los proyectos asignados, sin registrar ni modificar.', acciones: ['ver'] },
];

export const NOMBRE_ACCION: Record<Accion, string> = {
  ver: 'Ver', registrar: 'Registrar su trabajo', editar_propios: 'Corregir sus registros', editar_equipo: 'Corregir registros del equipo',
  asignar: 'Asignar actividades', revisar: 'Aprobar u observar entregables', exportar: 'Descargar información',
  administrar: 'Administrar colaboradores', archivar: 'Archivar proyectos', ver_costos: 'Ver costos',
  registrar_gasto: 'Registrar gastos', programar_reunion: 'Programar reuniones', validar_gasto: 'Validar gastos',
};

/** Exclusivas de Gerencia: no se conceden como excepción a nadie. */
export const EXCLUSIVAS: Accion[] = ['validar_gasto'];

export const esGerencia = (p: Pick<Persona, 'perfil'>): boolean => GERENCIA.includes(p.perfil);
export const perfilDe = (id: PerfilId): Perfil => PERFILES.find((p) => p.id === id)!;

export function accesoVigente(p: Persona | undefined, hoy: string): p is Persona {
  return !!p && p.activo && p.ingreso <= hoy && (!p.fin || hoy <= p.fin);
}

export function accionesDe(p: Persona): Accion[] {
  const base = perfilDe(p.perfil).acciones;
  const extra = p.excepciones.conceder.filter((a) => !EXCLUSIVAS.includes(a));
  return [...new Set([...base, ...extra])].filter((a) => !p.excepciones.quitar.includes(a));
}
/** Gerencia dirige a cualquiera; los demás, solo a perfiles de menor nivel. */
export const dirige = (actor: Pick<Persona, 'perfil'>, otro: Pick<Persona, 'perfil'>): boolean => esGerencia(actor) || perfilDe(otro.perfil).nivel < perfilDe(actor.perfil).nivel;
export const puede = (p: Persona, accion: Accion): boolean => accionesDe(p).includes(accion);

/** Devuelve el motivo por el que `actor` no puede administrar a `objetivo` con esos permisos, o null. */
export function motivoNoAdministra(actor: Persona, objetivo: Pick<Persona, 'id' | 'perfil' | 'excepciones'>): string | null {
  if (!puede(actor, 'administrar')) return 'Su cuenta no administra colaboradores.';
  if (actor.id === objetivo.id) return 'Nadie puede cambiar sus propios permisos.';
  if (!dirige(actor, objetivo)) return 'No puede administrar un perfil igual o superior al suyo.';
  if (esGerencia(objetivo) && (objetivo.excepciones.conceder.length || objetivo.excepciones.quitar.length)) return 'Los permisos de Gerencia no llevan excepciones.';
  const propias = accionesDe(actor);
  if (objetivo.excepciones.conceder.some((a) => EXCLUSIVAS.includes(a))) return 'Validar gastos es exclusivo de Gerencia.';
  if (objetivo.excepciones.conceder.some((a) => !propias.includes(a))) return 'No puede conceder un permiso que usted no tiene.';
  return null;
}

export function alcanzaProyecto(actor: Persona, p: Proyecto): boolean {
  const { alcance } = perfilDe(actor.perfil);
  if (alcance === 'organizacion') return true;
  if (p.responsableId === actor.id || p.miembros.includes(actor.id)) return true;
  return alcance === 'area' && p.area === actor.area;
}

/** Supervisa = puede ver el trabajo de los demás dentro del proyecto. */
export function supervisaProyecto(actor: Persona, p: Proyecto): boolean {
  const { alcance } = perfilDe(actor.perfil);
  return alcance === 'organizacion' || (alcance === 'area' && p.area === actor.area) || (alcance === 'proceso' && p.responsableId === actor.id);
}

export function alcanzaActividad(actor: Persona, a: Actividad, p: Proyecto): boolean {
  if (supervisaProyecto(actor, p)) return true;
  if (!alcanzaProyecto(actor, p)) return false;
  return a.asignadoId === actor.id || actor.perfil === 'lectura';
}

export function supervisaPersona(actor: Persona, p: Persona): boolean {
  const { alcance } = perfilDe(actor.perfil);
  return alcance === 'organizacion' || p.supervisorId === actor.id || (alcance === 'area' && p.area === actor.area && perfilDe(p.perfil).nivel < perfilDe(actor.perfil).nivel);
}

/** Pantallas disponibles: la misma función alimenta el menú, las rutas y la vista previa de permisos. */
export function pantallasDe(p: Persona): { ruta: string; nombre: string }[] {
  const { alcance } = perfilDe(p.perfil);
  const org = alcance === 'organizacion';
  const usaProcesos = org || p.procesos.some((c) => c !== 'M.02');
  const lista = [{ ruta: '/inicio', nombre: 'Inicio' }];
  // Quien apoya registra por actividad; el avance semanal del proceso lo registra su responsable.
  const investiga = org || p.area === 'U03-MET' || p.procesos.includes('M.02');
  lista.push({ ruta: '/investigacion', nombre: investiga ? 'Investigación' : alcance === 'asignado' ? 'Mis actividades' : 'Actividades del equipo' });
  if (usaProcesos && alcance !== 'asignado') lista.push({ ruta: '/procesos', nombre: 'Procesos y calidad' });
  lista.push({ ruta: '/reuniones', nombre: 'Reuniones' });
  if (puede(p, 'administrar')) lista.push({ ruta: '/colaboradores', nombre: 'Colaboradores' });
  if (org) lista.push({ ruta: '/avisos', nombre: 'Avisos y reportes' });
  return lista;
}

/** Copia del estado con SOLO lo que la persona está autorizada a consultar. */
export function vistaPara(e: Estado, actorId: number, hoy: string): Estado {
  const yo = e.personas.find((p) => p.id === actorId);
  if (!accesoVigente(yo, hoy)) throw new Error('Su acceso no está vigente.');
  const org = perfilDe(yo.perfil).alcance === 'organizacion';
  const costos = puede(yo, 'ver_costos');
  const proyectos = e.proyectos.filter((p) => alcanzaProyecto(yo, p));
  const porId = new Map(proyectos.map((p) => [p.id, p]));
  const actividades = e.actividades.filter((a) => porId.has(a.proyectoId) && alcanzaActividad(yo, a, porId.get(a.proyectoId)!));
  const ids = new Set(actividades.map((a) => a.id));
  const supervisa = (actividadId: number) => {
    const a = actividades.find((x) => x.id === actividadId);
    return !!a && supervisaProyecto(yo, porId.get(a.proyectoId)!);
  };
  const reuniones = e.reuniones.filter((r) => org || r.organizadorId === yo.id || r.invitados.includes(yo.id));
  const idsReunion = new Set(reuniones.map((r) => r.id));
  const acuerdos = e.acuerdos.filter((a) => a.responsableId === yo.id || (idsReunion.has(a.reunionId) && (org || perfilDe(yo.perfil).nivel >= 50)));
  const entregas = e.entregas.filter((x) => ids.has(x.actividadId));

  // De las demás personas solo se entrega lo necesario para trabajar: nombre y cargo.
  const conocidas = new Set<number>([yo.id, ...(yo.supervisorId ? [yo.supervisorId] : []),
    ...proyectos.map((p) => p.responsableId), ...actividades.map((a) => a.asignadoId),
    ...reuniones.flatMap((r) => [r.organizadorId, ...r.invitados]), ...entregas.map((x) => x.revisorId ?? yo.id)]);
  const personas = e.personas.filter((p) => org || conocidas.has(p.id) || supervisaPersona(yo, p)).map((p): Persona => {
    const completa = p.id === yo.id || (org && puede(yo, 'administrar'));
    const limpia: Persona = { ...p, acceso: { estado: p.acceso.estado, sesion: p.acceso.sesion, vence: completa ? p.acceso.vence : undefined } };
    if (completa) return limpia;
    const mando = supervisaPersona(yo, p);
    return { ...limpia, correo: '', telefono: '', funcion: '', ingreso: '', fin: null,
      excepciones: { conceder: [], quitar: [] }, procesos: mando ? p.procesos : [], actividades: mando ? p.actividades : [], supervisorId: mando ? p.supervisorId : null };
  });
  const veMetas = (id: number) => id === yo.id || personas.some((p) => p.id === id && supervisaPersona(yo, p));

  return {
    personas,
    costos: costos ? e.costos : [],
    metas: e.metas.filter((m) => veMetas(m.personaId)),
    proyectos: proyectos.map((p) => ({ ...p, ingreso: costos ? p.ingreso : null, cliente: supervisaProyecto(yo, p) ? p.cliente : '',
      miembros: supervisaProyecto(yo, p) ? p.miembros : p.miembros.filter((m) => m === yo.id) })),
    actividades,
    registros: e.registros.filter((r) => ids.has(r.actividadId) && (r.personaId === yo.id || supervisa(r.actividadId))),
    entregas,
    reuniones, acuerdos,
    bitacora: org ? e.bitacora : e.bitacora.filter((b) => b.actorId === yo.id
      || ((b.entidad === 'actividad' || b.entidad === 'entrega') && (b.entidad === 'actividad' ? ids.has(b.entidadId) : entregas.some((x) => x.id === b.entidadId)))),
    envios: org ? e.envios : [],
    aplicadas: [],
  };
}
