// features/equipo/dominio/operaciones.ts
// Todas las escrituras. Cada operación comprueba sesión, permiso, alcance, versión y datos antes de cambiar nada.
// Son funciones puras: si una regla falla se lanza el error y el estado anterior queda intacto.

import {
  accesoVigente, alcanzaActividad, dirige, motivoNoAdministra, perfilDe, puede, supervisaPersona, supervisaProyecto,
} from './permisos';
import type {
  Acceso, Accion, Actividad, Acuerdo, Entrega, Estado, Evento, IndicadorMeta, Persona, Proyecto, RegistroHoras, Reunion,
} from './tipos';

export type DatosPersona = Omit<Persona, 'id' | 'acceso' | 'version' | 'activo' | 'guiaVista'>;
type DatosProyecto = Omit<Proyecto, 'id' | 'codigo' | 'version' | 'estado'>;
type DatosActividad = Omit<Actividad, 'id' | 'version' | 'estado'>;

export type Operacion = { clave?: string } & (
  | { tipo: 'persona.guardar'; id?: number; version?: number; datos: DatosPersona }
  | { tipo: 'persona.acceso'; id: number; huella: string; sal: string; vence: string }
  | { tipo: 'persona.clave'; huella: string; sal: string }
  | { tipo: 'persona.desactivar'; id: number; reasignarA: number | null }
  | { tipo: 'persona.reactivar'; id: number }
  | { tipo: 'persona.guia'; vista: boolean }
  | { tipo: 'costo.fijar'; personaId: number; valor: number; desde: string }
  | { tipo: 'meta.fijar'; personaId: number; indicador: IndicadorMeta; periodo: 'semana' | 'mes'; valor: number; desde: string }
  | { tipo: 'proyecto.guardar'; id?: number; version?: number; datos: DatosProyecto }
  | { tipo: 'proyecto.estado'; id: number; estado: Proyecto['estado'] }
  | { tipo: 'actividad.guardar'; id?: number; version?: number; datos: DatosActividad }
  | { tipo: 'registro.guardar'; id?: number; version?: number; actividadId: number; fecha: string; horas: number; nota: string; dificultad: string }
  | { tipo: 'entrega.enviar'; actividadId: number; enlace: string; archivo: string; nota: string }
  | { tipo: 'entrega.revisar'; id: number; aprobar: boolean; observacion: string }
  | { tipo: 'reunion.guardar'; id?: number; version?: number; datos: Omit<Reunion, 'id' | 'version' | 'estado' | 'organizadorId'> }
  | { tipo: 'reunion.estado'; id: number; estado: Reunion['estado'] }
  | { tipo: 'acuerdo.crear'; datos: Omit<Acuerdo, 'id' | 'cumplido'> }
  | { tipo: 'acuerdo.cumplir'; id: number; cumplido: boolean }
);

const siguiente = (lista: { id: number }[]) => lista.reduce((m, x) => Math.max(m, x.id), 0) + 1;
const esFecha = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s)) && new Date(s).toISOString().slice(0, 10) === s;
const CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const exigir = (condicion: unknown, mensaje: string) => { if (!condicion) throw new Error(mensaje); };
const CAMBIO = 'Otra persona modificó estos datos. Actualice la página y vuelva a intentarlo.';
const NO_AUTORIZADO = 'No tiene permiso para realizar esta acción.';

export const esEnlaceSeguro = (s: string) => { try { return ['https:', 'http:'].includes(new URL(s).protocol); } catch { return false; } };

