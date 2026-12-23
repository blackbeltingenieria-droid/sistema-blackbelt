// SOLO DEMO. Guarda lo que hoy no tiene tabla: la preparación de cada entrega y las campañas.
import { addDays, todayIso } from '../../../lib/autofill';
import type { AuthUser } from '../../auth/types';
import { guardarDemo, leerDemo } from '../../equipo/datos/almacen';
import { avanzarCampana, claveRonda, contratoListo, flujoCaso, type Borrador, type Campana, type PasoCampana } from '../domain/flujo';
import type { Registro } from '../domain/tablas';
import { acceso } from './perfiles';

interface Estado { borradores: Record<string, Borrador>; campanas: Campana[] }
type Formatos = { casos: Registro[]; partes: Registro[]; entregas: Registro[] };

function sembrar(d: Formatos, hoy: string): Estado {
  const borradores: Estado['borradores'] = {};
  // Los proyectos abiertos quedan en pasos distintos para ver el recorrido completo.
  d.casos.filter((c) => c.estado === 'activo' && contratoListo(c)).forEach((c, i) => {
    const f = flujoCaso(c, d.partes, d.entregas, {}); if (f.actual !== 'revision' || i % 4 === 0) return;
    const alta = { fecha: addDays(hoy, -1), sim: 31, ia: 27, archivado: true }; const buena = { fecha: hoy, sim: 12, ia: 8, archivado: true };
    borradores[claveRonda(c.id, f.parte!.fila.numero, f.parte!.ronda)] = { revision: addDays(hoy, -1), mediciones: i % 4 === 1 ? [] : i % 4 === 2 ? [alta] : [alta, buena] };
  });
  const base = { observacion: '', aprobada: null, aprobo: '', publicada: null, consultas: null, gasto: null, aprendizaje: '', cerrada: null, pieza: '' };
  const c = (id: number, nombre: string, canal: string, presupuesto: number, desde: number, x: Partial<Campana>): Campana => ({ ...base, id, nombre, canal, objetivo: 'Recibir más consultas', presupuesto, creada: addDays(hoy, desde), limite: addDays(hoy, desde + 20), ...x });
  return { borradores, campanas: [
    c(1, 'Tesis sin estrés', 'Facebook', 180, -34, { pieza: 'https://example.com/pieza-1', aprobada: addDays(hoy, -31), aprobo: 'Henry', publicada: addDays(hoy, -30), consultas: 14, gasto: 175, aprendizaje: 'Repetir el video corto: trajo más consultas.', cerrada: addDays(hoy, -12) }),
    c(2, 'Levante sus observaciones', 'Facebook', 150, -15, { pieza: 'https://example.com/pieza-2', aprobada: addDays(hoy, -13), aprobo: 'Johann', publicada: addDays(hoy, -12) }),
    c(3, 'Plan de tesis en enero', 'Instagram', 120, -6, { pieza: 'https://example.com/pieza-3' }),
    c(4, 'Publique su artículo', 'Facebook', 100, -3, { observacion: 'Agregue el precio y un caso real.' }),
  ] };
}
let estado: Estado | null = null;
export function cargarFlujo(d: Formatos): Estado {
  if (!estado) { estado = leerDemo<Estado>('flujo'); if (!estado) { estado = sembrar(d, todayIso()); } }
  return estado;
}
const poner = (e: Estado) => { guardarDemo('flujo', e); estado = e; };

async function responsable(user: AuthUser, caso: Registro) {
  const a = await acceso(user); if (!a.gerente && !(a.perfil === 'investigacion' && caso.responsable_id === a.id)) throw Error('Este proyecto está a cargo de otra persona.');
}
export async function prepararEntrega(user: AuthUser, d: Formatos, caso: Registro, dato: { revision: true } | { sim: number; ia: number; archivado: boolean }) {
  await responsable(user, caso); const e = cargarFlujo(d); const f = flujoCaso(caso, d.partes, d.entregas, e.borradores); const paso = 'revision' in dato ? 'revision' : 'reportes';
  if (f.actual !== paso) throw Error(`Primero complete «${f.pasos.find((p) => p.estado === 'actual')?.nombre ?? 'Cierre'}».`);
  if ('sim' in dato && ![dato.sim, dato.ia].every((n) => Number.isFinite(n) && n >= 0 && n <= 100)) throw Error('Escriba los dos porcentajes, de 0 a 100.');
  const previo = f.borrador ?? { revision: null, mediciones: [] };
  const nuevo: Borrador = 'sim' in dato ? { ...previo, mediciones: [...previo.mediciones, { ...dato, fecha: todayIso() }] } : { ...previo, revision: todayIso() };
  poner({ ...e, borradores: { ...e.borradores, [claveRonda(caso.id, f.parte!.fila.numero, f.parte!.ronda)]: nuevo } });
}
async function marketing(user: AuthUser) { const a = await acceso(user); if (!a.gerente && a.perfil !== 'marketing') throw Error('Las campañas son de Marketing.'); return { gerente: a.gerente, nombre: (user.fullName ?? user.email).split(' ')[0] }; }
export async function crearCampana(user: AuthUser, d: Formatos, c: Pick<Campana, 'nombre' | 'canal' | 'objetivo' | 'presupuesto' | 'limite'>) {
  await marketing(user); if (!c.nombre.trim() || !c.objetivo.trim() || !c.limite || !Number.isFinite(c.presupuesto) || c.presupuesto < 0) throw Error('Complete el nombre, el objetivo, la fecha y el presupuesto.');
  const e = cargarFlujo(d); const vacia = { creada: todayIso(), pieza: '', observacion: '', aprobada: null, aprobo: '', publicada: null, consultas: null, gasto: null, aprendizaje: '', cerrada: null };
  poner({ ...e, campanas: [{ ...vacia, ...c, id: Math.max(0, ...e.campanas.map((x) => x.id)) + 1 }, ...e.campanas] });
}
export async function pasoCampana(user: AuthUser, d: Formatos, id: number, paso: PasoCampana, dato: Partial<Campana>) {
  const actor = await marketing(user); const e = cargarFlujo(d); poner({ ...e, campanas: e.campanas.map((c) => (c.id === id ? avanzarCampana(c, paso, dato, actor, todayIso()) : c)) });
}
