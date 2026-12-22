// features/equipo/paginas/ColaboradorPage.tsx — ficha: trabajo, metas, permisos, acceso, retiro e historial.
import { useState } from 'react';
import { BadgeCheck, CalendarCheck, Clock, KeyRound } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { Vacio } from '../../../components/ui/visual';
import { Modal } from '../../../components/ui/kit';
import { soles } from '../../procesos/areas/modelo';
import { tarifaVigente } from '../dominio/costos';
import { actividadesActivas, entregablesAprobados, horasDe, mesDe, objetivosDe, puntualidad } from '../dominio/indicadores';
import { accesoVigente, esGerencia, motivoNoAdministra, perfilDe, puede } from '../dominio/permisos';
import type { Persona } from '../dominio/tipos';
import { CamposIdentidad, CamposPermisos, CamposPuesto, comoPersona, VistaPrevia } from '../componentes/CamposPersona';
import { GenerarClave } from '../componentes/ClaveTemporal';
import { FilaObjetivo } from '../componentes/MiDia';
import { ChipActividad, Dato, dia, ErrorForm, horas, nombreDe, Pagina, Panel, pct, plazo, plural, useGuardar, useYo } from '../componentes/comun';
import { ChipAcceso } from './ColaboradoresPage';
import { FormMetas } from './InvestigacionPage';

