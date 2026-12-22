// features/kanban/KanbanHomePage.tsx
// Portada del módulo (/kanban): lista de proyectos con acceso a su tablero.

import { Link } from 'react-router-dom';
import { useAuth } from '../auth/hooks/useAuth';
import { useKanbanProjects } from './hooks/useKanbanProjects';
import { StatusChip } from '../../components/ui/StatusChip';
import { PageHeader } from '../../components/ui/PageHeader';
import { Anillo, Vacio } from '../../components/ui/visual';
import { Cargando } from '../../components/ui/Cargando';
import type { ProjectStatus } from '../../types/database';

export function KanbanHomePage() {
  const { user } = useAuth();
  const mine = user?.role === 'colaborador' ? (user.specialistId ?? -1) : null;
  const { projects, counts, loading, error, refetch } = useKanbanProjects(mine);

  const activos = projects.filter((p) => p.status === 'activo'); const cerrados = projects.filter((p) => p.status !== 'activo');
  const lista = (grupo: typeof projects) => (
    <ul className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
      {grupo.map((p) => {
      const c = counts[p.id] ?? { total: 0, done: 0 };
      return (
        <li key={p.id}>
          <Link
            to={`/kanban/${p.id}`}
            className="flex items-center gap-4 h-full pn hover:border-ink transition-colors"
          >
            <Anillo tam={78} nombre="Tareas hechas" valor={c.total ? (c.done / c.total) * 100 : null}>{c.total ? `${c.done}/${c.total}` : '—'}</Anillo>
            <span className="min-w-0 grid gap-1.5 justify-items-start">
              <b className="text-lg leading-snug break-words">{p.name.replace(/^DEMO - /, '')}</b>
              <span className="kpi-nota">{p.clientName.replace(/^DEMO - /, '')}</span>
              <span className="flex flex-wrap items-center gap-2"><StatusChip status={p.status as ProjectStatus} />{!c.total && <span className="kpi-nota">Sin tareas</span>}</span>
            </span>
          </Link>
        </li>
      );
      })}
    </ul>
  );

  return (
    <div className="min-h-screen bg-canvas">
      <div className="pg">
        <PageHeader title="Kanban" subtitle={mine === null ? undefined : 'Los proyectos donde tiene tareas.'} />

        {loading ? (
          <Cargando />
        ) : error ? (
          <div className="bg-paper border border-rust/40 rounded-card p-4" role="alert">
            <p className="bb-body text-sm text-rust mb-3">{error}</p>
            <button onClick={() => void refetch()} className="min-h-[44px] sm:min-h-0 px-4 py-2 border border-line rounded-card bb-body text-sm hover:bg-canvas">
              Reintentar
            </button>
          </div>
        ) : projects.length === 0 ? (
          <div className="pn"><Vacio de="kanban" titulo="Aún no hay proyectos" /></div>
        ) : (
          <>
            {activos.length > 0 && lista(activos)}
            {cerrados.length > 0 && <details className="mt-5" open={!activos.length}><summary className="cursor-pointer min-h-[44px] flex items-center font-semibold">Ver {cerrados.length} {cerrados.length === 1 ? 'proyecto cerrado' : 'proyectos cerrados'}</summary>{lista(cerrados)}</details>}
          </>
        )}
      </div>
    </div>
  );
}
