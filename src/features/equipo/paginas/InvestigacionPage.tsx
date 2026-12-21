// features/equipo/paginas/InvestigacionPage.tsx — proyectos, entregas por revisar y carga del equipo.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Modal } from '../../../components/ui/kit';
import { addDays, addMonths } from '../../../lib/autofill';
import { accesoVigente, pantallasDe, perfilDe, puede, supervisaPersona, supervisaProyecto } from '../dominio/permisos';
import { actividadesActivas, avanceProyecto, carga, entregablesAprobados, inicioMes, lunes, mesDe, metaDe, primeraRevision, situacion, tiempoPorTipo } from '../dominio/indicadores';
import type { Entrega, IndicadorMeta, Persona } from '../dominio/tipos';
import { FormProyecto } from '../componentes/FormProyecto';
import { RegistrarAvance, RevisarEntrega, VerActividad } from '../componentes/Trabajo';
import { Barra, Chip, ChipActividad, ChipSituacion, Dato, dia, ErrorForm, Hecho, horas, nombreDe, Pagina, Panel, pct, plazo, plural, useGuardar, useYo } from '../componentes/comun';

export function InvestigacionPage() {
  const { yo, e } = useYo();
  const manda = puede(yo, 'revisar') && (perfilDe(yo.perfil).alcance !== 'proceso' || e.proyectos.some((p) => supervisaProyecto(yo, p)));
  return manda ? <Direccion /> : <MisProyectos />;
}

function MisProyectos() {
  const { yo, e, hoy } = useYo(); const [registrar, abrir] = useState<number | null>(null); const [ver, mostrar] = useState(0);
  const lista = [...e.proyectos].filter((p) => p.estado !== 'archivado').sort((a, b) => a.estado.localeCompare(b.estado) || a.entrega.localeCompare(b.entrega));
  return <Pagina titulo="Mis proyectos" bajada="Solo aparecen los proyectos y las actividades que tiene asignados." acciones={puede(yo, 'registrar') && <button type="button" className="eq-btn pri" onClick={() => abrir(0)}>Registrar avance</button>}>
    {!lista.length && <p className="eq-panel">Todavía no tiene proyectos asignados. Consulte con su supervisor.</p>}
    {lista.map((p) => { const suyas = e.actividades.filter((a) => a.proyectoId === p.id).sort((a, b) => a.entrega.localeCompare(b.entrega));
      return <Panel key={p.id} titulo={p.nombre} accion={<ChipSituacion s={p.estado === 'activo' ? situacion(e, p, hoy) : 'terminado'} />}>
        <p className="eq-suave">Dirige {nombreDe(e, p.responsableId)}. Entrega final: {dia(p.entrega)}.</p>
        <ul className="eq-filas">{suyas.map((a) => <li key={a.id}><div><b>{a.titulo}</b><small>{a.estado === 'aprobado' ? `Aprobada. Fecha acordada: ${dia(a.entrega)}` : `Para el ${dia(a.entrega)}, ${plazo(a.entrega, hoy)}`}</small></div><ChipActividad a={a} hoy={hoy} /><button type="button" className="eq-btn" onClick={() => mostrar(a.id)} aria-label={`Ver ${a.titulo}`}>Ver</button></li>)}</ul>
      </Panel>; })}
    {registrar !== null && <RegistrarAvance inicial={registrar || undefined} onCerrar={() => abrir(null)} />}
    {!!ver && <VerActividad id={ver} onCerrar={() => mostrar(0)} registrar={(id) => { mostrar(0); abrir(id); }} />}
  </Pagina>;
}

