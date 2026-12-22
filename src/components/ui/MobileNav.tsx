// components/ui/MobileNav.tsx
// Celular y tableta (< 1024px): barra superior con la marca y el título de la página, y barra inferior
// con los accesos principales del rol + «Más» (resto de secciones, contraseña y salir).

import { useEffect, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { KeyRound, LogOut, Menu, X } from 'lucide-react';
import { itemsBarraInferior, rutaActiva, type NavItem } from './nav-items';
import { MarcaGroup } from './Marca';

interface MobileNavProps {
  items: NavItem[];
  userName: string;
  onSignOut: () => void;
  signOutLabel?: string;
  onChangePassword?: () => void;
}

export function MobileTopBar({ titulo }: { titulo?: string }) {
  return (
    <header className="lg:hidden sticky top-0 z-30 bg-ink text-paper">
      <div className="flex items-center gap-3 px-4 h-14">
        <NavLink to="/"><MarcaGroup /></NavLink>
        {titulo && <span className="ml-auto text-sm text-white/80 truncate">{titulo}</span>}
      </div>
    </header>
  );
}

export function MobileNav({ items, userName, onSignOut, signOutLabel = 'Cambiar usuario', onChangePassword }: MobileNavProps) {
  const [moreOpen, setMoreOpen] = useState(false);
  const { pathname } = useLocation();
  const { principales, resto } = itemsBarraInferior(items);
  const moreActive = resto.some((i) => rutaActiva(pathname, i.to));

  useEffect(() => { setMoreOpen(false); }, [pathname]);
  useEffect(() => {
    if (!moreOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape') setMoreOpen(false); };
    document.addEventListener('keydown', tecla);
    return () => { document.body.style.overflow = prev; document.removeEventListener('keydown', tecla); };
  }, [moreOpen]);

  const tab = (activo: boolean) =>
    `flex flex-col items-center justify-center gap-0.5 h-16 px-1 text-[length:var(--fs-mini)] transition-colors ${activo ? 'text-ink font-semibold' : 'text-ink-soft'}`;
  const pastilla = (activo: boolean) => `px-4 py-1 rounded-full ${activo ? 'bg-gold/25' : ''}`;

  return (
    <>
      {moreOpen && (
        <div className="lg:hidden fixed inset-0 z-50 bg-ink/50" onClick={() => setMoreOpen(false)}>
          <div id="mobile-more-sheet" role="dialog" aria-modal="true" aria-label="Más opciones" onClick={(e) => e.stopPropagation()}
            className="absolute bottom-0 inset-x-0 bg-paper rounded-t-2xl shadow-flota pb-[env(safe-area-inset-bottom)] animate-bb-slide-in-up">
            <div className="flex items-center justify-between px-5 pt-4 pb-2">
              <p className="bb-body font-medium truncate">{userName}</p>
              <button type="button" onClick={() => setMoreOpen(false)} aria-label="Cerrar" autoFocus
                className="w-10 h-10 -mr-2 rounded-full inline-flex items-center justify-center hover:bg-canvas"><X size={20} aria-hidden="true" /></button>
            </div>
            <div className="max-h-[60vh] overflow-y-auto px-4">
              {[...new Set(resto.map((i) => i.grupo ?? ''))].map((g) => (
                <section key={g} aria-label={g || undefined} className="pb-3">
                  {g && <h2 className="pb-1.5 text-sm font-semibold text-ink-soft">{g}</h2>}
                  <ul className="grid grid-cols-3 gap-2">
                    {resto.filter((i) => (i.grupo ?? '') === g).map((item) => (
                      <li key={item.to}>
                        <NavLink to={item.to}
                          className={`h-full flex flex-col items-center justify-center gap-1 rounded-card border px-1 py-3 text-sm text-center ${rutaActiva(pathname, item.to) ? 'border-gold bg-gold/10 font-semibold' : 'border-line active:bg-canvas'}`}>
                          <item.icon size={22} aria-hidden="true" />
                          <span className="bb-body leading-tight">{item.shortLabel}</span>
                        </NavLink>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
            <div className="px-4 pt-3 pb-5 flex gap-2">
              {onChangePassword && (
                <button type="button" onClick={() => { setMoreOpen(false); onChangePassword(); }}
                  className="flex-1 min-h-[48px] inline-flex items-center justify-center gap-2 rounded-[8px] border border-line text-sm active:bg-canvas">
                  <KeyRound size={18} aria-hidden="true" /> Mi contraseña
                </button>
              )}
              <button type="button" onClick={onSignOut}
                className="flex-1 min-h-[48px] inline-flex items-center justify-center gap-2 rounded-[8px] border border-line text-sm font-medium active:bg-canvas">
                <LogOut size={18} aria-hidden="true" /> {signOutLabel}
              </button>
            </div>
          </div>
        </div>
      )}

      <nav aria-label="Navegación principal"
        className="lg:hidden fixed inset-x-0 bottom-0 z-40 bg-paper border-t border-line shadow-flota pb-[env(safe-area-inset-bottom)]">
        <ul className="flex">
          {principales.map((item) => (
            <li key={item.to} className="flex-1 min-w-0">
              <NavLink to={item.to} className={({ isActive }) => tab(isActive)}>
                {({ isActive }) => (
                  <>
                    <span className={pastilla(isActive)}><item.icon size={22} aria-hidden="true" /></span>
                    <span className="bb-body leading-tight truncate max-w-full">{item.shortLabel}</span>
                  </>
                )}
              </NavLink>
            </li>
          ))}
          <li className="flex-1 min-w-0">
            <button type="button" onClick={() => setMoreOpen(true)} aria-expanded={moreOpen} aria-controls="mobile-more-sheet"
              className={`${tab(moreActive || moreOpen)} w-full`}>
              <span className={pastilla(moreActive || moreOpen)}><Menu size={22} aria-hidden="true" /></span>
              <span className="bb-body leading-tight">Más</span>
            </button>
          </li>
        </ul>
      </nav>
    </>
  );
}
