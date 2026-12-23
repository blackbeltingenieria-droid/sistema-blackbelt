// features/dashboard-general/InicioEmpresaPage.tsx — primera pantalla de Administración en producción. Usa solo datos registrados.
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Copy, FileClock, PencilLine, Receipt, Wallet } from 'lucide-react';
import { Anillo } from '../../components/ui/visual';
import { addDays, todayIso } from '../../lib/autofill';
import { isSupabaseConfigured } from '../../lib/supabase';
import type { DbBudget } from '../../types/database';
import { useAuth } from '../auth/hooks/useAuth';
import { getBudgets } from '../budgets-allocation/services/budget-service';
import { getAreas } from '../catalogs/services/catalog-service';
import type { Area } from '../catalogs/types';
import { Empresa, type Asunto } from '../equipo/componentes/Empresa';
import { dia, diasHasta, Pagina, pct, plural, primerNombre } from '../equipo/componentes/comun';
import { gruposIguales } from '../movements/domain/operaciones';
import { getMovementRows } from '../movements/services/movement-service';
import type { MovementRow } from '../movements/types';
import { estructura, finanzas, grupoDe, procesosActivos, soles, type Registro } from '../procesos/areas/modelo';
import { consultar, identificar } from '../procesos/areas/remoto';
import { resumenMensual } from '../procesos/domain/avance';
import { periodo } from '../procesos/domain/objetivos';
import { cargarPlan, objetivos } from '../procesos/services/plan-demo';

interface Datos { movimientos: MovementRow[]; presupuestos: DbBudget[]; areas: Area[]; semanas: Registro[] | null; plan: { cumplidos: number; total: number; cumplimiento: number | null } | null; faltaProcesos: boolean }