function Direccion() {
  const { yo, e, hoy } = useYo(); const [nuevo, crear] = useState(false); const [revisa, revisar] = useState<Entrega | null>(null); const [meta, definir] = useState<Persona | null>(null);
  const [filtro, filtrar] = useState<'activo' | 'terminado' | 'archivado'>('activo');
  const activos = e.proyectos.filter((p) => p.estado === 'activo'); const atrasados = activos.filter((p) => situacion(e, p, hoy) === 'atrasado');
  const cola = e.entregas.filter((x) => x.estado === 'por_revisar').sort((a, b) => a.fecha.localeCompare(b.fecha)); const primera = primeraRevision(e, e.actividades);
  const orden = { atrasado: 0, en_riesgo: 1, en_plazo: 2, por_iniciar: 3, terminado: 4, archivado: 5 };
  const lista = e.proyectos.filter((p) => p.estado === filtro).sort((a, b) => orden[situacion(e, a, hoy)] - orden[situacion(e, b, hoy)] || a.entrega.localeCompare(b.entrega));
  const equipo = e.personas.filter((p) => p.id !== yo.id && supervisaPersona(yo, p) && p.activo && puede(p, 'registrar') && perfilDe(p.perfil).nivel < 50);
  const tiempos = tiempoPorTipo(e); const ids = new Set(actividadesActivas(e).map((a) => a.id));
  const dificultades = e.registros.filter((r) => r.dificultad && r.fecha >= addDays(hoy, -14) && ids.has(r.actividadId)).sort((a, b) => b.fecha.localeCompare(a.fecha));
  return <Pagina titulo={pantallasDe(yo).find((x) => x.ruta === '/investigacion')!.nombre} bajada="Proyectos, entregas y equipo" acciones={<button type="button" className="eq-btn pri" onClick={() => crear(true)}>Nuevo proyecto</button>}>
    <dl className="eq-datos eq-panel"><Dato nombre="Proyectos atrasados">{atrasados.length} de {activos.length}</Dato><Dato nombre="Entregas por revisar">{cola.length}</Dato><Dato nombre="Aprobados este mes">{entregablesAprobados(e, mesDe(hoy)).length}</Dato><Dato nombre="Aprobados sin correcciones">{pct(primera.pct)}<small>{primera.num} de {primera.den} entregas decididas</small></Dato></dl>
    <Panel titulo="Por revisar">{!cola.length ? <Hecho>No hay entregas pendientes de revisión.</Hecho> : <ul className="eq-filas">{cola.map((x) => { const a = e.actividades.find((y) => y.id === x.actividadId)!; return <li key={x.id}><div><b>{a.titulo}</b><small>{e.proyectos.find((p) => p.id === a.proyectoId)?.nombre}. {nombreDe(e, x.autorId)}, {dia(x.fecha)}{x.ronda > 1 ? `. Corrección, ronda ${x.ronda}` : ''}</small></div>{x.autorId === yo.id ? <small>La revisa otra persona</small> : <button type="button" className="eq-btn" onClick={() => revisar(x)}>Revisar</button>}</li>; })}</ul>}</Panel>
    {!!dificultades.length && <Panel titulo="Dificultades informadas"><ul className="eq-filas">{dificultades.map((r) => <li key={r.id}><div><b>{r.dificultad}</b><small>{nombreDe(e, r.personaId)}, {dia(r.fecha)}. {e.actividades.find((a) => a.id === r.actividadId)?.titulo}</small></div></li>)}</ul></Panel>}
    <Panel titulo="Proyectos" accion={<label className="!flex items-center gap-2"><span className="sr-only">Mostrar proyectos</span><select value={filtro} onChange={(ev) => filtrar(ev.target.value as typeof filtro)}><option value="activo">Activos</option><option value="terminado">Terminados</option><option value="archivado">Archivados</option></select></label>}>
      {!lista.length ? <p className="eq-vacio">No hay proyectos en este grupo. Use «Nuevo proyecto» para repartir trabajo.</p> : <table className="eq-tabla"><thead><tr><th>Proyecto</th><th>Entrega</th><th>Avance aprobado</th><th>Situación</th></tr></thead><tbody>{lista.map((p) => { const av = avanceProyecto(e, p.id); return <tr key={p.id}><th scope="row"><Link to={`/investigacion/${p.id}`}>{p.nombre}</Link><small>{p.codigo}. Prioridad {p.prioridad}</small></th><td data-t="Entrega">{dia(p.entrega)}</td><td data-t="Avance aprobado"><div>{pct(av.pct)}<Barra valor={av.pct} nombre={`Avance de ${p.nombre}`} /></div></td><td data-t="Situación"><ChipSituacion s={situacion(e, p, hoy)} /></td></tr>; })}</tbody></table>}
    </Panel>
    <Panel titulo="Carga del equipo">
      {!equipo.length ? <p className="eq-vacio">No tiene colaboradores a su cargo.</p> : <table className="eq-tabla"><thead><tr><th>Persona</th><th className="num">Actividades abiertas</th><th className="num">Horas por hacer</th><th>Próximas dos semanas</th><th><span className="sr-only">Metas</span></th></tr></thead><tbody>{equipo.map((p) => { const c = carga(e, p.id, hoy); return <tr key={p.id}><th scope="row">{p.nombre}</th><td className="num" data-t="Actividades abiertas">{c.abiertas}</td><td className="num" data-t="Horas por hacer">{horas(c.pendientes)}</td>
        <td data-t="Próximas dos semanas">{!accesoVigente(p, hoy) ? <Chip>Sin acceso vigente</Chip> : !c.abiertas ? <Chip tono="alerta">Sin actividades</Chip> : c.uso === null ? <Chip>Sin meta de horas</Chip> : c.uso > 100 ? <Chip tono="peligro">Sobrecarga, {pct(c.uso)}</Chip> : <Chip tono="ok">{pct(c.uso)} de sus horas</Chip>}</td>
        <td data-t=""><button type="button" className="eq-btn liso" onClick={() => definir(p)} aria-label={`Definir metas de ${p.nombre}`}>Metas</button></td></tr>; })}</tbody></table>}
      <p className="eq-suave">Compara las horas estimadas que vencen en 14 días con la meta semanal de horas de cada persona.</p>
    </Panel>
    <details className="eq-panel"><summary>Tiempo por tipo de actividad</summary>{!tiempos.length ? <p className="eq-vacio">Se necesitan al menos tres casos aprobados del mismo tipo.</p> : <table className="eq-tabla"><thead><tr><th>Tipo</th><th className="num">Casos</th><th className="num">Promedio real</th><th className="num">Promedio previsto</th></tr></thead><tbody>{tiempos.map((t) => <tr key={t.tipo}><th scope="row">{t.tipo}</th><td className="num" data-t="Casos">{t.casos}</td><td className="num" data-t="Promedio real">{horas(Math.round(t.real * 10) / 10)}</td><td className="num" data-t="Promedio previsto">{horas(Math.round(t.estimado * 10) / 10)}</td></tr>)}</tbody></table>}</details>
    {nuevo && <FormProyecto onCerrar={() => crear(false)} />}
    {revisa && <RevisarEntrega entrega={revisa} onCerrar={() => revisar(null)} />}
    {meta && <FormMetas persona={meta} onCerrar={() => definir(null)} />}
  </Pagina>;
}