export function ColaboradorPage() {
  const id = Number(useParams().id); const { yo, e, hoy } = useYo(); const [abre, abrir] = useState<'' | 'datos' | 'permisos' | 'metas' | 'costo' | 'retiro'>(''); const { guardar, ocupado, error } = useGuardar();
  const p = e.personas.find((x) => x.id === id);
  if (!p) return <Pagina titulo="Colaborador no disponible"><p className="eq-panel"><Link className="eq-btn" to="/colaboradores">Volver a la lista</Link></p></Pagina>;
  const motivo = motivoNoAdministra(yo, p); const edita = !motivo; const cerrar = () => abrir('');
  const suyas = actividadesActivas(e).filter((a) => a.asignadoId === id && a.estado !== 'aprobado').sort((a, b) => a.entrega.localeCompare(b.entrega)); const mes = mesDe(hoy);
  const metas = objetivosDe(e, id, hoy, hoy); const historia = e.bitacora.filter((b) => (b.entidad === 'persona' && b.entidadId === id) || (b.entidad === 'actividad' && b.detalle.includes(p.nombre))).reverse();
  const costos = e.costos.filter((c) => c.personaId === id).sort((a, b) => b.desde.localeCompare(a.desde)); const vigenteHoy = tarifaVigente(e, id, hoy); const puntual = puntualidad(e, e.actividades.filter((a) => a.asignadoId === id), hoy);
  return <Pagina titulo={p.nombre} bajada={`${p.cargo}. ${perfilDe(p.perfil).nombre}${p.supervisorId ? `, a cargo de ${nombreDe(e, p.supervisorId)}` : ''}`} acciones={edita && <><button type="button" className="eq-btn" onClick={() => abrir('datos')}>Cambiar datos</button>{!esGerencia(p) && <button type="button" className="eq-btn" onClick={() => abrir('permisos')}>Cambiar permisos</button>}</>}>
    {motivo && <p className="eq-suave">{motivo}</p>}{error && <p role="alert" className="eq-error">{error}</p>}
    <dl className="eq-datos cifras"><Dato nombre="Acceso" texto icono={KeyRound} tono="morado"><ChipAcceso p={p} hoy={hoy} /></Dato><Dato nombre="Horas del mes" icono={Clock} tono="azul">{horas(horasDe(e, (r) => r.personaId === id && r.fecha >= mes.inicio && r.fecha <= mes.fin))}</Dato><Dato nombre="Entregables aprobados" icono={BadgeCheck} tono="verde">{entregablesAprobados(e, mes, id).length}<small>en el mes</small></Dato><Dato nombre="Entregas a tiempo" icono={CalendarCheck} tono="dorado">{pct(puntual.pct)}<small>{puntual.num} de {puntual.den}</small></Dato></dl>
    <div className="eq-dos-col"><div className="eq-col">
      <Panel titulo="Trabajo pendiente">{!suyas.length ? <Vacio de="listo" titulo="Sin actividades de proyectos abiertas." /> : <ul className="eq-filas">{suyas.map((a) => <li key={a.id}><div><b>{a.titulo}</b><small><Link to={`/investigacion/${a.proyectoId}`} className="underline">{e.proyectos.find((x) => x.id === a.proyectoId)?.nombre}</Link>. {plazo(a.entrega, hoy)}</small></div><ChipActividad a={a} hoy={hoy} /></li>)}</ul>}</Panel>
      <details className="eq-panel"><summary>Vista previa de permisos</summary><VistaPrevia p={p} /></details>
      <Panel titulo="Historial">{!historia.length ? <p className="eq-vacio">Sin cambios registrados.</p> : <ol className="eq-historial">{historia.slice(0, 30).map((b) => <li key={b.id}><b>{dia(b.fecha)}.</b> {b.accion}. {b.detalle} <small>Lo hizo {nombreDe(e, b.actorId)}</small></li>)}</ol>}</Panel>
    </div><div className="eq-col">
      <Panel titulo="Metas" accion={edita && p.activo && <button type="button" className="eq-btn" onClick={() => abrir('metas')}>Definir metas</button>}>{metas.length ? <ul className="eq-filas">{metas.map((o) => <FilaObjetivo key={o.indicador + o.periodo} o={o} />)}</ul> : <p className="eq-vacio">Sin metas individuales.</p>}</Panel>
      {puede(yo, 'ver_costos') && <Panel titulo="Costo por hora" accion={edita && <button type="button" className="eq-btn" onClick={() => abrir('costo')}>Cambiar</button>}><p>{vigenteHoy === null ? 'Sin definir: sus horas no suman al costo.' : `${soles(vigenteHoy)} por hora`}</p>{costos.length > 1 && <ul className="eq-historial">{costos.map((c) => <li key={c.desde}>{soles(c.valor)} desde el {dia(c.desde)} {c.desde.slice(0, 4)}</li>)}</ul>}<small>Solo lo ven Henry y Johann.</small></Panel>}
      <Panel titulo="Datos"><dl className="eq-form"><Dato nombre="Correo" texto>{p.correo || 'No disponible'}</Dato>{p.telefono && <Dato nombre="Teléfono" texto>{p.telefono}</Dato>}<Dato nombre="Período" texto>{dia(p.ingreso)} {p.ingreso.slice(0, 4)}{p.fin ? ` al ${dia(p.fin)} ${p.fin.slice(0, 4)}` : ', sin fecha de término'}</Dato></dl></Panel>
      {edita && <Panel titulo="Acceso">{p.activo ? <><GenerarClave key={p.id} id={p.id} correo={p.correo} texto={p.acceso.estado === 'sin_acceso' ? 'Crear acceso' : 'Restablecer clave'} />{p.acceso.estado !== 'sin_acceso' && <small>Al restablecerla se cierran sus sesiones abiertas.</small>}{p.perfil !== 'gerente_general' && <button type="button" className="eq-btn" onClick={() => abrir('retiro')}>Desactivar cuenta</button>}</> : <><p>La cuenta está desactivada. Sus registros se conservan.</p><button type="button" className="eq-btn" disabled={ocupado} onClick={() => void guardar({ tipo: 'persona.reactivar', id }, 'Cuenta reactivada. Cree una clave nueva.')}>Reactivar cuenta</button></>}</Panel>}
    </div></div>
    {(abre === 'datos' || abre === 'permisos') && <Editar p={p} que={abre} onCerrar={cerrar} />}
    {abre === 'metas' && <FormMetas persona={p} onCerrar={cerrar} />}
    {abre === 'costo' && <Costo p={p} actual={vigenteHoy} onCerrar={cerrar} />}
    {abre === 'retiro' && <Retiro p={p} onCerrar={cerrar} />}
  </Pagina>;
}

