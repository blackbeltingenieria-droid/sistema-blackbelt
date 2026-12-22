// features/kanban/KanbanPage.tsx
// Tablero Kanban de un proyecto (/kanban/:projectId). Se abre desde el detalle del proyecto.

import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useAuth } from '../auth/hooks/useAuth';
import { canAccess } from '../auth/access';
import { defaultAssigneeId as pickAssignee, defaultSprintId as pickSprint } from './kanban-defaults';
import { useKanbanBoard } from './hooks/useKanbanBoard';
import { KanbanBoard } from './components/KanbanBoard';
import { KanbanToolbar, FILTER_ALL, FILTER_NO_SPRINT, type SprintFilter } from './components/KanbanToolbar';
import { TaskFormModal } from './components/TaskFormModal';
import { SprintFormModal } from './components/SprintFormModal';
import { TASK_STATUS } from '../../types/database';
import { Cargando } from '../../components/ui/Cargando';
import { Dibujo } from '../../components/ui/Dibujo';
import type { Task, TaskStatus } from './types';

type TaskModal = { mode: 'new'; status: TaskStatus } | { mode: 'edit'; task: Task } | null;

export function KanbanPage() {
  const { projectId: rawId } = useParams();
  const projectId = Number(rawId);
  const valid = Number.isInteger(projectId) && projectId > 0;

  const { user } = useAuth();
  const isCollaborator = user?.role === 'colaborador';
  const board = useKanbanBoard(valid ? projectId : 0);
  const [filter, setFilter]           = useState<SprintFilter>(FILTER_ALL);
  const [taskModal, setTaskModal]     = useState<TaskModal>(null);
  const [showSprintModal, setShowSprintModal] = useState(false);

  const visibleTasks = board.tasks.filter((t) => {
    if (isCollaborator && t.assignee_id !== user?.specialistId) return false;
    if (filter === FILTER_ALL) return true;
    if (filter === FILTER_NO_SPRINT) return t.sprint_id === null;
    return t.sprint_id === filter;
  });

  const defaultSprintId = typeof filter === 'number' ? filter : null;

  return (
    <div className="min-h-screen bg-canvas">
      <div className="pg">
        {/* El colaborador no entra a Clientes y Proyectos: vuelve a la lista de tableros. */}
        {canAccess(user?.role, '/clients-projects') ? (
          <Link to="/clients-projects" className="bb-body text-sm text-ink-soft hover:text-ink inline-flex items-center min-h-[44px] sm:min-h-0 mb-2">
            ← Clientes y Proyectos
          </Link>
        ) : (
          <Link to="/kanban" className="bb-body text-sm text-ink-soft hover:text-ink inline-flex items-center min-h-[44px] sm:min-h-0 mb-2">
            ← Mis tableros
          </Link>
        )}

        {!valid || (!board.loading && !board.error && !board.project) ? (
          <div className="bg-paper border border-line rounded-card p-6 text-center">
            <p className="bb-display font-bold text-ink mb-1">Proyecto no encontrado</p>
            <Link to="/kanban" className="bb-body text-sm text-ink underline">Ver todos los tableros</Link>
          </div>
        ) : board.loading ? (
          <Cargando />
        ) : board.error ? (
          <div className="bg-paper border border-rust/40 rounded-card p-4" role="alert">
            <p className="bb-body text-sm text-rust mb-3">{board.error}</p>
            <button onClick={() => void board.refetch()} className="min-h-[44px] sm:min-h-0 px-4 py-2 border border-line rounded-card bb-body text-sm hover:bg-canvas">
              Reintentar
            </button>
          </div>
        ) : (
          <>
            <div className="mb-5 flex items-center gap-4"><Dibujo de="kanban" tam={76} className="shrink-0 max-sm:w-14" /><div className="min-w-0">
              <p className="bb-mono text-xs text-ink-soft">
                {board.project?.code ? `${board.project.code} · ` : ''}{board.project?.clientName?.replace(/^DEMO - /, '')}
              </p>
              <h1 className="bb-titulo break-words">{board.project?.name?.replace(/^DEMO - /, '')}</h1>
            </div></div>

            {board.actionError && (
              <div className="mb-3 bg-paper border border-rust/40 rounded-card px-3 py-2 flex items-start gap-2" role="alert">
                <p className="bb-body text-sm text-rust flex-1">{board.actionError}</p>
                <button onClick={board.clearActionError} className="bb-touch text-ink-soft" aria-label="Cerrar aviso">✕</button>
              </div>
            )}

            <KanbanToolbar
              sprints={board.sprints}
              filter={filter}
              onFilterChange={setFilter}
              onNewTask={() => setTaskModal({ mode: 'new', status: TASK_STATUS.BACKLOG })}
              onNewSprint={() => setShowSprintModal(true)}
              canManage={!isCollaborator}
            />

            <KanbanBoard
              tasks={visibleTasks}
              specialists={board.specialists}
              sprints={board.sprints}
              onOpenTask={(task) => setTaskModal({ mode: 'edit', task })}
              onMoveTask={(id, status) => void board.moveTask(id, status)}
            />
          </>
        )}
      </div>

      {taskModal && valid && (
        <TaskFormModal
          projectId={projectId}
          task={taskModal.mode === 'edit' ? taskModal.task : null}
          defaultStatus={taskModal.mode === 'new' ? taskModal.status : taskModal.task.status}
          defaultSprintId={pickSprint(board.sprints, defaultSprintId)}
          defaultAssigneeId={pickAssignee(board.tasks, user?.specialistId ?? null, isCollaborator)}
          sprints={board.sprints}
          specialists={board.specialists}
          onSubmit={async (payload) => {
            if (taskModal.mode === 'edit') {
              const { projectId: _p, ...changes } = payload;
              void _p;
              await board.editTask(taskModal.task.id, changes);
            } else {
              await board.addTask(payload);
            }
          }}
          onDelete={taskModal.mode === 'edit' && !isCollaborator ? async () => board.removeTask(taskModal.task.id) : undefined}
          onClose={() => setTaskModal(null)}
        />
      )}

      {showSprintModal && valid && (
        <SprintFormModal
          projectId={projectId}
          sprints={board.sprints}
          onSubmit={board.addSprint}
          onClose={() => setShowSprintModal(false)}
        />
      )}
    </div>
  );
}
