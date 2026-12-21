// features/equipo/componentes/InicioGerencia.tsx — cinco minutos por la mañana: qué decidir, cuánto se gasta y quién necesita ayuda.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { addDays } from '../../../lib/autofill';
import { soles } from '../../procesos/areas/modelo';
import { actividadesActivas, entregablesAprobados, mesDe, sinRegistro, situacion, vencida } from '../dominio/indicadores';
import { accesoVigente, puede } from '../dominio/permisos';
import { useGerencia } from './useGerencia';
import { Barra, Chip, Dato, dia, diasHasta, Hecho, horas, Pagina, Panel, pct, plazo, plural, primerNombre, useYo, nombreDe } from './comun';

interface Asunto { id: string; orden: number; titulo: string; detalle: string; boton: string; a: string }

export function InicioGerencia() {
  const { yo, e, hoy } = useYo(); const { calculo: c, error, refrescar } = useGerencia(); const [todos, verTodos] = useState(false);
  const decide = puede(yo, 'validar_gasto'); const mes = mesDe(hoy); const semana = { inicio: addDays(hoy, -7), fin: hoy };
  const activos = e.proyectos.filter((p) => p.estado === 'activo'); const atrasados = activos.filter((p) => situacion(e, p, hoy) === 'atrasado');
  const asuntos: Asunto[] = [];
  if (c?.decidir.length) asuntos.push({ id: 'gastos', orden: 1, titulo: `${plural(c.decidir.length, 'gasto', 'gastos')} por validar, ${soles(c.datos.importePorValidar)}`, detalle: decide ? c.decidir.slice(0, 3).map((m) => m.detail).join(', ') : 'Los decide Henry. Usted puede consultarlos.', boton: decide ? 'Decidir gastos' : 'Ver gastos', a: '/movements' });
  c?.areas.filter((a) => a.uso !== null && a.uso >= 85).forEach((a) => asuntos.push({ id: `pre${a.code}`, orden: a.uso! > 100 ? 1.5 : 4, titulo: `${a.nombre}: ${a.uso! > 100 ? 'superó su presupuesto' : 'presupuesto casi agotado'}`, detalle: `${soles(a.costo)} de ${soles(a.presupuesto)}, ${pct(a.uso)}`, boton: 'Ver presupuesto', a: '/budgets' }));
  atrasados.map((p) => ({ p, v: e.actividades.filter((a) => a.proyectoId === p.id && vencida(a, hoy)) })).sort((x, y) => y.v.length - x.v.length)
    .forEach(({ p, v }) => asuntos.push({ id: `p${p.id}`, orden: 2, titulo: `Proyecto atrasado: ${p.nombre}`, detalle: `${plural(v.length, 'actividad vencida', 'actividades vencidas')}. A cargo de ${nombreDe(e, p.responsableId)}`, boton: 'Ver proyecto', a: `/investigacion/${p.id}` }));
  const acuerdos = e.acuerdos.filter((a) => !a.cumplido && a.limite < hoy);
  if (acuerdos.length) asuntos.push({ id: 'acuerdos', orden: 3, titulo: plural(acuerdos.length, 'acuerdo vencido', 'acuerdos vencidos'), detalle: acuerdos.map((a) => `${primerNombre(nombreDe(e, a.responsableId))}: ${a.texto}`).slice(0, 2).join('. '), boton: 'Revisar acuerdos', a: '/reuniones#acuerdos' });
  // Antes del jueves todavía es pronto para llamar la atención por la semana en curso.
  const faltan = sinRegistro(e, new Date(hoy).getUTCDay() >= 4 ? hoy : addDays(hoy, -7));
  if (faltan.length) asuntos.push({ id: 'faltan', orden: 5, titulo: `Sin registro de trabajo: ${faltan.map((p) => primerNombre(p.nombre)).join(', ')}`, detalle: 'Tienen actividades abiertas y no anotaron horas.', boton: 'Ver colaboradores', a: '/colaboradores' });
  if (c?.sinSemana.size) asuntos.push({ id: 'semana', orden: 6, titulo: `Procesos sin registrar la semana pasada: ${[...c.sinSemana.values()].flat().length}`, detalle: [...c.sinSemana].map(([n, l]) => `${n} (${l.length})`).join(', '), boton: 'Ver procesos', a: '/procesos?vista=areas' });
  const porVencer = e.personas.filter((p) => accesoVigente(p, hoy) && p.fin && diasHasta(p.fin, hoy) <= 14);
  if (porVencer.length) asuntos.push({ id: 'fin', orden: 7, titulo: `Termina el período de ${porVencer.map((p) => p.nombre).join(', ')}`, detalle: `El ${dia(porVencer[0].fin!)}. Reasigne su trabajo pendiente o amplíe la fecha.`, boton: 'Ver colaborador', a: `/colaboradores/${porVencer[0].id}` });
  asuntos.sort((a, b) => a.orden - b.orden);
  const visibles = todos ? asuntos : asuntos.slice(0, 5);
  const variacion = c && c.anterior ? (100 * (c.total - c.anterior)) / c.anterior : null;
  const equipo = e.personas.filter((p) => accesoVigente(p, hoy) && actividadesActivas(e).some((a) => a.asignadoId === p.id));

  return <Pagina titulo={`Hola, ${primerNombre(yo.nombre)}`} bajada={`Resumen al ${dia(hoy)}`}>
    {error && <p role="alert" className="eq-error">{error} <button type="button" className="eq-btn" onClick={refrescar}>Reintentar</button></p>}
    <Panel titulo={asuntos.length ? `Requiere su atención: ${asuntos.length}` : 'Requiere su atención'}>
      {!c ? <p className="eq-vacio">Calculando…</p> : !asuntos.length ? <Hecho>No hay decisiones pendientes.</Hecho> : <>
        <ul className="eq-filas">{visibles.map((x, i) => <li key={x.id}><div><b>{x.titulo}</b><small>{x.detalle}</small></div><Link className={`eq-btn ${i === 0 ? 'pri' : ''}`} to={x.a}>{x.boton}</Link></li>)}</ul>
        {asuntos.length > 5 && <button type="button" className="eq-btn liso" onClick={() => verTodos(!todos)}>{todos ? 'Ver menos' : `Ver ${asuntos.length - 5} más`}</button>}
      </>}
    </Panel>
    {c && <>
      <dl className="eq-datos eq-panel">
        <Dato nombre="Costo validado del mes">{soles(c.total)}<small>{variacion === null ? 'Sin mes anterior para comparar' : `${variacion >= 0 ? '+' : '−'}${Math.abs(Math.round(variacion))} % frente al mes anterior a la misma fecha`}</small></Dato>
        <Dato nombre="Presupuesto usado">{c.uso === null ? 'Sin presupuesto' : pct(c.uso)}<small>{c.uso === null ? 'Defínalo en Presupuesto' : `de ${soles(c.presupuesto)}`}</small></Dato>
        <Dato nombre="Proyectos en plazo">{activos.length - atrasados.length} de {activos.length}<small>{plural(atrasados.length, 'atrasado', 'atrasados')}</small></Dato>
        <Dato nombre="Entregables aprobados">{entregablesAprobados(e, mes).length}<small>en el mes</small></Dato>
      </dl>
      <Panel titulo="Costo por área" accion={<Link className="eq-btn liso" to="/procesos?vista=areas">Ver procesos de cada área</Link>}>
        <table className="eq-tabla"><thead><tr><th>Área</th><th className="num">Costo validado</th><th className="num">Mes anterior, al mismo día</th><th>Presupuesto usado</th><th className="num">Metas cumplidas</th></tr></thead><tbody>
          {[...c.areas].sort((a, b) => b.costo - a.costo).map((a) => <tr key={a.code}><th scope="row">{a.nombre}</th><td className="num" data-t="Costo validado">{soles(a.costo)}</td><td className="num" data-t="Mes anterior">{soles(a.anterior)}</td><td data-t="Presupuesto usado"><div>{a.uso === null ? 'Sin presupuesto' : <>{pct(a.uso)}<Barra valor={a.uso} nombre={`Presupuesto usado por ${a.nombre}`} /></>}</div></td><td className="num" data-t="Metas cumplidas">{a.metas ? `${a.cumplidas} de ${a.metas}` : 'Sin metas'}</td></tr>)}
          <tr className="total"><th scope="row">Total</th><td className="num" data-t="Costo validado">{soles(c.total)}</td><td className="num" data-t="Mes anterior">{soles(c.anterior)}</td><td data-t="Presupuesto usado">{c.uso === null ? 'Sin presupuesto' : pct(c.uso)}</td><td className="num" data-t="Metas cumplidas">{c.areas.reduce((s, a) => s + a.cumplidas, 0)} de {c.areas.reduce((s, a) => s + a.metas, 0)}</td></tr>
        </tbody></table>
        <details><summary>Cómo se concilia el costo del personal</summary>
          <dl className="eq-datos"><Dato nombre="Personal pagado en Finanzas" texto>{soles(c.conciliacion.planilla)}</Dato><Dato nombre="Otros gastos en Finanzas" texto>{soles(c.conciliacion.otrosGastos)}</Dato><Dato nombre="Costo contable del mes" texto>{soles(c.conciliacion.contable)}</Dato><Dato nombre="Horas valorizadas" texto>{soles(c.conciliacion.valorizado)}</Dato></dl>
          <p className="eq-suave">Las horas valorizadas reparten el costo entre procesos y proyectos; no se suman al costo contable. {c.conciliacion.sinExplicar >= 0 ? `Hay ${soles(c.conciliacion.sinExplicar)} de personal que las horas registradas no explican.` : `Las horas valorizadas superan en ${soles(-c.conciliacion.sinExplicar)} a lo pagado: puede faltar registrar pagos o la tarifa ser referencial.`}</p>
        </details>
      </Panel>
    </>}
    <Panel titulo="Equipo de investigación, última semana" accion={<Link className="eq-btn liso" to="/investigacion">Ver proyectos</Link>}>
      <table className="eq-tabla"><thead><tr><th>Persona</th><th className="num">Horas</th><th className="num">Aprobados</th><th>Situación</th></tr></thead><tbody>{equipo.map((p) => {
        const h = e.registros.filter((r) => r.personaId === p.id && r.fecha >= semana.inicio && r.fecha <= semana.fin).reduce((s, r) => s + r.horas, 0);
        const v = actividadesActivas(e).filter((a) => a.asignadoId === p.id && vencida(a, hoy)); const o = actividadesActivas(e).filter((a) => a.asignadoId === p.id && a.estado === 'observado').length;
        return <tr key={p.id}><th scope="row"><Link to={`/colaboradores/${p.id}`}>{p.nombre}</Link></th><td className="num" data-t="Horas">{h ? horas(h) : 'Sin registro'}</td><td className="num" data-t="Aprobados">{entregablesAprobados(e, semana, p.id).length}</td>
          <td data-t="Situación">{v.length ? <Chip tono="peligro">{v.length === 1 ? `Una actividad ${plazo(v[0].entrega, hoy)}` : `${v.length} vencidas`}</Chip> : o ? <Chip tono="alerta">{plural(o, 'por corregir', 'por corregir')}</Chip> : <Chip tono="ok">Al día</Chip>}</td></tr>;
      })}</tbody></table>
      <p className="eq-suave">Más horas no significa más productividad: compare solo actividades del mismo tipo.</p>
    </Panel>
  </Pagina>;
}