const CAMPOS: { indicador: IndicadorMeta; periodo: 'semana' | 'mes'; texto: string; max: number }[] = [
  { indicador: 'horas', periodo: 'semana', texto: 'Horas por semana', max: 60 }, { indicador: 'entregables', periodo: 'semana', texto: 'Entregables por semana', max: 50 },
  { indicador: 'entregables', periodo: 'mes', texto: 'Entregables por mes', max: 100 }, { indicador: 'plazo', periodo: 'mes', texto: 'Entregas a tiempo en el mes (%)', max: 100 },
];
export function FormMetas({ persona, onCerrar }: { persona: Persona; onCerrar: () => void }) {
  const { e, hoy } = useYo(); const { guardar, ocupado, error, avisar } = useGuardar(); const [cuando, elegir] = useState<'actual' | 'siguiente'>('actual');
  const desde = (p: 'semana' | 'mes') => (p === 'semana' ? (cuando === 'actual' ? lunes(hoy) : addDays(lunes(hoy), 7)) : (cuando === 'actual' ? inicioMes(hoy) : addMonths(inicioMes(hoy), 1)));
  return <Modal abierto titulo={`Metas de ${persona.nombre}`} onCerrar={onCerrar} ancho="max-w-lg"><form className="eq eq-form" onSubmit={async (ev) => {
    ev.preventDefault(); const f = new FormData(ev.currentTarget);
    const cambios = CAMPOS.flatMap((c) => { const v = Number(f.get(c.indicador + c.periodo)); return v && v !== metaDe(e, persona.id, c.indicador, c.periodo, desde(c.periodo))?.valor ? [{ tipo: 'meta.fijar' as const, personaId: persona.id, indicador: c.indicador, periodo: c.periodo, valor: v, desde: desde(c.periodo) }] : []; });
    if (!cambios.length) return avisar('No hay cambios por guardar.');
    if (await guardar(cambios, 'Metas guardadas. Los períodos anteriores no cambian.')) onCerrar();
  }}>
    {CAMPOS.map((c) => <label key={c.indicador + c.periodo}>{c.texto}<input name={c.indicador + c.periodo} type="number" min="1" max={c.max} step={c.indicador === 'horas' ? '.5' : '1'} placeholder="Sin meta" defaultValue={metaDe(e, persona.id, c.indicador, c.periodo, desde(c.periodo))?.valor} /></label>)}
    <fieldset><legend>Rigen desde</legend><label className="eq-check"><input type="radio" checked={cuando === 'actual'} onChange={() => elegir('actual')} /> La semana y el mes actuales</label><label className="eq-check"><input type="radio" checked={cuando === 'siguiente'} onChange={() => elegir('siguiente')} /> El siguiente período</label></fieldset>
    <ErrorForm>{error}</ErrorForm><button className="eq-btn pri" disabled={ocupado}>Guardar metas</button><small>{plural(e.metas.filter((m) => m.personaId === persona.id).length, 'meta registrada', 'metas registradas')} en su historial.</small>
  </form></Modal>;
}
