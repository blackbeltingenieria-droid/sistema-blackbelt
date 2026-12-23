// features/equipo/componentes/MiDia.tsx — qué hacer, para cuándo, cómo registrarlo y a quién se entrega.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { periodo } from '../../procesos/domain/objetivos';
import { procesosActivos } from '../../procesos/areas/modelo';
import { cargarMes } from '../../procesos/areas/semanas';
import { NOMBRES } from '../../procesos/domain/mapa';
import { MisGastos } from '../../procesos/areas/MisGastos';
import { actividadesActivas, objetivosDe, rondasDe, situacion, type Objetivo } from '../dominio/indicadores';
import { pantallasDe, puede, supervisaProyecto } from '../dominio/permisos';
import type { Entrega } from '../dominio/tipos';
import { useMovimientos } from './useGerencia';
import { RegistrarAvance, RevisarEntrega, VerActividad } from './Trabajo';
import { Barra, ChipActividad, Chip, dia, horas, nombreDe, Pagina, Panel, pct, plazo, plural, primerNombre, puedeTrabajar, useGuardar, useYo } from './comun';

const NOMBRE_META = { entregables: 'Entregables aprobados', horas: 'Horas registradas', plazo: 'Entregas a tiempo' };
export function FilaObjetivo({ o }: { o: Objetivo }) {
  const v = (n: number | null) => (n === null ? 'Sin registro' : o.indicador === 'plazo' ? pct(n) : o.indicador === 'horas' ? horas(n) : String(n));
  const { estado, avance } = o.evaluacion;
  return <li><div><b>{NOMBRE_META[o.indicador]}, {o.periodo === 'semana' ? 'esta semana' : 'este mes'}</b><small>{v(o.valor)}{o.valor !== null && `, meta ${v(o.meta)}`}{o.valor === null && `. Meta: ${v(o.meta)}`}</small><Barra valor={avance} nombre={NOMBRE_META[o.indicador]} /></div>
    <Chip tono={estado === 'cumplida' ? 'ok' : estado === 'incumplida' ? 'peligro' : ''}>{{ cumplida: 'Cumplida', incumplida: 'No cumplida', en_curso: 'En curso', sin_registro: 'Sin registro', sin_meta: 'Sin meta' }[estado]}</Chip></li>;
}

