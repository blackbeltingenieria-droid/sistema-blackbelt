// SOLO DEMO por ahora. Une en un día lo que cada persona anotó en sus procesos y en Investigación.
import { ID } from '../../equipo/datos/escenario';
import { guardarDemo, leerDemo } from '../../equipo/datos/almacen';
import { investigacionDelDia } from '../../equipo/datos/servicio';
import { addDays } from '../../../lib/autofill';
import { NOMBRES } from '../domain/mapa';
import { finDeSemana, lunesDe, type Dia } from './dias';
import { procesosActivos, type Encargo, type Persona } from './modelo';
import { cargarMes, DERIVADO } from './semanas';

const CUENTA: Record<Persona, number> = { Henry: ID.henry, Johann: ID.johann, Teddy: ID.teddy, Jeferson: ID.jeferson };
export type Estado = 'hecho' | 'falta' | 'libre' | 'hoy' | 'descanso' | 'futuro';
export interface Anotacion { titulo: string; detalle: string; horas: number; cantidad: number | null; actividades: string[]; nota: string; tarde: string }
export interface Jornada { dia: string; estado: Estado; horas: number; tarde: boolean; anotaciones: Anotacion[] }

/** Procesos que la persona anota a mano: la investigación llega sola desde sus proyectos. */
export const procesosDe = (persona: string): Encargo[] => procesosActivos.filter((t) => t.persona === persona && t.codigo !== DERIVADO);
export const diaDe = (id: string, dia: string): Dia | undefined => cargarMes(lunesDe(dia).slice(0, 7)).find((r) => r.id === id && r.semana === lunesDe(dia))?.dias?.find((d) => d.dia === dia);

const libres = () => leerDemo<string[]>('dias-libres') ?? [];
export const esLibre = (persona: string, dia: string) => libres().includes(`${persona} ${dia}`);
export function marcarLibre(persona: string, dia: string, si: boolean) {
  const clave = `${persona} ${dia}`; guardarDemo('dias-libres', [...libres().filter((x) => x !== clave), ...(si ? [clave] : [])]);
}

export function jornada(persona: Persona, dia: string, hoy: string): Jornada {
  const procesos = procesosDe(persona).flatMap((t): Anotacion[] => { const d = diaDe(t.id, dia);
    return d ? [{ titulo: NOMBRES[t.codigo], detalle: t.resultado, horas: d.horas, cantidad: d.cantidad, actividades: d.actividades, nota: d.nota, tarde: d.anotado > dia ? d.anotado : '' }] : []; });
  const proyectos = investigacionDelDia(CUENTA[persona], dia).map((r): Anotacion => ({ titulo: r.titulo, detalle: r.proyecto, horas: r.horas, cantidad: null, actividades: [], nota: r.nota, tarde: '' }));
  const anotaciones = [...procesos, ...proyectos];
  const estado: Estado = dia > hoy ? 'futuro' : anotaciones.length ? 'hecho' : esLibre(persona, dia) ? 'libre' : finDeSemana(dia) ? 'descanso' : dia === hoy ? 'hoy' : 'falta';
  return { dia, estado, horas: Math.round(100 * anotaciones.reduce((s, a) => s + a.horas, 0)) / 100, tarde: anotaciones.some((a) => a.tarde), anotaciones };
}
/** Días hábiles recientes sin registro, sin contar hoy: todavía se puede completar. */
export const diasSinRegistrar = (persona: Persona, hoy: string, atras = 7) =>
  Array.from({ length: atras }, (_, i) => addDays(hoy, -i - 1)).filter((d) => jornada(persona, d, hoy).estado === 'falta');
