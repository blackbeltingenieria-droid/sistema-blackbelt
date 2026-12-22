// features/auth/components/RequireRole.tsx
// Protege las rutas por rol: sin sesión → login; con sesión sin permiso → su página de inicio.
import { Navigate, useLocation } from 'react-router-dom';
import { acceso } from '../../procesos/services/perfiles';
import { useEffect, useState, type ReactNode } from 'react';
import { canAccess, homeFor } from '../access';
import { PRESENTACION } from '../../../lib/demo-mode';
import { useFicha, useSesionValida } from '../../equipo/datos/servicio';
import { puedeAbrir } from '../../equipo/dominio/navegacion';
import { useAuth } from '../hooks/useAuth';
import { LoginPage } from './LoginPage';

export function RequireRole({ children }: { children: ReactNode }) {
  const { user, loading, signOut } = useAuth();
  const ficha = useFicha(PRESENTACION ? user?.id : undefined);
  const sesionValida = useSesionValida(user?.id);
  useEffect(() => { if (user && !sesionValida) signOut(); }, [user, sesionValida, signOut]);
  const { pathname } = useLocation();

  const [inicio, setInicio] = useState<{id: number; ruta: string}>();
  useEffect(() => {
    if (!user || pathname !== '/' || ficha) return;
    let vigente = true;
    void acceso(user).then(({ perfil }) => {
      if (vigente) setInicio({ id: user.id, ruta: user.role !== 'admin' && perfil !== 'general' ? '/procesos' : homeFor(user.role) });
    }).catch(() => {
      if (vigente) setInicio({ id: user.id, ruta: homeFor(user.role) });
    });
    return () => { vigente = false; };
  }, [user, pathname, ficha]);

  if (loading || (user && !ficha && pathname === '/' && inicio?.id !== user.id)) {
    return (
      <div className="min-h-screen bg-ink flex flex-col items-center justify-center gap-4" role="status" aria-busy="true">
        <img src="/marca/isotipo-oscuro.png" alt="" className="h-16 w-auto animate-pulse" />
        <span className="bb-body text-sm text-white/70">Cargando…</span>
      </div>
    );
  }
  if (!user || !sesionValida) return <LoginPage />;
  // Demo completa: cada persona entra solo a las pantallas de su perfil.
  if (ficha) return puedeAbrir(ficha, user.role, pathname) ? <>{children}</> : <Navigate to="/inicio" replace />;
  if (pathname === '/') return <Navigate to={inicio?.ruta ?? homeFor(user.role)} replace />;
  if (!canAccess(user.role, pathname)) return <Navigate to={homeFor(user.role)} replace />;
  return <>{children}</>;
}
