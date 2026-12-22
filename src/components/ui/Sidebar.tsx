// components/ui/Sidebar.tsx
// Navegación fija a la izquierda (240px, fondo ink): marca BlackBelt + secciones + usuario.
// Solo visible desde 1024px (lg); en pantallas menores la navegación es MobileNav.
// Recibe los ítems ya filtrados por rol. Reused across ALL authenticated views. Do not add business-logic here.

import { NavLink, useLocation } from 'react-router-dom';
import { ChevronDown, KeyRound, LogOut } from 'lucide-react';
import { rutaActiva, type NavItem } from './nav-items';
import { MarcaGroup } from './Marca';

interface SidebarProps {
  items: NavItem[];
  userName: string;
  roleLabel: string;
  onSignOut: () => void;
  /** "Salir" (con contraseña) o "Cambiar" (selector local). */
  signOutLabel?: string;
  /** Si se da, muestra «Mi contraseña». */
  onChangePassword?: () => void;
}

export function Sidebar({ items, userName, roleLabel, onSignOut, signOutLabel = 'Cambiar', onChangePassword }: SidebarProps) {
  const { pathname } = useLocation();
  const grupos = [...new Set(items.flatMap((i) => (i.grupo ? [i.grupo] : [])))];
  const enlace = (item: NavItem) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) =>
              [
                'flex items-center gap-3 px-3 min-h-[35px] rounded-[8px] text-sm transition-colors',
                isActive ? 'bg-gold text-ink font-semibold' : 'text-white/65 hover:text-white hover:bg-white/10',
              ].join(' ')
            }
          >
            <item.icon size={18} aria-hidden="true" className="shrink-0" />
            <span className="bb-body">{item.label}</span>
          </NavLink>
  );
  return (
    <aside className="hidden lg:flex fixed inset-y-0 left-0 w-[240px] bg-ink flex-col z-20">
      <NavLink to="/" className="px-5 py-4 border-b border-white/10">
        <MarcaGroup />
      </NavLink>

      <nav aria-label="Secciones" className="flex-1 px-3 py-3 overflow-y-auto">
        {items.filter((i) => !i.grupo).map(enlace)}
        {grupos.map((g) => {
          const suyos = items.filter((i) => i.grupo === g);
          if (!suyos[0].plegado) return (
            <div key={g} role="group" aria-label={g} className="pt-2">
              <p aria-hidden="true" className="px-3 pb-0.5 text-xs font-semibold text-gold">{g}</p>
              {suyos.map(enlace)}
            </div>
          );
          return (
            <details key={g} open={suyos.some((i) => rutaActiva(pathname, i.to)) || undefined} className="group [&:not(details+details)]:mt-2 [&:not(details+details)]:border-t border-white/10">
              <summary className="flex items-center justify-between min-h-[36px] px-3 rounded-[8px] cursor-pointer text-sm text-white/65 hover:text-white hover:bg-white/10 list-none [&::-webkit-details-marker]:hidden">
                {g} <ChevronDown size={16} aria-hidden="true" className="group-open:rotate-180" />
              </summary>
              <div className="space-y-0.5 pt-0.5">{suyos.map(enlace)}</div>
            </details>
          );
        })}
      </nav>

      <div className="px-4 py-3 border-t border-white/10 space-y-2">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-gold flex items-center justify-center flex-shrink-0">
            <span className="bb-display font-bold text-ink text-sm">{userName.replace(/^DEMO\s*-\s*/i, '').slice(0, 1).toUpperCase()}</span>
          </div>
          <div className="min-w-0 flex-1">
            <p className="bb-body text-paper text-sm font-medium truncate">{userName}</p>
            <p className="bb-body text-white/50 text-xs truncate">{roleLabel}</p>
          </div>
        </div>
        <div className="flex gap-2">
          {onChangePassword && (
            <button type="button" onClick={onChangePassword} data-testid="my-password"
              className="flex-auto whitespace-nowrap inline-flex items-center justify-center gap-1.5 h-9 rounded-[8px] text-xs text-white/75 hover:text-white bg-white/5 hover:bg-white/10">
              <KeyRound size={14} aria-hidden="true" /> Mi contraseña
            </button>
          )}
          <button type="button" onClick={onSignOut}
            className="flex-auto whitespace-nowrap inline-flex items-center justify-center gap-1.5 h-9 rounded-[8px] text-xs text-white/75 hover:text-white bg-white/5 hover:bg-white/10">
            <LogOut size={14} aria-hidden="true" /> {signOutLabel}
          </button>
        </div>
      </div>
    </aside>
  );
}
