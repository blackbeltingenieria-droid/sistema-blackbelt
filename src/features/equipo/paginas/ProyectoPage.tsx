// features/equipo/paginas/ProyectoPage.tsx — un proyecto: actividades, equipo, gastos y, para autorizados, costos.
import { useState } from 'react';
import { BadgeCheck, CalendarDays, Clock, Flag, Plus, Receipt } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { useAvisos, useDialogos } from '../../../components/ui/kit';
import { FormGasto } from '../../procesos/areas/FormGasto';
import { MisGastos } from '../../procesos/areas/MisGastos';
import { disponibleProyecto, estado, registrarGastoProyecto } from '../../procesos/areas/gastosDemo';
import { soles } from '../../procesos/areas/modelo';
import { costoPorTipo, costoProyecto } from '../dominio/costos';
import { avanceProyecto, horasDe, rondasDe, situacion } from '../dominio/indicadores';
import { puede, supervisaProyecto } from '../dominio/permisos';
import type { Actividad, Entrega } from '../dominio/tipos';
import { FormActividad, FormProyecto } from '../componentes/FormProyecto';
import { RegistrarAvance, RevisarEntrega, VerActividad } from '../componentes/Trabajo';
import { useGerencia } from '../componentes/useGerencia';
import { ChipActividad, ChipSituacion, Dato, dia, horas, nombreDe, Pagina, Panel, pct, plural, useGuardar, useYo } from '../componentes/comun';

