// components/ui/nav-items.ts
// Única fuente de navegación: la reutilizan Sidebar (≥1024px) y MobileNav (barra inferior).
// `primary` = aparece directo en la barra inferior; el resto va en «Más».
import {
  Briefcase, Building2, CalendarClock, ClipboardCheck, ClipboardList, GraduationCap, HardHat, House, KanbanSquare,
  LayoutDashboard, Megaphone, PieChart, Target, Users, Wallet, type LucideIcon,
} from 'lucide-react';

export interface NavItem {
  label: string;
  shortLabel: string; // etiqueta corta para la barra inferior en mobile
  to: string;
  icon: LucideIcon;
  primary?: boolean;
  /** Sección del menú. Sin grupo, va arriba y sin título. */
  grupo?: string;
  /** La sección empieza plegada: se usa de vez en cuando. */
  plegado?: boolean;
}

export const NAV_ITEMS: NavItem[] = [
  { label: 'Dashboard',             shortLabel: 'Inicio',      to: '/dashboard',           icon: LayoutDashboard, primary: true },
  { label: 'Mi panel',              shortLabel: 'Mi panel',    to: '/my',                  icon: House },
  { label: 'Ingresos y egresos',    shortLabel: 'Registros',   to: '/movements',           icon: Wallet, primary: true },
  { label: 'Clientes y Proyectos',  shortLabel: 'Proyectos',   to: '/clients-projects',    icon: ClipboardList, primary: true },
  { label: 'Mano de obra',          shortLabel: 'Mano obra',   to: '/labor',               icon: HardHat },
  { label: 'Servicios y marketing', shortLabel: 'Servicios',   to: '/recurring',           icon: Megaphone },
  { label: 'Presupuesto',           shortLabel: 'Presupuesto', to: '/budgets',             icon: Target },
  { label: 'Inversiones',           shortLabel: 'Inversiones', to: '/investments',         icon: Briefcase },
  { label: 'Resultados y caja',     shortLabel: 'Resultados',  to: '/results-cash',        icon: PieChart },
  { label: 'Consolidado',           shortLabel: 'Consolidado', to: '/consolidado',         icon: Building2 },
  { label: 'BlackBelt Institute',   shortLabel: 'Institute',   to: '/blackbelt-institute', icon: GraduationCap },
  { label: 'Procesos y calidad',    shortLabel: 'Procesos',    to: '/procesos',            icon: ClipboardCheck },
  { label: 'Kanban',                shortLabel: 'Kanban',      to: '/kanban',              icon: KanbanSquare, primary: true },
  { label: 'Horas-hombre',          shortLabel: 'Horas',       to: '/work-hours',          icon: CalendarClock },
  { label: 'Equipo',                shortLabel: 'Equipo',      to: '/users',               icon: Users },
];

/** Accesos de la barra inferior: los `primary` del rol; si el rol tiene pocos ítems, todos (máx. 4). */
export function itemsBarraInferior(items: NavItem[]): { principales: NavItem[]; resto: NavItem[] } {
  if (items.length <= 4) return { principales: items, resto: [] };
  const principales = items.filter((i) => i.primary).slice(0, 4);
  return { principales, resto: items.filter((i) => !principales.includes(i)) };
}

export const rutaActiva = (pathname: string, to: string) => pathname === to || pathname.startsWith(`${to}/`);
