// Une en un día lo que cada persona anotó. En la demo sale del navegador (con Investigación); en producción, de la base.
import { PRESENTACION } from '../../../lib/demo-mode';
import { ID } from '../../equipo/datos/escenario';
import { guardarDemo, leerDemo } from '../../equipo/datos/almacen';
import { investigacionDelDia } from '../../equipo/datos/servicio';
import { addDays } from '../../../lib/autofill';
import { NOMBRES } from '../domain/mapa';
import { finDeSemana, lunesDe, type Dia } from './dias';
import { asignaciones, procesosActivos, type Encargo, type Persona } from './modelo';
import { cuentas } from './remoto';
import { cargarMes, DERIVADO } from './semanas';

const CUENTA: Record<Persona, number> = { Henry: ID.henry, Johann: ID.johann, Teddy: ID.teddy, Jeferson: ID.jeferson };
export type Estado = 'hecho' | 'falta' | 'libre' | 'hoy' | 'descanso' | 'antes' | 'futuro';
export interface Anotacion { titulo: string; detalle: string; horas: number; cantidad: number | null; actividades: string[]; nota: string; tarde: string }
export interface Jornada { dia: string; estado: Estado; horas: number; tarde: boolean; anotaciones: Anotacion[] }

export type DiaRemoto = Dia & { id: string; usuario: number; version: number };
export interface Fuente { inicio: string | null; dias: DiaRemoto[]; libres: { usuario: number; dia: string }[] }
let fuente: Fuente = { inicio: null, dias: [], libres: [] };
/** Lo último leído de la base. Las pantallas esperan a `useDias` antes de consultarlo. */
export const fijarFuente = (f: Fuente) => { fuente = f; };

/** Procesos que la persona anota a mano: la investigación llega sola desde sus proyectos. */
export const procesosDe = (persona: string): Encargo[] => procesosActivos.filter((t) => t.persona === persona && !(PRESENTACION && t.codigo === DERIVADO));
export const diaDe = (id: string, dia: string): (Dia & { version?: number }) | undefined => !PRESENTACION ? fuente.dias.find((d) => d.id === id && d.dia === dia) : cargarMes(lunesDe(dia).slice(0, 7)).find((r) => r.id === id && r.semana === lunesDe(dia))?.dias?.find((d) => d.dia === dia);

const libres = () => leerDemo<string[]>('dias-libres') ?? [];
export const esLibre = (persona: Persona, dia: string) => !PRESENTACION ? fuente.libres.some((l) => l.usuario === cuentas[persona] && l.dia === dia) : libres().includes(`${persona} ${dia}`);
/** SOLO DEMO. */
export function marcarLibre(persona: string, dia: string, si: boolean) {
  const clave = `${persona} ${dia}`; guardarDemo('dias-libres', [...libres().filter((x) => x !== clave), ...(si ? [clave] : [])]);
}

const enBase = (persona: Persona, dia: string) => fuente.dias.filter((d) => d.usuario === cuentas[persona] && d.dia === dia).map((d) => ({ t: asignaciones.find((a) => a.id === d.id), d }));
export function jornada(persona: Persona, dia: string, hoy: string): Jornada {
  const procesos = (PRESENTACION ? procesosDe(persona).map((t) => ({ t, d: diaDe(t.id, dia) })) : enBase(persona, dia)).flatMap(({ t, d }): Anotacion[] => {
    return t && d ? [{ titulo: NOMBRES[t.codigo], detalle: t.resultado, horas: d.horas, cantidad: d.cantidad, actividades: d.actividades, nota: d.nota, tarde: d.anotado > dia ? d.anotado : '' }] : []; });
  const proyectos = !PRESENTACION ? [] : investigacionDelDia(CUENTA[persona], dia).map((r): Anotacion => ({ titulo: r.titulo, detalle: r.proyecto, horas: r.horas, cantidad: null, actividades: [], nota: r.nota, tarde: '' }));
  const anotaciones = [...procesos, ...proyectos];
  const estado: Estado = dia > hoy ? 'futuro' : anotaciones.length ? 'hecho' : esLibre(persona, dia) ? 'libre' : finDeSemana(dia) ? 'descanso' : dia === hoy ? 'hoy' : !PRESENTACION && !(fuente.inicio && dia >= fuente.inicio) ? 'antes' : 'falta';
  return { dia, estado, horas: Math.round(100 * anotaciones.reduce((s, a) => s + a.horas, 0)) / 100, tarde: anotaciones.some((a) => a.tarde), anotaciones };
}
/** Días hábiles recientes sin registro, sin contar hoy: todavía se puede completar. */
export const diasSinRegistrar = (persona: Persona, hoy: string, atras = 7) =>
  Array.from({ length: atras }, (_, i) => addDays(hoy, -i - 1)).filter((d) => jornada(persona, d, hoy).estado === 'falta');