function Editar({ p, que, onCerrar }: { p: Persona; que: 'datos' | 'permisos'; onCerrar: () => void }) {
  const { guardar, ocupado, error } = useGuardar(); const { id, acceso: _a, version, activo: _b, guiaVista: _g, ...inicial } = p; void _a; void _b; void _g; const [d, poner] = useState(inicial);
  const cambiar = (c: Partial<typeof d>) => poner((x) => ({ ...x, ...c }));
  return <Modal abierto titulo={que === 'datos' ? 'Cambiar datos y puesto' : 'Cambiar permisos'} onCerrar={onCerrar} ancho="max-w-2xl"><form className="eq eq-form" onSubmit={async (ev) => { ev.preventDefault(); if (await guardar({ tipo: 'persona.guardar', id, version, datos: d }, 'Cambios guardados.')) onCerrar(); }}>
    {que === 'datos' ? <><CamposIdentidad d={d} cambiar={cambiar} /><CamposPuesto d={d} cambiar={cambiar} id={id} /></> : <><CamposPermisos d={d} cambiar={cambiar} /><details open><summary>Así quedará su acceso</summary><VistaPrevia p={comoPersona(d, p)} /></details></>}
    <ErrorForm>{error}</ErrorForm><button className="eq-btn pri" disabled={ocupado}>Guardar cambios</button>
  </form></Modal>;
}
function Costo({ p, actual, onCerrar }: { p: Persona; actual: number | null; onCerrar: () => void }) {
  const { hoy } = useYo(); const { guardar, ocupado, error } = useGuardar();
  return <Modal abierto titulo={`Costo por hora de ${p.nombre}`} onCerrar={onCerrar} ancho="max-w-lg"><form className="eq eq-form" onSubmit={async (ev) => { ev.preventDefault(); const f = new FormData(ev.currentTarget); if (await guardar({ tipo: 'costo.fijar', personaId: p.id, valor: Number(f.get('valor')), desde: String(f.get('desde')) }, 'Costo actualizado.')) onCerrar(); }}>
    <div className="eq-dos"><label>Costo por hora, S/<input name="valor" type="number" min="0" max="1000" step=".01" required defaultValue={actual ?? ''} data-autofocus /></label><label>Rige desde<input name="desde" type="date" required defaultValue={hoy} /></label></div><p className="eq-suave">Las horas anteriores a esa fecha conservan su costo.</p>
    <ErrorForm>{error}</ErrorForm><button className="eq-btn pri" disabled={ocupado}>Guardar costo</button></form></Modal>;
}
function Retiro({ p, onCerrar }: { p: Persona; onCerrar: () => void }) {
  const { e, hoy } = useYo(); const { guardar, ocupado, error } = useGuardar(); const [quien, elegir] = useState(0);
  const abiertas = actividadesActivas(e).filter((a) => a.asignadoId === p.id && a.estado !== 'aprobado'); const cargo = e.proyectos.filter((x) => x.responsableId === p.id && x.estado === 'activo'); const acuerdos = e.acuerdos.filter((a) => a.responsableId === p.id && !a.cumplido); const hay = abiertas.length + cargo.length + acuerdos.length > 0;
  const reciben = e.personas.filter((x) => x.id !== p.id && accesoVigente(x, hoy) && puede(x, 'registrar') && (!cargo.length || puede(x, 'revisar')));
  return <Modal abierto titulo={`Desactivar la cuenta de ${p.nombre}`} onCerrar={onCerrar} ancho="max-w-lg"><form className="eq eq-form" onSubmit={async (ev) => { ev.preventDefault(); if (await guardar({ tipo: 'persona.desactivar', id: p.id, reasignarA: quien || null }, 'Cuenta desactivada y trabajo transferido.')) onCerrar(); }}>
    <p>Perderá el acceso de inmediato. Se conservan sus horas, entregas y costos.</p>
    {hay && <><p className="eq-nota">Tiene {plural(abiertas.length, 'actividad pendiente', 'actividades pendientes')}{cargo.length ? `, ${plural(cargo.length, 'proyecto a su cargo', 'proyectos a su cargo')}` : ''}{acuerdos.length ? ` y ${plural(acuerdos.length, 'acuerdo', 'acuerdos')}` : ''}.</p><label>¿Quién continuará?<select required value={quien || ''} onChange={(ev) => elegir(+ev.target.value)}><option value="">Seleccione</option>{reciben.map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}</select></label></>}
    <ErrorForm>{error}</ErrorForm><button className="eq-btn pri" disabled={ocupado}>Desactivar cuenta</button></form></Modal>;
}