export function MiDia() {
  const { yo, e, hoy } = useYo(); const { guardar, ocupado } = useGuardar(); const { movimientos, refrescar } = useMovimientos(yo.id);
  const [registrar, abrir] = useState<number | null>(null); const [ver, mostrar] = useState(0); const [revisa, revisar] = useState<Entrega | null>(null);
  const jefe = yo.supervisorId ? nombreDe(e, yo.supervisorId) : ''; const investiga = pantallasDe(yo).some((p) => p.ruta === '/investigacion');
  const mias = actividadesActivas(e).filter((a) => a.asignadoId === yo.id && a.estado !== 'aprobado');
  // Primero lo observado, luego lo más antiguo por fecha.
  const cola = mias.filter(puedeTrabajar).sort((a, b) => Number(b.estado === 'observado') - Number(a.estado === 'observado') || a.entrega.localeCompare(b.entrega));
  const enRevision = mias.filter((a) => !puedeTrabajar(a));
  const dirige = puede(yo, 'revisar') ? e.proyectos.filter((p) => p.estado === 'activo' && supervisaProyecto(yo, p)) : [];
  const porRevisar = e.entregas.filter((x) => x.estado === 'por_revisar' && x.autorId !== yo.id && dirige.some((p) => p.id === e.actividades.find((a) => a.id === x.actividadId)?.proyectoId)).sort((a, b) => a.fecha.localeCompare(b.fecha));
  const atrasados = dirige.filter((p) => situacion(e, p, hoy) === 'atrasado');
  // Procesos que esta persona registra una vez por semana.
  const semana = periodo(hoy, 'Semana').inicio; const hechas = cargarMes(semana.slice(0, 7)).filter((r) => r.semana === semana).map((r) => r.id);
  const semanales = procesosActivos.filter((t) => yo.id < 9100 && yo.nombre.startsWith(t.persona) && t.codigo !== 'M.02'); const faltan = semanales.filter((t) => !hechas.includes(t.id));
  const reuniones = e.reuniones.filter((r) => r.estado === 'programada' && r.dia >= hoy && r.invitados.includes(yo.id)).sort((a, b) => (a.dia + a.hora).localeCompare(b.dia + b.hora));
  const acuerdos = e.acuerdos.filter((a) => a.responsableId === yo.id && !a.cumplido).sort((a, b) => a.limite.localeCompare(b.limite));
  const metas = objetivosDe(e, yo.id, hoy, hoy); const primera = cola[0]; const proyectos = e.proyectos.filter((p) => p.estado === 'activo' && p.miembros.includes(yo.id));
  const p1 = primera && e.proyectos.find((p) => p.id === primera.proyectoId)!;

  const tarea = porRevisar.length ? <><h2>Revise {plural(porRevisar.length, 'entrega', 'entregas')}</h2>
      <p>La más antigua es «{e.actividades.find((a) => a.id === porRevisar[0].actividadId)?.titulo}», de {nombreDe(e, porRevisar[0].autorId)}, enviada el {dia(porRevisar[0].fecha)}.</p>
      <button type="button" className="eq-btn pri" onClick={() => revisar(porRevisar[0])}>Revisar entrega</button></>
    : primera ? <><ChipActividad a={primera} hoy={hoy} /><h2>{primera.titulo}</h2>
      <p>{p1!.nombre}. Para el {dia(primera.entrega)}, {plazo(primera.entrega, hoy)}. Se entrega a {nombreDe(e, p1!.responsableId)}.</p>
      {primera.estado === 'observado' && <p className="eq-nota alerta"><b>Qué debe corregir:</b> {rondasDe(e, primera.id).at(-1)?.observacion}</p>}
      <div className="eq-acciones"><button type="button" className="eq-btn pri" onClick={() => abrir(primera.id)}>{primera.estado === 'observado' ? 'Corregir y entregar' : 'Registrar avance'}</button><button type="button" className="eq-btn liso" onClick={() => mostrar(primera.id)}>Ver detalle</button></div></>
    : faltan.length ? <><h2>Registre su semana</h2><p>{faltan.length === 1 ? 'Le falta' : 'Le faltan'} {plural(faltan.length, 'proceso', 'procesos')}: {faltan.map((t) => NOMBRES[t.codigo]).join(', ')}. Toma menos de dos minutos por proceso.</p><Link className="eq-btn pri" to="/procesos?vista=areas">Registrar mi semana</Link></>
    : <><h2>Está al día</h2><p>{semanales.length ? 'Ya registró todos sus procesos de esta semana.' : `No tiene actividades por hacer. Consulte con ${jefe || 'su supervisor'} cuál es la siguiente.`}</p></>;

  const resto = porRevisar.length ? cola : cola.slice(1);
  return <Pagina titulo={`Hola, ${primerNombre(yo.nombre)}`} bajada={`Hoy es ${dia(hoy)}`} acciones={<>
      {yo.guiaVista && <button type="button" className="eq-btn liso" onClick={() => void guardar({ tipo: 'persona.guia', vista: false }, 'Guía abierta.')}>Ver guía</button>}
    </>}>
    {!yo.guiaVista && <p className="eq-intro"><b>Le damos la bienvenida a BLACKBELT.</b> {yo.funcion || `Su cargo es ${yo.cargo}.`} {jefe && `Su supervisor es ${jefe}.`} {proyectos.length ? `Participa en: ${proyectos.map((p) => p.nombre).join(', ')}.` : ''}</p>}
    <div className="eq-dos-col"><div className="eq-col">
      <section className="eq-tarea" aria-label="Lo primero">{tarea}</section>
      {!yo.guiaVista && <section className="eq-panel" aria-label="Bienvenida">
        <h2>Cómo empezar</h2>
        <ol className="eq-pasos"><li><span><b>Mire su primera tarea.</b> Aparece resaltada en esta pantalla, con su fecha y a quién se entrega.</span></li>
          <li><span><b>{investiga ? 'Registre su avance.' : 'Registre su semana.'}</b> {investiga ? 'Elija la actividad y anote las horas. Lo demás se completa solo.' : 'Anote horas y resultados de cada proceso.'}</span></li>
          <li><span><b>{investiga ? 'Al terminar, envíe su trabajo a revisión.' : 'Agregue sus gastos.'}</b> {investiga ? 'Si le piden una corrección, la verá aquí mismo.' : 'Gerencia los valida y, si observa algo, lo verá aquí mismo.'}</span></li></ol>
        <button type="button" className="eq-btn" disabled={ocupado} onClick={() => void guardar({ tipo: 'persona.guia', vista: true }, 'Puede volver a verla con «Ver guía».')}>Entendido, empezar</button>
      </section>}
      {movimientos && puede(yo, 'registrar_gasto') && <MisGastos usuario={yo.id} movimientos={movimientos} refrescar={refrescar} />}
      {porRevisar.length > 1 && <Panel titulo="También por revisar"><ul className="eq-filas">{porRevisar.slice(1, 6).map((x) => <li key={x.id}><div><b>{e.actividades.find((a) => a.id === x.actividadId)?.titulo}</b><small>{nombreDe(e, x.autorId)}, {dia(x.fecha)}{x.ronda > 1 && `. Ronda ${x.ronda}`}</small></div><button type="button" className="eq-btn" onClick={() => revisar(x)}>Revisar</button></li>)}</ul></Panel>}
      {(porRevisar.length > 0 || cola.length > 0) && faltan.length > 0 && <Panel titulo="Su registro semanal"><ul className="eq-filas"><li><div><b>{faltan.length === 1 ? 'Falta' : 'Faltan'} {plural(faltan.length, 'proceso', 'procesos')}</b><small>{faltan.map((t) => NOMBRES[t.codigo]).join(', ')}</small></div><Link className="eq-btn" to="/procesos?vista=areas">Registrar mi semana</Link></li></ul></Panel>}
      {!!resto.length && <Panel titulo="Después"><ul className="eq-filas">{resto.slice(0, 6).map((a) => <li key={a.id}><div><b>{a.titulo}</b><small>{e.proyectos.find((p) => p.id === a.proyectoId)?.nombre}. {dia(a.entrega)}, {plazo(a.entrega, hoy)}</small><ChipActividad a={a} hoy={hoy} /></div><div className="eq-acciones"><button type="button" className="eq-btn" onClick={() => abrir(a.id)}>{a.estado === 'observado' ? 'Corregir' : 'Registrar'}</button><button type="button" className="eq-btn liso" onClick={() => mostrar(a.id)} aria-label={`Ver detalle de ${a.titulo}`}>Ver</button></div></li>)}</ul>{resto.length > 6 && <Link className="eq-btn liso" to="/investigacion">Ver todas</Link>}</Panel>}
      {!!enRevision.length && <Panel titulo="Esperando revisión"><ul className="eq-filas">{enRevision.map((a) => <li key={a.id}><div><b>{a.titulo}</b><small>La revisa {nombreDe(e, e.proyectos.find((p) => p.id === a.proyectoId)!.responsableId)}</small></div><button type="button" className="eq-btn liso" onClick={() => mostrar(a.id)}>Ver</button></li>)}</ul></Panel>}
      {!!atrasados.length && <Panel titulo="Proyectos atrasados"><ul className="eq-filas">{atrasados.map((p) => <li key={p.id}><div><b>{p.nombre}</b><small>Entrega final: {dia(p.entrega)}</small></div><Link className="eq-btn" to={`/investigacion/${p.id}`}>Ver proyecto</Link></li>)}</ul></Panel>}
    </div><div className="eq-col">
      {!!metas.length && <Panel titulo="Mis metas"><ul className="eq-filas">{metas.map((o) => <FilaObjetivo key={o.indicador + o.periodo} o={o} />)}</ul></Panel>}
      {!!semanales.length && <Panel titulo="Mis procesos del mes"><ul className="eq-filas">{semanales.map((t) => { const filas = cargarMes(hoy.slice(0, 7)).filter((r) => r.id === t.id); const n = filas.reduce((s, r) => s + r.cantidad, 0); return <li key={t.id}><div><b>{NOMBRES[t.codigo]}</b><small>{filas.length ? `${n} de ${t.meta} ${t.resultado.toLowerCase()}` : 'Sin registro este mes'}</small><Barra valor={filas.length ? (100 * n) / t.meta : null} nombre={NOMBRES[t.codigo]} /></div>{n >= t.meta && <Chip tono="ok">Meta cumplida</Chip>}</li>; })}</ul></Panel>}
      <Panel titulo="Próximas reuniones">{reuniones.length ? <ul className="eq-filas">{reuniones.slice(0, 3).map((r) => <li key={r.id}><div><b>{r.asunto}</b><small>{dia(r.dia)}, {r.hora}. Convoca {nombreDe(e, r.organizadorId)}</small></div></li>)}</ul> : <p className="eq-vacio">No tiene reuniones programadas.</p>}</Panel>
      {!!acuerdos.length && <Panel titulo="Mis acuerdos"><ul className="eq-filas">{acuerdos.map((a) => <li key={a.id}><div><b>{a.texto}</b><small>Para el {dia(a.limite)}, {plazo(a.limite, hoy)}</small></div><button type="button" className="eq-btn" disabled={ocupado} onClick={() => void guardar({ tipo: 'acuerdo.cumplir', id: a.id, cumplido: true }, 'Acuerdo cumplido.')}>Marcar cumplido</button></li>)}</ul></Panel>}
    </div></div>
    {registrar !== null && <RegistrarAvance inicial={registrar} onCerrar={() => abrir(null)} />}
    {!!ver && registrar === null && <VerActividad id={ver} onCerrar={() => mostrar(0)} registrar={(id) => { mostrar(0); abrir(id); }} />}
    {revisa && <RevisarEntrega entrega={revisa} onCerrar={() => revisar(null)} />}
  </Pagina>;
}
