// features/equipo/paginas/InicioPage.tsx — primera pantalla. Gerencia ve decisiones; los demás, su trabajo.
import { perfilDe } from '../dominio/permisos';
import { useYo } from '../componentes/comun';
import { InicioGerencia } from '../componentes/InicioGerencia';
import { MiDia } from '../componentes/MiDia';

export function InicioPage() {
  const { yo } = useYo();
  return perfilDe(yo.perfil).alcance === 'organizacion' ? <InicioGerencia /> : <MiDia />;
}
