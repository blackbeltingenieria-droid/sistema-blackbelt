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
const FINANZAS = ['/movements', '/budgets', '/results-cash', '/labor', '/recurring'];
/** Lo reemplazan Inicio, Colaboradores e Investigación: mantenerlas abriría un segundo lugar para lo mismo. */
const REEMPLAZADAS = ['/users', '/my', '/work-hours', '/procesos'];
const NUEVAS = ['/inicio', '/investigacion', '/reuniones', '/colaboradores', '/avisos'];

export function menuDe(p: Persona, rol: RoleCode): NavItem[] {
  const propias = pantallasDe(p).map(({ ruta, nombre }): NavItem => ({ label: nombre, shortLabel: CORTAS[ruta] ?? nombre, to: ruta, icon: ICONOS[ruta], primary: ['/inicio', '/investigacion', '/procesos'].includes(ruta) }));
  if (perfilDe(p.perfil).alcance !== 'organizacion') return propias;
  const previas = NAV_ITEMS.filter((i) => !REEMPLAZADAS.includes(i.to) && canAccess(rol, i.to));
  const marcar = (lista: NavItem[], grupo: string) => lista.map((i) => ({ ...i, grupo, primary: i.to === '/movements' }));
  return [...propias, ...marcar(previas.filter((i) => FINANZAS.includes(i.to)), 'Finanzas'), ...marcar(previas.filter((i) => !FINANZAS.includes(i.to)), 'Más módulos')];
}
export function puedeAbrir(p: Persona, rol: RoleCode, ruta: string): boolean {
  return menuDe(p, rol).some((i) => ruta === i.to || ruta.startsWith(`${i.to}/`));
}
export const esPantallaNueva = (ruta: string) => NUEVAS.some((r) => ruta === r || ruta.startsWith(`${r}/`));
