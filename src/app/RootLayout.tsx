// app/RootLayout.tsx
// Layout raíz autenticado.
//  - Sin sesión: pantalla de entrada (correo y contraseña en la web; «¿Quién eres?» en local).
//  - ≥1024px (lg): Sidebar fija a la izquierda (240px) + contenido con padding-left.
//  - <1024px: sin Sidebar; barra de navegación inferior (MobileNav) y contenido a todo el ancho.
// Cada módulo nuevo se renderiza dentro de este layout vía el router; el menú se filtra por rol.

import { Suspense, useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { ChangePasswordModal } from '../features/auth/components/ChangePasswordModal';
import { Sidebar } from '../components/ui/Sidebar';
import { MobileNav, MobileTopBar } from '../components/ui/MobileNav';
import { NAV_ITEMS, rutaActiva } from '../components/ui/nav-items';
import { AvisosProvider, DialogosProvider } from '../components/ui/kit';
import { AuthProvider } from '../features/auth/AuthContext';
import { canAccess } from '../features/auth/access';
import { RequireRole } from '../features/auth/components/RequireRole';
import { useAuth } from '../features/auth/hooks/useAuth';

import { Cargando } from '../components/ui/Cargando';
import { BarraDemo } from '../features/equipo/componentes/BarraDemo';
import { menuAdmin, menuDe } from '../features/equipo/dominio/navegacion';
import { useFicha } from '../features/equipo/datos/servicio';
import { PRESENTACION, CIERRE_DEMO, DEMO_MODE } from '../lib/demo-mode';

function Shell() {
  const { user, users, signIn, signOut, passwordLogin } = useAuth();
  const [changingPassword, setChangingPassword] = useState(false);
  const account = passwordLogin ? { signOutLabel: 'Salir', onChangePassword: () => setChangingPassword(true) } : {};
  const ficha = useFicha(PRESENTACION ? user?.id : undefined);
  const items = ficha && user ? menuDe(ficha, user.role) : user?.role === 'admin' ? menuAdmin(user.role) : NAV_ITEMS.filter((i) => canAccess(user?.role, i.to));
  const roleLabel = ficha?.cargo ?? (user?.role === 'admin' ? 'Administrador' : 'Colaborador');
  const nombre = PRESENTACION ? (user?.fullName ?? '').replace(/^DEMO - /, '') : user?.fullName ?? '';
  const { pathname } = useLocation();
  const actual = items.find((i) => rutaActiva(pathname, i.to));
  useEffect(() => { document.title = `${actual?.label ?? 'Inicio'} · BlackBelt`; }, [actual]);
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);

  return (
    <div className="min-h-screen bg-canvas">
      <a href="#contenido" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-paper focus:px-4 focus:py-3 focus:font-semibold focus:text-ink">Ir al contenido</a>
      <MobileTopBar titulo={actual?.shortLabel} />
      <Sidebar items={items} userName={nombre} roleLabel={roleLabel} onSignOut={signOut} {...account} />
      {/* En mobile se reserva el alto de la barra inferior (4rem) + zona segura del dispositivo */}
      <div className="lg:pl-[240px] pb-[calc(4rem+env(safe-area-inset-bottom))] lg:pb-0">
        {PRESENTACION && <BarraDemo />}
        {DEMO_MODE && !PRESENTACION && pathname === '/procesos' && <div className="flex flex-wrap items-center gap-3 bg-gold px-4 py-2 text-sm text-ink">
          <strong>{CIERRE_DEMO ? 'Simulación de cierre · Diciembre 2026' : 'Demo local · Sin conexión a producción'}</strong>
          <select aria-label="Probar como" value={user?.id} onChange={e => signIn(Number(e.target.value))} className="rounded-lg bg-paper px-3 py-2">
            {users.filter(u => /^(henry|johann|teddy|jeferson)@/.test(u.email)).map(u => <option key={u.id} value={u.id}>{u.fullName}</option>)}
          </select>
          <a className="font-semibold underline" href={CIERRE_DEMO ? '/procesos' : '/procesos?simulacion=cierre'}
            onClick={e => { if (!window.confirm('Al cambiar de ejemplo se descartarán sus cambios temporales. ¿Desea continuar?')) e.preventDefault(); }}>
            {CIERRE_DEMO ? 'Practicar desde el inicio' : 'Ver cierre simulado'}
          </a>
          <button className="underline" onClick={() => { if (window.confirm('¿Descartar los cambios de la demostración y recuperar los ejemplos?')) window.location.reload(); }}>Restablecer ejemplos</button>
        </div>}
        <main id="contenido" tabIndex={-1} className="outline-none"><Suspense fallback={<Cargando />}><Outlet key={DEMO_MODE ? user?.id : undefined} /></Suspense></main>
      </div>
      <MobileNav items={items} userName={nombre} onSignOut={signOut} {...(passwordLogin ? { signOutLabel: 'Salir', onChangePassword: account.onChangePassword } : {})} />
      {changingPassword && user && <ChangePasswordModal email={user.email} onClose={() => setChangingPassword(false)} />}
    </div>
  );
}

export function RootLayout() {
  return (
    <AuthProvider>
      <RequireRole>
        <AvisosProvider>
          <DialogosProvider>
            <Shell />
          </DialogosProvider>
        </AvisosProvider>
      </RequireRole>
    </AuthProvider>
  );
}