export function ejecutar(previo: Estado, actorId: number, op: Operacion, hoy: string, ahora = `${hoy}T12:00:00`): Estado {
  const yo = previo.personas.find((p) => p.id === actorId);
  if (!accesoVigente(yo, hoy)) throw new Error('Su acceso no está vigente. Consulte con su supervisor.');
  if (op.clave && previo.aplicadas.includes(op.clave)) return previo;

  const e: Estado = { ...previo, aplicadas: op.clave ? [...previo.aplicadas.slice(-199), op.clave] : previo.aplicadas };
  const permiso = (a: Accion) => exigir(puede(yo, a), NO_AUTORIZADO);
  const persona = (id: number) => { const p = e.personas.find((x) => x.id === id); exigir(p, 'La persona no existe.'); return p!; };
  const proyecto = (id: number) => { const p = e.proyectos.find((x) => x.id === id); exigir(p, 'El proyecto no existe.'); return p!; };
  const actividad = (id: number) => { const a = e.actividades.find((x) => x.id === id); exigir(a, 'La actividad no existe.'); return a!; };
  const anotar = (accion: string, entidad: Evento['entidad'], entidadId: number, detalle = '') => {
    e.bitacora = [...e.bitacora, { id: siguiente(e.bitacora), fecha: ahora, actorId: yo.id, accion, entidad, entidadId, detalle }];
  };
  const cambiarPersona = (p: Persona) => { e.personas = e.personas.map((x) => (x.id === p.id ? { ...p, version: p.version + 1 } : x)); };
  const cambiarActividad = (a: Actividad) => { e.actividades = e.actividades.map((x) => (x.id === a.id ? { ...a, version: a.version + 1 } : x)); };
  const versionOk = (actual: { version: number }, recibida?: number) => exigir(recibida === undefined || recibida === actual.version, CAMBIO);
  const administra = (p: Pick<Persona, 'id' | 'perfil' | 'excepciones'>) => { const motivo = motivoNoAdministra(yo, p); exigir(!motivo, motivo ?? ''); };

  switch (op.tipo) {
    case 'persona.guardar': {
      const d = { ...op.datos, nombre: op.datos.nombre.trim(), correo: op.datos.correo.trim().toLowerCase(), cargo: op.datos.cargo.trim() };
      const actual = op.id ? persona(op.id) : null;
      if (actual) { administra(actual); versionOk(actual, op.version); }
      administra({ id: actual?.id ?? 0, perfil: d.perfil, excepciones: d.excepciones });
      exigir((actual?.perfil === 'gerente_general') === (d.perfil === 'gerente_general'), 'La Gerencia General tiene una sola cuenta y conserva su perfil.');
      exigir(d.nombre.length >= 3, 'Escriba el nombre completo.');
      exigir(CORREO.test(d.correo), 'Escriba un correo válido.');
      exigir(!e.personas.some((p) => p.id !== actual?.id && p.correo.toLowerCase() === d.correo), 'Ya existe una cuenta con ese correo.');
      exigir(d.cargo, 'Indique el cargo.');
      exigir(d.area, 'Seleccione el área.');
      exigir(esFecha(d.ingreso), 'Indique la fecha de incorporación.');
      exigir(!d.fin || (esFecha(d.fin) && d.fin >= d.ingreso), 'La fecha de término debe ser posterior a la de incorporación.');
      exigir(d.perfil !== 'temporal' || d.fin, 'Un colaborador temporal necesita fecha de término.');
      if (d.supervisorId !== null) {
        const jefe = persona(d.supervisorId);
        exigir(jefe.id !== actual?.id && accesoVigente(jefe, hoy) && perfilDe(jefe.perfil).nivel > perfilDe(d.perfil).nivel,
          'El supervisor debe tener acceso vigente y un perfil superior.');
      } else exigir(d.perfil === 'gerente_general', 'Seleccione un supervisor.');
      if (actual) {
        const cambios = (['cargo', 'perfil', 'area', 'supervisorId', 'fin'] as const).filter((k) => actual[k] !== d[k]).map((k) => `${ETIQUETA[k]}: ${mostrar(e, k, actual[k])} → ${mostrar(e, k, d[k])}`);
        if (actual.procesos.join() !== d.procesos.join()) cambios.push(`procesos: ${actual.procesos.join(', ') || 'ninguno'} → ${d.procesos.join(', ') || 'ninguno'}`);
        if (JSON.stringify(actual.excepciones) !== JSON.stringify(d.excepciones)) cambios.push('permisos personalizados');
        cambiarPersona({ ...actual, ...d });
        anotar('Actualizó los datos', 'persona', actual.id, cambios.join('; ') || 'datos personales');
      } else {
        const id = siguiente(e.personas);
        e.personas = [...e.personas, { ...d, id, activo: true, guiaVista: false, version: 1, acceso: { estado: 'sin_acceso', sesion: 1 } }];
        anotar('Creó al colaborador', 'persona', id, `${perfilDe(d.perfil).nombre}, a cargo de ${persona(d.supervisorId!).nombre}`);
      }
      return e;
    }
    case 'persona.acceso': {
      const p = persona(op.id); administra(p);
      exigir(p.activo, 'Reactive la cuenta antes de generar una clave.');
      const acceso: Acceso = { estado: 'clave_temporal', huella: op.huella, sal: op.sal, vence: op.vence, sesion: p.acceso.sesion + 1 };
      cambiarPersona({ ...p, acceso });
      anotar(p.acceso.estado === 'sin_acceso' ? 'Creó el acceso' : 'Restableció el acceso', 'persona', p.id, 'Clave temporal de un solo uso');
      return e;
    }
    case 'persona.clave':
      cambiarPersona({ ...yo, acceso: { estado: 'activo', huella: op.huella, sal: op.sal, sesion: yo.acceso.sesion } });
      anotar('Definió su clave personal', 'persona', yo.id);
      return e;
    case 'persona.desactivar': {
      const p = persona(op.id); administra(p);
      exigir(p.perfil !== 'gerente_general', 'La cuenta de Gerencia General no se desactiva.');
      const abiertas = e.actividades.filter((a) => a.asignadoId === p.id && a.estado !== 'aprobado' && proyecto(a.proyectoId).estado === 'activo');
      const aCargo = e.proyectos.filter((x) => x.responsableId === p.id && x.estado === 'activo');
      const acuerdos = e.acuerdos.filter((a) => a.responsableId === p.id && !a.cumplido);
      if (abiertas.length || aCargo.length || acuerdos.length) {
        exigir(op.reasignarA, 'Elija quién continuará con su trabajo pendiente.');
        const destino = persona(op.reasignarA!);
        exigir(destino.id !== p.id && accesoVigente(destino, hoy) && puede(destino, 'registrar'), 'Quien recibe el trabajo debe tener acceso vigente y poder registrar.');
        exigir(!aCargo.length || puede(destino, 'revisar'), 'Quien recibe debe poder dirigir proyectos.');
        for (const a of abiertas) {
          cambiarActividad({ ...a, asignadoId: destino.id });
          anotar('Transfirió la actividad', 'actividad', a.id, `${p.nombre} → ${destino.nombre}`);
        }
        const idsAbiertas = new Set(abiertas.map((a) => a.proyectoId));
        e.proyectos = e.proyectos.map((x) => {
          const recibe = idsAbiertas.has(x.id) && !x.miembros.includes(destino.id);
          return recibe || x.responsableId === p.id && x.estado === 'activo'
            ? { ...x, version: x.version + 1, miembros: recibe ? [...x.miembros, destino.id] : x.miembros, responsableId: x.responsableId === p.id && x.estado === 'activo' ? destino.id : x.responsableId } : x;
        });
        e.acuerdos = e.acuerdos.map((a) => (acuerdos.includes(a) ? { ...a, responsableId: destino.id } : a));
      }
      cambiarPersona({ ...p, activo: false, acceso: { estado: 'revocado', sesion: p.acceso.sesion + 1 } });
      anotar('Desactivó la cuenta', 'persona', p.id, abiertas.length ? `${abiertas.length} actividades transferidas a ${persona(op.reasignarA!).nombre}` : 'Sin actividades pendientes');
      return e;
    }
    case 'persona.reactivar': {
      const p = persona(op.id); administra(p);
      cambiarPersona({ ...p, activo: true, fin: p.fin && p.fin < hoy ? null : p.fin, acceso: { estado: 'sin_acceso', sesion: p.acceso.sesion + 1 } });
      anotar('Reactivó la cuenta', 'persona', p.id, 'Requiere una nueva clave');
      return e;
    }
    case 'persona.guia':
      cambiarPersona({ ...yo, guiaVista: op.vista });
      return e;
    case 'costo.fijar': {
      permiso('ver_costos'); administra(persona(op.personaId));
      exigir(Number.isFinite(op.valor) && op.valor >= 0 && op.valor <= 1000, 'Revise el costo por hora.');
      exigir(esFecha(op.desde), 'Indique desde cuándo rige.');
      e.costos = [...e.costos.filter((c) => c.personaId !== op.personaId || c.desde !== op.desde), { personaId: op.personaId, valor: Math.round(op.valor * 100) / 100, desde: op.desde }];
      anotar('Cambió el costo por hora', 'persona', op.personaId, `Vigente desde ${op.desde}`);
      return e;
    }
    case 'meta.fijar': {
      const p = persona(op.personaId);
      exigir(puede(yo, 'asignar') && p.id !== yo.id && supervisaPersona(yo, p) && dirige(yo, p), NO_AUTORIZADO);
      exigir(Number.isFinite(op.valor) && op.valor > 0 && (op.indicador !== 'plazo' || op.valor <= 100), 'La meta debe ser mayor que cero.');
      exigir(esFecha(op.desde) && (op.periodo === 'mes' ? op.desde.endsWith('-01') : new Date(op.desde).getUTCDay() === 1), 'La meta debe empezar con el período.');
      const igual = (m: Estado['metas'][number]) => m.personaId === op.personaId && m.indicador === op.indicador && m.periodo === op.periodo && m.desde === op.desde;
      e.metas = [...e.metas.filter((m) => !igual(m)), { id: siguiente(e.metas), personaId: op.personaId, indicador: op.indicador, periodo: op.periodo, valor: op.valor, desde: op.desde }];
      anotar('Definió una meta', 'persona', p.id, `${op.indicador} por ${op.periodo}: ${op.valor}, desde ${op.desde}`);
      return e;
    }
    case 'proyecto.guardar': {
      permiso('asignar');
      const d = { ...op.datos, nombre: op.datos.nombre.trim() };
      const actual = op.id ? proyecto(op.id) : null;
      if (actual) { exigir(supervisaProyecto(yo, actual), NO_AUTORIZADO); versionOk(actual, op.version); }
      exigir(supervisaProyecto(yo, { ...d, id: 0, codigo: '', version: 0, estado: 'activo' }), NO_AUTORIZADO);
      exigir(d.nombre.length >= 5, 'Escriba el nombre del proyecto.');
      exigir(esFecha(d.inicio) && esFecha(d.entrega) && d.entrega >= d.inicio, 'La entrega debe ser posterior al inicio.');
      exigir(d.ingreso === null || (Number.isFinite(d.ingreso) && d.ingreso >= 0), 'Revise el ingreso.');
      const jefe = persona(d.responsableId);
      exigir(accesoVigente(jefe, hoy) && puede(jefe, 'revisar'), 'El responsable debe poder revisar entregables.');
      const nuevos = d.miembros.filter((m) => !actual?.miembros.includes(m));
      exigir(nuevos.every((m) => accesoVigente(persona(m), hoy) && supervisaPersona(yo, persona(m)) || m === yo.id), 'Solo puede sumar personas vigentes de su equipo.');
      const ocupados = e.actividades.filter((a) => a.proyectoId === actual?.id && a.estado !== 'aprobado').map((a) => a.asignadoId);
      exigir(ocupados.every((m) => d.miembros.includes(m)), 'Reasigne las actividades pendientes antes de retirar a esa persona.');
      const ingreso = puede(yo, 'ver_costos') ? d.ingreso : actual?.ingreso ?? null;
      if (actual) {
        e.proyectos = e.proyectos.map((p) => (p.id === actual.id ? { ...actual, ...d, ingreso, version: actual.version + 1 } : p));
        anotar('Actualizó el proyecto', 'proyecto', actual.id, actual.responsableId !== d.responsableId ? `Responsable: ${persona(actual.responsableId).nombre} → ${jefe.nombre}` : '');
      } else {
        const id = siguiente(e.proyectos);
        const anio = d.inicio.slice(0, 4);
        const n = e.proyectos.reduce((m, p) => (p.codigo.startsWith(`INV-${anio}-`) ? Math.max(m, Number(p.codigo.slice(9))) : m), 0) + 1;
        e.proyectos = [...e.proyectos, { ...d, ingreso, id, codigo: `INV-${anio}-${String(n).padStart(3, '0')}`, estado: 'activo', version: 1 }];
        anotar('Creó el proyecto', 'proyecto', id, d.nombre);
      }
      return e;
    }
    case 'proyecto.estado': {
      const p = proyecto(op.id);
      exigir(supervisaProyecto(yo, p) && puede(yo, op.estado === 'archivado' ? 'archivar' : 'asignar'), NO_AUTORIZADO);
      const abiertas = e.actividades.filter((a) => a.proyectoId === p.id && a.estado !== 'aprobado').length;
      exigir(op.estado !== 'terminado' || !abiertas, `Quedan ${abiertas} actividades sin aprobar.`);
      e.proyectos = e.proyectos.map((x) => (x.id === p.id ? { ...x, estado: op.estado, version: x.version + 1 } : x));
      anotar({ activo: 'Reabrió el proyecto', terminado: 'Cerró el proyecto', archivado: 'Archivó el proyecto' }[op.estado], 'proyecto', p.id);
      return e;
    }
    case 'actividad.guardar': {
      permiso('asignar');
      const d = { ...op.datos, titulo: op.datos.titulo.trim() };
      const p = proyecto(d.proyectoId);
      exigir(supervisaProyecto(yo, p), NO_AUTORIZADO);
      exigir(p.estado === 'activo', 'El proyecto no está activo.');
      const actual = op.id ? actividad(op.id) : null;
      if (actual) {
        versionOk(actual, op.version);
        exigir(actual.proyectoId === d.proyectoId, 'La actividad pertenece a otro proyecto.');
        exigir(actual.estado !== 'aprobado', 'Una actividad aprobada ya no se modifica.');
      }
      exigir(d.titulo.length >= 3 && d.tipo.trim(), 'Escriba qué debe hacerse.');
      exigir(esFecha(d.entrega) && d.entrega >= p.inicio && d.entrega <= p.entrega, 'La fecha debe estar dentro del plazo del proyecto.');
      exigir(Number.isFinite(d.horasEstimadas) && d.horasEstimadas > 0 && d.horasEstimadas <= 500, 'Indique las horas estimadas.');
      const quien = persona(d.asignadoId);
      if (actual?.asignadoId !== quien.id) {
        exigir(accesoVigente(quien, hoy) && puede(quien, 'registrar') && (quien.id === yo.id || supervisaPersona(yo, quien)), 'Asigne a una persona vigente de su equipo.');
        exigir(!quien.fin || d.entrega <= quien.fin, `El período de ${quien.nombre} termina antes de esa fecha.`);
        exigir(!quien.actividades.length || quien.actividades.includes(d.tipo), `${quien.nombre} no tiene habilitado ese tipo de actividad.`);
      }
      if (!p.miembros.includes(quien.id)) e.proyectos = e.proyectos.map((x) => (x.id === p.id ? { ...x, miembros: [...x.miembros, quien.id], version: x.version + 1 } : x));
      if (actual) {
        cambiarActividad({ ...actual, ...d });
        anotar(actual.asignadoId !== quien.id ? 'Reasignó la actividad' : 'Actualizó la actividad', 'actividad', actual.id, actual.asignadoId !== quien.id ? `${persona(actual.asignadoId).nombre} → ${quien.nombre}` : '');
      } else {
        const id = siguiente(e.actividades);
        e.actividades = [...e.actividades, { ...d, id, estado: 'pendiente', version: 1 }];
        anotar('Asignó la actividad', 'actividad', id, `A ${quien.nombre}, para el ${d.entrega}`);
      }
      return e;
    }
    case 'registro.guardar': {
      const a = actividad(op.actividadId); const p = proyecto(a.proyectoId);
      const actual = op.id ? e.registros.find((r) => r.id === op.id) : undefined;
      if (op.id) {
        exigir(actual && actual.actividadId === a.id, 'El registro no existe.');
        versionOk(actual!, op.version);
        exigir(actual!.personaId === yo.id ? puede(yo, 'editar_propios') : puede(yo, 'editar_equipo') && supervisaProyecto(yo, p), NO_AUTORIZADO);
      } else {
        permiso('registrar');
        exigir(a.asignadoId === yo.id && alcanzaActividad(yo, a, p), 'Solo puede registrar trabajo en sus actividades.');
        exigir(a.estado !== 'aprobado', 'La actividad ya está aprobada.');
      }
      exigir(p.estado === 'activo' || actual, 'El proyecto no está activo.');
      exigir(esFecha(op.fecha) && op.fecha <= hoy, 'La fecha no puede ser futura.');
      exigir(Number.isFinite(op.horas) && op.horas >= 0.25 && op.horas <= 16 && Number.isInteger(op.horas * 4), 'Anote entre 0.25 y 16 horas, en cuartos de hora.');
      const autor = actual?.personaId ?? yo.id;
      const delDia = e.registros.filter((r) => r.personaId === autor && r.fecha === op.fecha && r.id !== actual?.id).reduce((s, r) => s + r.horas, 0);
      exigir(delDia + op.horas <= 16, `Ese día ya tiene ${delDia} h registradas; el máximo es 16.`);
      const fila: RegistroHoras = { id: actual?.id ?? siguiente(e.registros), actividadId: a.id, personaId: autor, fecha: op.fecha, horas: op.horas, nota: op.nota.trim().slice(0, 500), dificultad: op.dificultad.trim().slice(0, 500), version: (actual?.version ?? 0) + 1 };
      e.registros = actual ? e.registros.map((r) => (r.id === actual.id ? fila : r)) : [...e.registros, fila];
      if (a.estado === 'pendiente') cambiarActividad({ ...a, estado: 'en_proceso' });
      anotar(actual ? 'Corrigió un registro' : 'Registró trabajo', 'registro', fila.id, actual ? `${actual.fecha}: ${actual.horas} h → ${fila.fecha}: ${fila.horas} h` : `${fila.horas} h en ${a.titulo}`);
      return e;
    }
    case 'entrega.enviar': {
      permiso('registrar');
      const a = actividad(op.actividadId); const p = proyecto(a.proyectoId);
      exigir(a.asignadoId === yo.id, 'Solo puede entregar sus actividades.');
      exigir(p.estado === 'activo', 'El proyecto no está activo.');
      exigir(['pendiente', 'en_proceso', 'observado'].includes(a.estado), 'Esta actividad ya fue enviada y espera revisión.');
      exigir(!a.entregable || op.enlace.trim() || op.archivo, 'Adjunte el archivo o pegue el enlace del entregable.');
      exigir(!op.enlace.trim() || esEnlaceSeguro(op.enlace.trim()), 'El enlace debe empezar con https://');
      const ronda = e.entregas.filter((x) => x.actividadId === a.id).length + 1;
      const nueva: Entrega = { id: siguiente(e.entregas), actividadId: a.id, ronda, autorId: yo.id, fecha: hoy, enlace: op.enlace.trim(), archivo: op.archivo, nota: op.nota.trim().slice(0, 500), estado: 'por_revisar', revisorId: null, revisada: null, observacion: '' };
      e.entregas = [...e.entregas, nueva];
      cambiarActividad({ ...a, estado: ronda > 1 ? 'corregido' : 'en_revision' });
      anotar(ronda > 1 ? 'Envió la corrección' : 'Envió a revisión', 'entrega', nueva.id, `${a.titulo}, ronda ${ronda}`);
      return e;
    }
    case 'entrega.revisar': {
      permiso('revisar');
      const x = e.entregas.find((y) => y.id === op.id); exigir(x, 'La entrega no existe.');
      const a = actividad(x!.actividadId);
      exigir(supervisaProyecto(yo, proyecto(a.proyectoId)), NO_AUTORIZADO);
      exigir(x!.autorId !== yo.id, 'Otra persona debe revisar su entrega.');
      exigir(x!.estado === 'por_revisar', 'Esta entrega ya fue revisada.');
      exigir(op.aprobar || op.observacion.trim().length >= 5, 'Explique qué debe corregirse.');
      e.entregas = e.entregas.map((y) => (y.id === x!.id ? { ...y, estado: op.aprobar ? 'aprobada' : 'observada', revisorId: yo.id, revisada: hoy, observacion: op.observacion.trim().slice(0, 500) } : y));
      cambiarActividad({ ...a, estado: op.aprobar ? 'aprobado' : 'observado' });
      anotar(op.aprobar ? 'Aprobó la entrega' : 'Observó la entrega', 'entrega', x!.id, op.observacion.trim());
      return e;
    }
    case 'reunion.guardar': {
      permiso('programar_reunion');
      const actual = op.id ? e.reuniones.find((r) => r.id === op.id) : undefined;
      if (op.id) { exigir(actual && (actual.organizadorId === yo.id || perfilDe(yo.perfil).alcance === 'organizacion'), NO_AUTORIZADO); versionOk(actual!, op.version); }
      const d = { ...op.datos, asunto: op.datos.asunto.trim() };
      exigir(d.asunto.length >= 3, 'Escriba el asunto.');
      exigir(esFecha(d.dia) && /^\d{2}:\d{2}$/.test(d.hora) && `${d.dia}T${d.hora}` > ahora.slice(0, 16), 'Elija una fecha y hora futuras.');
      const invitados = [...new Set([...d.invitados, actual?.organizadorId ?? yo.id])];
      exigir(invitados.length >= 2, 'Invite al menos a una persona.');
      exigir(invitados.every((i) => accesoVigente(persona(i), hoy)), 'Hay invitados sin acceso vigente.');
      if (perfilDe(yo.perfil).alcance !== 'organizacion') exigir(invitados.every((i) => i === yo.id || supervisaPersona(yo, persona(i)) || perfilDe(persona(i).perfil).nivel >= 50), 'Solo puede convocar a su equipo y a los responsables.');
      const cruce = e.reuniones.find((r) => r.id !== actual?.id && r.estado === 'programada' && r.dia === d.dia && r.hora === d.hora && r.invitados.some((i) => invitados.includes(i)));
      exigir(!cruce, 'Un invitado ya tiene otra reunión a esa hora.');
      const fila: Reunion = { ...d, invitados, id: actual?.id ?? siguiente(e.reuniones), organizadorId: actual?.organizadorId ?? yo.id, estado: 'programada', version: (actual?.version ?? 0) + 1 };
      e.reuniones = actual ? e.reuniones.map((r) => (r.id === fila.id ? fila : r)) : [...e.reuniones, fila];
      anotar(actual ? 'Reprogramó la reunión' : 'Programó la reunión', 'reunion', fila.id, `${fila.asunto}, ${fila.dia} ${fila.hora}`);
      return e;
    }
    case 'reunion.estado': {
      const r = e.reuniones.find((x) => x.id === op.id);
      exigir(r && puede(yo, 'programar_reunion') && (r.organizadorId === yo.id || perfilDe(yo.perfil).alcance === 'organizacion'), NO_AUTORIZADO);
      exigir(op.estado !== 'realizada' || r!.dia <= hoy, 'La reunión aún no se realiza.');
      e.reuniones = e.reuniones.map((x) => (x.id === op.id ? { ...x, estado: op.estado, version: x.version + 1 } : x));
      anotar(op.estado === 'realizada' ? 'Marcó realizada la reunión' : 'Canceló la reunión', 'reunion', op.id);
      return e;
    }
    case 'acuerdo.crear': {
      const r = e.reuniones.find((x) => x.id === op.datos.reunionId);
      exigir(r && puede(yo, 'programar_reunion') && (r.organizadorId === yo.id || perfilDe(yo.perfil).alcance === 'organizacion'), NO_AUTORIZADO);
      exigir(op.datos.texto.trim().length >= 5, 'Describa el acuerdo.');
      exigir(esFecha(op.datos.limite) && op.datos.limite >= hoy, 'La fecha límite no puede haber pasado.');
      exigir(accesoVigente(persona(op.datos.responsableId), hoy) && r!.invitados.includes(op.datos.responsableId), 'El responsable debe haber participado en la reunión.');
      const id = siguiente(e.acuerdos);
      e.acuerdos = [...e.acuerdos, { ...op.datos, texto: op.datos.texto.trim(), id, cumplido: null }];
      anotar('Registró un acuerdo', 'acuerdo', id, op.datos.texto.trim());
      return e;
    }
    case 'acuerdo.cumplir': {
      const a = e.acuerdos.find((x) => x.id === op.id);
      exigir(a && (a.responsableId === yo.id || perfilDe(yo.perfil).alcance === 'organizacion'), NO_AUTORIZADO);
      e.acuerdos = e.acuerdos.map((x) => (x.id === op.id ? { ...x, cumplido: op.cumplido ? hoy : null } : x));
      anotar(op.cumplido ? 'Cumplió el acuerdo' : 'Reabrió el acuerdo', 'acuerdo', op.id);
      return e;
    }
  }
}

const ETIQUETA = { cargo: 'cargo', perfil: 'perfil', area: 'área', supervisorId: 'supervisor', fin: 'término' };
function mostrar(e: Estado, campo: keyof typeof ETIQUETA, valor: unknown): string {
  if (campo === 'perfil') return perfilDe(valor as Persona['perfil']).nombre;
  if (campo === 'supervisorId') return e.personas.find((p) => p.id === valor)?.nombre ?? 'sin supervisor';
  return valor ? String(valor) : 'sin definir';
}