export function ProyectoPage() {
  const id = Number(useParams().id); const { yo, e, hoy } = useYo(); const { gastos, movimientos, refrescar } = useGerencia(); const { guardar, ocupado, error } = useGuardar();
  const avisos = useAvisos(); const dialogo = useDialogos();
  const [ver, mostrar] = useState(0); const [registrar, abrir] = useState<number | null>(null); const [edita, editar] = useState<Actividad | 'nueva' | null>(null); const [cambia, cambiar] = useState(false); const [gasto, gastar] = useState<'nuevo' | null>(null); const [vincular, elegir] = useState(''); const [revisa, revisar] = useState<Entrega | null>(null);
  const p = e.proyectos.find((x) => x.id === id);
  if (!p) return <Pagina titulo="Proyecto no disponible"><p className="eq-panel">No existe o no lo tiene asignado. <Link className="eq-btn" to="/investigacion">Volver a proyectos</Link></p></Pagina>;
  const manda = supervisaProyecto(yo, p); const av = avanceProyecto(e, id); const costos = puede(yo, 'ver_costos') ? costoProyecto(e, id, gastos) : null;
  const lista = e.actividades.filter((a) => a.proyectoId === id).sort((a, b) => a.entrega.localeCompare(b.entrega)); const delProyecto = movimientos.filter((m) => m.procesoDemo?.proyectoId === id);
  const libres = movimientos.filter(disponibleProyecto).sort((a, b) => b.movement_date.localeCompare(a.movement_date)).slice(0, 60); const hechas = horasDe(e, (r) => lista.some((a) => a.id === r.actividadId));
  const acciones = manda && p.estado === 'activo' && puede(yo, 'asignar');
  async function estadoDe(nuevo: 'activo' | 'terminado' | 'archivado', texto: string) {
    if (await dialogo.confirmar({ titulo: texto, texto: 'Los registros, entregas y costos se conservan.', boton: 'Confirmar' })) await guardar({ tipo: 'proyecto.estado', id, estado: nuevo }, 'Proyecto actualizado.');
  }
  const total = costos?.total ?? 0;
  return <Pagina titulo={p.nombre} bajada={`${p.codigo}. Dirige ${nombreDe(e, p.responsableId)}${p.cliente ? `. ${p.cliente}` : ''}`} acciones={<>{acciones && <button type="button" className="eq-btn pri" onClick={() => editar('nueva')}><Plus size={20} aria-hidden />Asignar actividad</button>}{acciones && <button type="button" className="eq-btn" onClick={() => cambiar(true)}>Cambiar proyecto</button>}</>}>
    {error && <p role="alert" className="eq-error">{error}</p>}
    <dl className="eq-datos cifras"><Dato nombre="Situación" texto icono={Flag} tono="morado"><ChipSituacion s={situacion(e, p, hoy)} /></Dato><Dato nombre="Entrega final" texto icono={CalendarDays} tono="dorado">{dia(p.entrega)}</Dato>
      {manda && <><Dato nombre="Avance aprobado" icono={BadgeCheck} tono="verde">{pct(av.pct)}<small>{av.aprobadas} de {av.total} actividades</small></Dato><Dato nombre="Horas" icono={Clock} tono="azul">{horas(hechas)}<small>de {horas(av.den)} previstas</small></Dato></>}</dl>
    <Panel titulo={manda ? 'Actividades' : 'Mis actividades'}>{!lista.length ? <p className="eq-vacio">Todavía no hay actividades.</p> : <table className="eq-tabla"><thead><tr><th>Actividad</th><th>Responsable</th><th>Fecha</th><th className="num">Horas</th><th>Estado</th><th><span className="sr-only">Acciones</span></th></tr></thead><tbody>{lista.map((a) => { const x = rondasDe(e, a.id).at(-1); const toca = manda && puede(yo, 'revisar') && x?.estado === 'por_revisar' && x.autorId !== yo.id; return <tr key={a.id}><th scope="row">{a.titulo}<small>{a.tipo}</small></th><td data-t="Responsable">{nombreDe(e, a.asignadoId)}</td><td data-t="Fecha">{dia(a.entrega)}</td><td className="num" data-t="Horas"><span>{horasDe(e, (r) => r.actividadId === a.id)} de {a.horasEstimadas}</span></td><td data-t="Estado"><ChipActividad a={a} hoy={hoy} /></td>
      <td data-t=""><div className="eq-acciones">{toca && <button type="button" className="eq-btn" onClick={() => revisar(x)}>Revisar</button>}<button type="button" className="eq-btn liso" onClick={() => mostrar(a.id)} aria-label={`Ver ${a.titulo}`}>Ver</button></div></td></tr>; })}</tbody></table>}</Panel>
    {costos && <Panel titulo="Costo del proyecto">
      <dl className="eq-datos"><Dato nombre="Costo acumulado">{soles(total)}<small>{soles(costos.personal)} de horas y {soles(costos.gastos)} de gastos validados</small></Dato><Dato nombre="Por entregable aprobado">{costos.porEntregable === null ? 'Sin aprobados' : soles(costos.porEntregable)}<small>{plural(costos.aprobados, 'entregable', 'entregables')}</small></Dato><Dato nombre="Horas frente a lo previsto">{costos.desviacion === null ? 'Sin datos' : `${costos.desviacion > 0 ? '+' : ''}${Math.round(costos.desviacion)} %`}<small>solo actividades aprobadas</small></Dato>
        <Dato nombre="Margen">{costos.margen === null ? (costos.ingreso === null ? 'Sin ingreso' : 'Al terminar') : soles(costos.margen)}<small>{costos.ingreso !== null ? `Ingreso contratado: ${soles(costos.ingreso)}${costos.margenPct !== null ? `. ${pct(costos.margenPct)}` : ''}` : 'Registre el ingreso contratado'}</small></Dato></dl>
      {costos.porValidar > 0 && <p className="eq-nota alerta">Hay {soles(costos.porValidar)} por validar que todavía no cuentan en el costo.</p>}
      {costos.sinTarifa > 0 && <p className="eq-nota alerta">{horas(costos.sinTarifa)} no tienen costo por hora definido: el costo real es mayor.</p>}
      <details><summary>Costo por tipo de actividad</summary><table className="eq-tabla"><thead><tr><th>Tipo</th><th className="num">Horas</th><th className="num">Costo</th></tr></thead><tbody>{costoPorTipo(e, lista).map((t) => <tr key={t.tipo}><th scope="row">{t.tipo}</th><td className="num" data-t="Horas">{horas(t.horas)}</td><td className="num" data-t="Costo">{soles(t.costo)}</td></tr>)}<tr><th scope="row">Gastos validados</th><td className="num" data-t="Horas">—</td><td className="num" data-t="Costo">{soles(costos.gastos)}</td></tr><tr className="total"><th scope="row">Total</th><td className="num" data-t="Horas">{horas(costos.horas)}</td><td className="num" data-t="Costo">{soles(total)}</td></tr></tbody></table></details>
    </Panel>}
    {(puede(yo, 'registrar_gasto') || costos) && <Panel titulo="Gastos" accion={puede(yo, 'registrar_gasto') && p.estado === 'activo' && <button type="button" className="eq-btn" onClick={() => gastar('nuevo')}><Receipt size={18} aria-hidden />Registrar gasto</button>}>
      {!delProyecto.length ? <p className="eq-vacio">Sin gastos registrados.</p> : <ul className="eq-filas">{delProyecto.map((m) => <li key={m.id}><div><b>{m.detail}, {soles(m.amount)}</b><small>{dia(m.movement_date)}. Registró {nombreDe(e, m.procesoDemo!.personaId ?? null)}</small></div><span className={`eq-chip ${estado(m) === 'Validado' ? 'ok' : estado(m) === 'Anulado' ? '' : 'alerta'}`}>{estado(m)}</span></li>)}</ul>}
      {costos && p.estado === 'activo' && <details><summary>Vincular un gasto que ya está en Finanzas</summary>{!libres.length ? <p className="eq-vacio">No hay movimientos disponibles del área.</p> : <div className="eq-form"><label>Movimiento<select value={vincular} onChange={(ev) => elegir(ev.target.value)}><option value="">Seleccione</option>{libres.map((m) => <option key={m.id} value={m.id}>{soles(m.amount)}, {m.detail}, {dia(m.movement_date)}{m.operacion ? `, operación ${m.operacion}` : ''} ({m.movement_code})</option>)}</select></label><button type="button" className="eq-btn" disabled={!vincular} onClick={() => { try { registrarGastoProyecto(yo.id, p, { id: Number(vincular) }, hoy); elegir(''); refrescar(); avisos.ok('Vinculado. No se creó un gasto nuevo.'); } catch (err) { avisos.error((err as Error).message); } }}>Vincular</button></div>}</details>}
    </Panel>}
    {puede(yo, 'registrar_gasto') && <MisGastos usuario={yo.id} movimientos={delProyecto} refrescar={refrescar} />}
    {manda && <details className="eq-panel"><summary>Equipo, historial y cierre</summary>
      <p>Participan: {p.miembros.map((m) => nombreDe(e, m)).join(', ') || 'nadie todavía'}.</p>
      <ol className="eq-historial">{e.bitacora.filter((b) => b.entidad === 'proyecto' && b.entidadId === id).map((b) => <li key={b.id}>{dia(b.fecha)}: {b.accion}, {nombreDe(e, b.actorId)}. {b.detalle}</li>)}</ol>
      <div className="eq-acciones">{p.estado === 'activo' && puede(yo, 'asignar') && <button type="button" className="eq-btn" disabled={ocupado} onClick={() => void estadoDe('terminado', '¿Cerrar el proyecto?')}>Cerrar proyecto</button>}{p.estado !== 'activo' && puede(yo, 'asignar') && <button type="button" className="eq-btn" disabled={ocupado} onClick={() => void estadoDe('activo', '¿Reabrir el proyecto?')}>Reabrir</button>}{p.estado !== 'archivado' && puede(yo, 'archivar') && <button type="button" className="eq-btn liso" disabled={ocupado} onClick={() => void estadoDe('archivado', '¿Archivar el proyecto?')}>Archivar</button>}</div>
    </details>}
    {cambia && <FormProyecto proyecto={p} onCerrar={() => cambiar(false)} />}
    {edita && <FormActividad proyecto={p} actividad={edita === 'nueva' ? undefined : edita} onCerrar={() => editar(null)} />}
    {!!ver && <VerActividad id={ver} onCerrar={() => mostrar(0)} registrar={(x) => { mostrar(0); abrir(x); }} editar={(a) => { mostrar(0); editar(a); }} />}
    {registrar !== null && <RegistrarAvance inicial={registrar} onCerrar={() => abrir(null)} />}
    {revisa && <RevisarEntrega entrega={revisa} onCerrar={() => revisar(null)} />}
    {gasto && <FormGasto titulo="Registrar gasto del proyecto" deProyecto onCerrar={() => gastar(null)} guardar={(g) => { registrarGastoProyecto(yo.id, p, g, hoy); refrescar(); avisos.ok('Gasto enviado a Henry para validar.'); }} />}
  </Pagina>;
}
