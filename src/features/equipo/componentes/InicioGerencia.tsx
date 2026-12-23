// features/equipo/componentes/InicioGerencia.tsx — de un vistazo: cuánto entra, cuánto sale, cuánto queda y qué hay que decidir.
import { equipo as EQUIPO } from '../../procesos/areas/modelo';
import { diasSinRegistrar } from '../../procesos/areas/jornadas';
import { Link } from 'react-router-dom';
import { CalendarClock, FolderClock, Handshake, PencilLine, Receipt, UserRoundX, Wallet } from 'lucide-react';
import { Anillo, Cara } from '../../../components/ui/visual';
import { addDays } from '../../../lib/autofill';
import { soles } from '../../procesos/areas/modelo';
import { resumenMensual } from '../../procesos/domain/avance';
import { objetivos } from '../../procesos/services/plan-demo';
import { actividadesActivas, sinRegistro, situacion, vencida } from '../dominio/indicadores';
import { accesoVigente } from '../dominio/permisos';
import { useGerencia } from './useGerencia';
import { Empresa, type Asunto } from './Empresa';
import { Chip, Dato, dia, diasHasta, horas, Pagina, Panel, pct, plural, primerNombre, useYo, nombreDe } from './comun';

export function InicioGerencia() {
  const { yo, e, hoy } = useYo(); const { calculo: c, areasDe, movimientos, error, refrescar } = useGerencia();
  const actual = hoy.slice(0, 7);
  const semana = { inicio: addDays(hoy, -7), fin: hoy };
  const activos = e.proyectos.filter((p) => p.estado === 'activo'); const atrasados = activos.filter((p) => situacion(e, p, hoy) === 'atrasado');

  const asuntos: Asunto[] = [];
  if (c?.decidir.length) asuntos.push({ id: 'gastos', orden: 1, icono: Receipt, titulo: plural(c.decidir.length, 'gasto por validar', 'gastos por validar'), detalle: soles(c.datos.importePorValidar), a: '/movements' });
  c?.areas.filter((a) => a.uso !== null && a.uso >= 85).forEach((a) => asuntos.push({ id: `pre${a.code}`, orden: a.uso! > 100 ? 1.5 : 4, icono: Wallet, titulo: a.nombre, detalle: `${a.uso! > 100 ? 'Pasó su presupuesto' : 'Presupuesto casi agotado'}: ${pct(a.uso)}`, a: '/budgets' }));
  atrasados.map((p) => ({ p, n: e.actividades.filter((a) => a.proyectoId === p.id && vencida(a, hoy)).length })).sort((x, y) => y.n - x.n)
    .forEach(({ p }) => asuntos.push({ id: `p${p.id}`, orden: 2, icono: FolderClock, titulo: p.nombre, detalle: 'Proyecto atrasado', a: `/investigacion/${p.id}` }));
  const acuerdos = e.acuerdos.filter((a) => !a.cumplido && a.limite < hoy);
  if (acuerdos.length) asuntos.push({ id: 'acuerdos', orden: 3, icono: Handshake, titulo: plural(acuerdos.length, 'acuerdo vencido', 'acuerdos vencidos'), detalle: [...new Set(acuerdos.map((a) => primerNombre(nombreDe(e, a.responsableId))))].join(', '), a: '/reuniones#acuerdos' });
  // Antes del jueves todavía es pronto para llamar la atención por la semana en curso.
  const faltan = sinRegistro(e, new Date(hoy).getUTCDay() >= 4 ? hoy : addDays(hoy, -7));
  if (faltan.length) asuntos.push({ id: 'faltan', orden: 5, icono: UserRoundX, titulo: 'No registraron horas', detalle: faltan.map((p) => primerNombre(p.nombre)).join(', '), a: '/colaboradores' });
  const sinDia = EQUIPO.map((p) => ({ p, n: diasSinRegistrar(p, hoy).length })).filter((x) => x.n);
  if (sinDia.length) asuntos.push({ id: 'dias', orden: 6, icono: PencilLine, titulo: 'Días sin registrar', detalle: `Últimos 7 días: ${sinDia.map(({ p, n }) => `${p} (${n})`).join(', ')}`, a: '/procesos?vista=actividades' });
  const porVencer = e.personas.filter((p) => accesoVigente(p, hoy) && p.fin && diasHasta(p.fin, hoy) <= 14);
  if (porVencer.length) asuntos.push({ id: 'fin', orden: 7, icono: CalendarClock, titulo: 'Termina su período', detalle: `${porVencer.map((p) => primerNombre(p.nombre)).join(', ')}, ${dia(porVencer[0].fin!)}`, a: `/colaboradores/${porVencer[0].id}` });
  asuntos.sort((a, b) => a.orden - b.orden);

  const equipo = e.personas.filter((p) => accesoVigente(p, hoy) && actividadesActivas(e).some((a) => a.asignadoId === p.id));
  const plan = resumenMensual(objetivos, actual);

  return <Pagina titulo={`Hola, ${primerNombre(yo.nombre)}`} bajada={dia(hoy)} acciones={asuntos.length ? <a className="eq-btn" href="#decidir">{asuntos.length} por atender</a> : undefined}>
    {error && <p role="alert" className="eq-error">{error} <button type="button" className="eq-btn" onClick={refrescar}>Reintentar</button></p>}
    {!c ? !error && <p className="eq-vacio" role="status">Calculando…</p> : <Empresa {...{ movimientos, hoy, areasDe, asuntos }}
      anillos={<nav className="em-anillos" aria-label="Avance de este mes">
        <Link to="/budgets"><Anillo valor={c.uso} nombre="Presupuesto usado" /><span><b>Presupuesto usado</b><small>{c.uso === null ? 'Sin definir' : `este mes, de ${soles(c.presupuesto)}`}</small></span></Link>
        <Link to="/procesos?vista=objetivos"><Anillo valor={plan.cumplimiento} nombre="Objetivos cumplidos">{plan.cumplidos}/{plan.total}</Anillo><span><b>Objetivos cumplidos</b><small>este mes</small></span></Link>
        <Link to="/investigacion"><Anillo valor={activos.length ? (100 * (activos.length - atrasados.length)) / activos.length : null} nombre="Proyectos a tiempo">{activos.length - atrasados.length}/{activos.length}</Anillo><span><b>Proyectos a tiempo</b><small>{plural(atrasados.length, 'atrasado', 'atrasados')}</small></span></Link>
      </nav>}
      personal={<details><summary>Costo del personal</summary>
            <dl className="eq-datos"><Dato nombre="Personal pagado" texto>{soles(c.conciliacion.planilla)}</Dato><Dato nombre="Otros gastos" texto>{soles(c.conciliacion.otrosGastos)}</Dato><Dato nombre="Total en Finanzas" texto>{soles(c.conciliacion.contable)}</Dato><Dato nombre="Horas valorizadas" texto>{soles(c.conciliacion.valorizado)}</Dato></dl>
            <p className="eq-suave">Las horas valorizadas reparten el costo entre procesos; no se suman al total.</p></details>}
      equipo={<Panel titulo="Equipo" accion={<Link className="eq-btn liso" to="/colaboradores">Ver todos</Link>}><ul className="em-equipo">{equipo.map((p) => {
          const h = e.registros.filter((r) => r.personaId === p.id && r.fecha >= semana.inicio && r.fecha <= semana.fin).reduce((s, r) => s + r.horas, 0); const suyas = actividadesActivas(e).filter((a) => a.asignadoId === p.id);
          const v = suyas.filter((a) => vencida(a, hoy)).length; const o = suyas.filter((a) => a.estado === 'observado').length;
          return <li key={p.id}><Link to={`/colaboradores/${p.id}`}><Cara nombre={p.nombre} /><span><b>{p.nombre.split(' ').slice(0, 2).join(' ')}</b><small>{h ? `${horas(h)} en 7 días` : plural(suyas.length, 'actividad', 'actividades')}</small></span>{v ? <Chip tono="peligro">{plural(v, 'vencida', 'vencidas')}</Chip> : o ? <Chip tono="alerta">{o} por corregir</Chip> : h ? <Chip tono="ok">Al día</Chip> : <Chip>Sin horas</Chip>}</Link></li>;
        })}</ul></Panel>} />}
  </Pagina>;
}
