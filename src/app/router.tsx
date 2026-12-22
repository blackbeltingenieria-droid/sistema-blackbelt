// app/router.tsx
import { lazy } from 'react';
import { createBrowserRouter, Navigate } from 'react-router-dom';
import { RootLayout } from './RootLayout';
import { PRESENTACION } from '../lib/demo-mode';

// Cada pantalla se descarga al abrirla.
const BudgetsAllocationPage = lazy(() => import('../features/budgets-allocation/BudgetsAllocationPage').then((m) => ({ default: m.BudgetsAllocationPage })));
const ClientsProjectsPage = lazy(() => import('../features/clients-projects/ClientsProjectsPage').then((m) => ({ default: m.ClientsProjectsPage })));
const DashboardPage = lazy(() => import('../features/dashboard-general/DashboardPage').then((m) => ({ default: m.DashboardPage })));
const MyDashboardPage = lazy(() => import('../features/dashboard-general/MyDashboardPage').then((m) => ({ default: m.MyDashboardPage })));
const KanbanHomePage = lazy(() => import('../features/kanban/KanbanHomePage').then((m) => ({ default: m.KanbanHomePage })));
const KanbanPage = lazy(() => import('../features/kanban/KanbanPage').then((m) => ({ default: m.KanbanPage })));
const MovementsPage = lazy(() => import('../features/movements/MovementsPage').then((m) => ({ default: m.MovementsPage })));
const ResultsCashPage = lazy(() => import('../features/results-cash/ResultsCashPage').then((m) => ({ default: m.ResultsCashPage })));
const UsersPage = lazy(() => import('../features/users/UsersPage').then((m) => ({ default: m.UsersPage })));
const InvestmentsPage = lazy(() => import('../features/investments/InvestmentsPage').then((m) => ({ default: m.InvestmentsPage })));
const WorkHoursPage = lazy(() => import('../features/work-hours/WorkHoursPage').then((m) => ({ default: m.WorkHoursPage })));
const LaborPage = lazy(() => import('../features/labor/LaborPage').then((m) => ({ default: m.LaborPage })));
const RecurringPage = lazy(() => import('../features/recurring/RecurringPage').then((m) => ({ default: m.RecurringPage })));
const ConsolidadoPage = lazy(() => import('../features/consolidado/ConsolidadoPage').then((m) => ({ default: m.ConsolidadoPage })));
const SedePucallpaPage = lazy(() => import('../features/sede-pucallpa/SedePucallpaPage').then((m) => ({ default: m.SedePucallpaPage })));
const ProcesosPage = lazy(() => import('../features/procesos/ProcesosPage').then((m) => ({ default: m.ProcesosPage })));
const InicioEmpresaPage = lazy(() => import('../features/dashboard-general/InicioEmpresaPage').then((m) => ({ default: m.InicioEmpresaPage })));
const InicioPage = lazy(() => import('../features/equipo/paginas/InicioPage').then((m) => ({ default: m.InicioPage })));
const InvestigacionPage = lazy(() => import('../features/equipo/paginas/InvestigacionPage').then((m) => ({ default: m.InvestigacionPage })));
const ProyectoPage = lazy(() => import('../features/equipo/paginas/ProyectoPage').then((m) => ({ default: m.ProyectoPage })));
const ColaboradoresPage = lazy(() => import('../features/equipo/paginas/ColaboradoresPage').then((m) => ({ default: m.ColaboradoresPage })));
const ColaboradorPage = lazy(() => import('../features/equipo/paginas/ColaboradorPage').then((m) => ({ default: m.ColaboradorPage })));
const NuevoColaboradorPage = lazy(() => import('../features/equipo/paginas/NuevoColaboradorPage').then((m) => ({ default: m.NuevoColaboradorPage })));
const ReunionesPage = lazy(() => import('../features/equipo/paginas/ReunionesPage').then((m) => ({ default: m.ReunionesPage })));
const AvisosPage = lazy(() => import('../features/equipo/paginas/AvisosPage').then((m) => ({ default: m.AvisosPage })));

// Pantallas de la demo completa. En producción no existen hasta aplicar su migración.
const demo = PRESENTACION ? [
  { path: 'investigacion',       element: <InvestigacionPage /> },
  { path: 'investigacion/:id',   element: <ProyectoPage /> },
  { path: 'colaboradores',       element: <ColaboradoresPage /> },
  { path: 'colaboradores/nuevo', element: <NuevoColaboradorPage /> },
  { path: 'colaboradores/:id',   element: <ColaboradorPage /> },
  { path: 'reuniones',           element: <ReunionesPage /> },
  { path: 'avisos',              element: <AvisosPage /> },
] : [];

// Las rutas se protegen por rol en RootLayout → RequireRole (ver features/auth/access.ts).
export const router = createBrowserRouter([
  {
    path: '/',
    element: <RootLayout />,
    children: [
      { index: true,                element: <Navigate to="/inicio" replace /> },
      { path: 'inicio',             element: PRESENTACION ? <InicioPage /> : <InicioEmpresaPage /> },
      { path: 'dashboard',          element: <DashboardPage /> },
      { path: 'my',                 element: <MyDashboardPage /> },
      { path: 'clients-projects',   element: <ClientsProjectsPage /> },
      { path: 'movements',          element: <MovementsPage /> },
      { path: 'finance',            element: <Navigate to="/movements" replace /> },
      { path: 'budgets',            element: <BudgetsAllocationPage /> },
      { path: 'results-cash',       element: <ResultsCashPage /> },
      { path: 'kanban',             element: <KanbanHomePage /> },
      { path: 'kanban/:projectId',  element: <KanbanPage /> },
      { path: 'users',              element: <UsersPage /> },
      { path: 'investments',        element: <InvestmentsPage /> },
      { path: 'labor',              element: <LaborPage /> },
      { path: 'recurring',          element: <RecurringPage /> },
      { path: 'work-hours',         element: <WorkHoursPage /> },
      { path: 'consolidado',        element: <ConsolidadoPage /> },
      { path: 'blackbelt-institute', element: <SedePucallpaPage /> },
      { path: 'procesos',           element: <ProcesosPage /> },
      ...demo,
      { path: '*',                  element: <Navigate to="/" replace /> },
    ],
  },
]);
