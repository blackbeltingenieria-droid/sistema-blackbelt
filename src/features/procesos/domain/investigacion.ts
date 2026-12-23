// features/procesos/domain/investigacion.ts
// Qué se mide hoy: los ingresos vienen de Investigación y Desarrollo, así que el tablero sigue el camino de un proyecto,
// de la primera consulta al último cobro. Lo demás del catálogo queda como apoyo o en pausa.

import { CATALOGO } from './catalogo';
import type { Indicador } from './indicadores';

export interface Clave { cod: string; pregunta: string }
export interface Paso { id: string; titulo: string; persona: string; claves: Clave[] }

/** Los 13 indicadores clave, por paso y por quien lo lleva. */
export const PASOS: Paso[] = [
  { id: 'vender', titulo: 'Conseguir clientes', persona: 'Jeferson', claves: [
    { cod: 'E.03.I01', pregunta: '¿Cuántos nos consultan?' },
    { cod: 'M.01.I01', pregunta: '¿Cuántas reuniones terminan en contrato?' },
    { cod: 'E.03.I02', pregunta: '¿Cuánto cuesta traer un cliente?' }] },
  { id: 'investigar', titulo: 'Investigar y entregar', persona: 'Teddy', claves: [
    { cod: 'M.02.I03', pregunta: '¿Entregamos a tiempo?' },
    { cod: 'M.02.I01', pregunta: '¿Sale bien a la primera?' },
    { cod: 'M.02.I02', pregunta: '¿Cuántas veces se corrige?' },
    { cod: 'M.02.I05', pregunta: '¿Va con reporte de similitud e IA?' }] },
  { id: 'calidad', titulo: 'Cuidar la calidad', persona: 'Johann', claves: [
    { cod: 'S.04.I01', pregunta: '¿Se empieza con contrato firmado?' },
    { cod: 'M.07.I01', pregunta: '¿El cliente queda satisfecho?' },
    { cod: 'M.07.I03', pregunta: '¿Se cierra con su conformidad?' }] },
  { id: 'cobrar', titulo: 'Cobrar y ganar', persona: 'Henry', claves: [
    { cod: 'M.01.I04', pregunta: '¿Cuánto vale cada proyecto?' },
    { cod: 'S.01.I02', pregunta: '¿Nos pagan a tiempo?' },
    { cod: 'S.01.I01', pregunta: '¿Cuánto deja cada proyecto?' }] },
];
export const CLAVES: ReadonlySet<string> = new Set(PASOS.flatMap((p) => p.claves.map((c) => c.cod)));

/** Líneas sin trabajo hoy: no se miden ni se registran hasta que tengan proyectos. */
export const EN_PAUSA: Record<string, string> = {
  'M.03.I01': 'Proyectos técnicos', 'M.05.I01': 'Proyectos de aliados', 'M.06.I01': 'Acompañamiento', 'M.08.I01': 'Cursos y programas', 'E.04.I01': 'Trabajos con aliados',
};
export const APOYO = CATALOGO.filter((i) => !CLAVES.has(i.cod) && !(i.cod in EN_PAUSA)).map((i) => i.cod);

/** Códigos clave que lleva una persona. */
export const clavesDe = (persona: string) => PASOS.filter((p) => p.persona === persona).flatMap((p) => p.claves.map((c) => c.cod));

export function balance(lista: Pick<Indicador, 'semaforo'>[]) {
  const n = (s: Indicador['semaforo']) => lista.filter((i) => i.semaforo === s).length;
  return { enMeta: n('verde'), atencion: n('amarillo'), fuera: n('rojo'), sinMeta: n('sin_meta'), sinDato: n('sin_datos'), total: lista.length };
}
