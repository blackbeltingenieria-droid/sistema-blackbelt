// Menú y rutas de la demo completa. Una sola regla decide qué se muestra y qué se puede abrir.
import { Bell, CalendarDays, FlaskConical, House, ClipboardCheck, UsersRound } from 'lucide-react';
import type { NavItem } from '../../../components/ui/nav-items';
import { NAV_ITEMS } from '../../../components/ui/nav-items';
import { canAccess } from '../../auth/access';
import type { RoleCode } from '../../auth/types';
import { pantallasDe, perfilDe } from './permisos';
import type { Persona } from './tipos';

const ICONOS: Record<string, NavItem['icon']> = { '/inicio': House, '/investigacion': FlaskConical, '/procesos': ClipboardCheck, '/reuniones': CalendarDays, '/colaboradores': UsersRound, '/avisos': Bell };
const CORTAS: Record<string, string> = { '/colaboradores': 'Equipo', '/procesos': 'Procesos', '/avisos': 'Avisos', '/investigacion': 'Proyectos' };
/** Menú de Gerencia: primero lo de todos los días; plegado, lo que se consulta de vez en cuando. */
const SECCIONES: { grupo?: string; plegado?: boolean; rutas: string[] }[] = [
  { rutas: ['/inicio', '/dashboard'] },
  { grupo: 'Dinero', rutas: ['/movements', '/results-cash', '/budgets'] },
  { grupo: 'Trabajo', rutas: ['/procesos', '/clients-projects', '/investigacion', '/reuniones', '/kanban'] },
  { grupo: 'Equipo', rutas: ['/colaboradores', '/users', '/avisos'] },
  { grupo: 'Más módulos', plegado: true, rutas: ['/labor', '/recurring', '/investments', '/consolidado', '/blackbelt-institute', '/my', '/work-hours'] },
];
/** Barra inferior del celular para Gerencia; el resto queda en «Más», con los mismos títulos. */
const DIARIAS = ['/inicio', '/movements', '/results-cash', '/procesos'];
/** Lo reemplazan Inicio, Colaboradores e Investigación: mantenerlas abriría un segundo lugar para lo mismo. */
const REEMPLAZADAS = ['/users', '/my', '/work-hours', '/procesos'];
const NUEVAS = ['/inicio', '/investigacion', '/reuniones', '/colaboradores', '/avisos'];

export function menuDe(p: Persona, rol: RoleCode): NavItem[] {
  const propias = pantallasDe(p).map(({ ruta, nombre }): NavItem => ({ label: nombre, shortLabel: CORTAS[ruta] ?? nombre, to: ruta, icon: ICONOS[ruta], primary: ['/inicio', '/investigacion', '/procesos'].includes(ruta) }));
  if (perfilDe(p.perfil).alcance !== 'organizacion') return propias;
  const previas = NAV_ITEMS.filter((i) => !REEMPLAZADAS.includes(i.to) && canAccess(rol, i.to));
  const todas = [...propias.map((i) => (['/investigacion', '/colaboradores'].includes(i.to) ? { ...i, shortLabel: i.label } : i)), ...previas];
  return ordenar(todas);
}
/** Menú de Administración en producción: el mismo orden, solo con los módulos que ya existen en la base. */
export function menuAdmin(rol: RoleCode): NavItem[] {
  return ordenar([{ label: 'Inicio', shortLabel: 'Inicio', to: '/inicio', icon: House }, ...NAV_ITEMS.filter((i) => canAccess(rol, i.to))]);
}
function ordenar(todas: NavItem[]): NavItem[] {
  const de = (rutas: string[]) => rutas.flatMap((r) => todas.filter((i) => i.to === r));
  const ordenadas = SECCIONES.flatMap(({ grupo, plegado, rutas }) => de(rutas).map((i): NavItem => ({ ...i, grupo, plegado, primary: DIARIAS.includes(i.to) })));
  // Un módulo nuevo sin sección asignada no se pierde: aparece al final.
  return [...ordenadas, ...todas.filter((i) => !ordenadas.some((o) => o.to === i.to)).map((i) => ({ ...i, primary: false, grupo: 'Otros' }))];
}
export function puedeAbrir(p: Persona, rol: RoleCode, ruta: string): boolean {
  return menuDe(p, rol).some((i) => ruta === i.to || ruta.startsWith(`${i.to}/`));
}
export const esPantallaNueva = (ruta: string) => NUEVAS.some((r) => ruta === r || ruta.startsWith(`${r}/`));