export function InicioEmpresaPage() {
  const { user } = useAuth(); const hoy = todayIso(); const actual = hoy.slice(0, 7); const [d, poner] = useState<Datos | null>(null); const [error, fallar] = useState(''); const [v, subir] = useState(0);
  // Se piden solo las semanas ya terminadas: la actual todavía se puede completar.
  const pasada = addDays(periodo(hoy, 'Semana').inicio, -7); const id = user?.id ?? 0;
  useEffect(() => {
    let vive = true; const persona = isSupabaseConfigured() ? identificar(id) : undefined;
    // Procesos se lee aparte: si no responde, las cifras de Finanzas se muestran igual.
    const procesos = persona ? Promise.all([consultar(pasada.slice(0, 7), persona, true).then((p) => p.semanas), cargarPlan(id).then(() => resumenMensual(objetivos, actual))]).catch(() => 'falla' as const) : Promise.resolve(null);
    Promise.all([getMovementRows(), getBudgets(), getAreas(), procesos]).then(([movimientos, presupuestos, areas, p]) => {
      if (vive) { poner({ movimientos, presupuestos, areas, semanas: Array.isArray(p) ? p[0] : null, plan: Array.isArray(p) ? p[1] : null, faltaProcesos: p === 'falla' }); fallar(''); }
    }).catch(() => { if (vive) fallar('No se pudieron leer los datos de la empresa.'); });
    return () => { vive = false; };
  }, [id, pasada, actual, v]);
  const areasDe = useCallback((mes: string) => estructura.map((g) => {
    const f = finanzas(mes, (d?.areas ?? []).filter((a) => grupoDe(a.code) === g.code).map((a) => a.id), d?.movimientos ?? [], d?.presupuestos ?? []);
    return { code: g.code, nombre: g.name, costo: f.costo, uso: f.uso, presupuesto: f.presupuesto };
  }), [d]);

  const asuntos: Asunto[] = []; const areas = areasDe(actual);
  if (d) {
    const porValidar = d.movimientos.filter((m) => m.status === 'BORRADOR'); const deProcesos = porValidar.filter((m) => m.vinculo && !m.vinculo.observacion); const otros = porValidar.filter((m) => !m.vinculo);
    if (deProcesos.length) asuntos.push({ id: 'gastos', orden: 1, icono: Receipt, titulo: plural(deProcesos.length, 'gasto por validar', 'gastos por validar'), detalle: soles(deProcesos.reduce((s, m) => s + m.amount, 0)), a: '/movements' });
    const ultimo = d.movimientos.reduce((f, m) => (m.movement_date > f && m.movement_date <= hoy ? m.movement_date : f), '');
    if (ultimo && diasHasta(ultimo, hoy) < -7) asuntos.push({ id: 'atraso', orden: 1.2, icono: FileClock, titulo: `${-diasHasta(ultimo, hoy)} días sin registros`, detalle: `El último ingreso o gasto es del ${dia(ultimo)}`, a: '/movements' });
    if (otros.length) asuntos.push({ id: 'borradores', orden: 2, icono: PencilLine, titulo: plural(otros.length, 'registro en borrador', 'registros en borrador'), detalle: 'No cuentan hasta validarlos', a: '/movements' });
    const iguales = gruposIguales(d.movimientos).filter((g) => g.some((m) => m.status === 'BORRADOR' && !m.justificacion));
    if (iguales.length) asuntos.push({ id: 'iguales', orden: 2.5, icono: Copy, titulo: plural(iguales.length, 'posible gasto repetido', 'posibles gastos repetidos'), detalle: 'Revise si son pagos distintos', a: '/movements' });
    areas.filter((a) => a.uso !== null && a.uso >= 85).forEach((a) => asuntos.push({ id: `pre${a.code}`, orden: a.uso! > 100 ? 1.5 : 4, icono: Wallet, titulo: a.nombre, detalle: `${a.uso! > 100 ? 'Pasó su presupuesto' : 'Presupuesto casi agotado'}: ${pct(a.uso)}`, a: '/budgets' }));
    if (d.semanas) {
      const faltan = new Map<string, number>(); const hechas = d.semanas.filter((r) => r.semana === pasada).map((r) => r.id);
      procesosActivos.filter((t) => !hechas.includes(t.id)).forEach((t) => faltan.set(t.persona, (faltan.get(t.persona) ?? 0) + 1));
      if (faltan.size) asuntos.push({ id: 'semana', orden: 5, icono: PencilLine, titulo: 'Semana pasada sin registrar', detalle: [...faltan].map(([n, c]) => `${n} (${c})`).join(', '), a: '/procesos?vista=actividades' });
    }
    asuntos.sort((a, b) => a.orden - b.orden);
  }
  const presupuesto = areas.reduce((s, a) => s + a.presupuesto, 0); const uso = presupuesto ? (100 * areas.reduce((s, a) => s + a.costo, 0)) / presupuesto : null;

  return <Pagina titulo={`Hola, ${primerNombre((user?.fullName ?? '').replace(/^DEMO - /, ''))}`} bajada={dia(hoy)} acciones={asuntos.length ? <a className="eq-btn" href="#decidir">{asuntos.length} por atender</a> : undefined}>
    {error && <p role="alert" className="eq-error">{error} <button type="button" className="eq-btn" onClick={() => subir(v + 1)}>Reintentar</button></p>}
    {d?.faltaProcesos && <p role="status" className="eq-nota">No se pudo leer Procesos. Las cifras de dinero están completas. <button type="button" className="eq-btn" onClick={() => subir(v + 1)}>Reintentar</button></p>}
    {!d ? !error && <p className="eq-vacio" role="status">Calculando…</p> : <Empresa {...{ movimientos: d.movimientos, hoy, areasDe, asuntos }} anillos={<nav className="em-anillos" aria-label="Avance de este mes">
      <Link to="/budgets"><Anillo valor={uso} nombre="Presupuesto usado" /><span><b>Presupuesto usado</b><small>{uso === null ? 'Sin definir' : `este mes, de ${soles(presupuesto)}`}</small></span></Link>
      {d.plan && <Link to="/procesos?vista=objetivos"><Anillo valor={d.plan.cumplimiento} nombre="Objetivos cumplidos">{d.plan.cumplidos}/{d.plan.total}</Anillo><span><b>Objetivos cumplidos</b><small>este mes</small></span></Link>}
    </nav>} />}
  </Pagina>;
}
