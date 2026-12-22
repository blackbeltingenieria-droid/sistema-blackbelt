// features/equipo/paginas/NuevoColaboradorPage.tsx — alta guiada: datos, puesto, primer trabajo, permisos y confirmación.
import { useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { addDays } from '../../../lib/autofill';
import { crearAcceso, idPorCorreo, operar } from '../datos/servicio';
import type { DatosPersona, Operacion } from '../dominio/operaciones';
import { inicioMes, lunes } from '../dominio/indicadores';
import { puede } from '../dominio/permisos';
import { AREA_INVESTIGACION, TIPOS_ACTIVIDAD } from '../dominio/tipos';
import { CamposIdentidad, CamposPermisos, CamposPuesto, comoPersona, VistaPrevia } from '../componentes/CamposPersona';
import { ClaveTemporal } from '../componentes/ClaveTemporal';
import { ErrorForm, Hecho, Pagina, useYo } from '../componentes/comun';

const PASOS = ['Datos', 'Puesto', 'Primer trabajo', 'Permisos', 'Revisar'];

export function NuevoColaboradorPage() {
  const { yo, e, hoy } = useYo(); const [paso, ir] = useState(0); const [error, fallar] = useState(''); const [ocupado, bloquear] = useState(false); const enCurso = useRef(false);
  const teddy = e.personas.find((p) => p.perfil === 'responsable_area' && p.area === AREA_INVESTIGACION && p.activo);
  const [d, poner] = useState<DatosPersona>({ nombre: '', correo: '', telefono: '', cargo: '', funcion: '', perfil: 'investigacion', area: AREA_INVESTIGACION, procesos: ['M.02'], supervisorId: teddy?.id ?? null, ingreso: hoy, fin: null, excepciones: { conceder: [], quitar: [] }, actividades: [] });
  const [proyectos, unir] = useState<number[]>([]); const [t, tarea] = useState({ proyecto: 0, titulo: '', tipo: '', entrega: '', horas: '8' });
  const [m, metas] = useState({ horas: '', semana: '', mes: '', costo: '' }); const [listo, terminar] = useState<{ id: number; clave: string; fallas: string[] } | null>(null);
  const investiga = d.perfil !== 'lectura'; const cambiar = (c: Partial<DatosPersona>) => { poner((x) => ({ ...x, ...c })); fallar(''); };
  const titulo = useRef<HTMLHeadingElement>(null);
  const mover = (n: number) => { ir(n); fallar(''); setTimeout(() => titulo.current?.focus()); };

  async function crear() {
    if (enCurso.current) return;
    enCurso.current = true; bloquear(true); fallar(''); const fallas: string[] = [];
    try {
      await operar(yo.id, { tipo: 'persona.guardar', datos: d });
      const id = idPorCorreo(yo.id, d.correo)!;
      // La cuenta ya existe: si algo de lo siguiente falla se informa y se completa desde su ficha.
      const intentar = async (que: string, op: Operacion) => { try { await operar(yo.id, op); } catch (err) { fallas.push(`${que}: ${(err as Error).message}`); } };
      for (const pid of proyectos) { const p = e.proyectos.find((x) => x.id === pid)!; const { id: _i, codigo: _c, version, estado: _e, ...datos } = p; void _i; void _c; void _e; await intentar(p.nombre, { tipo: 'proyecto.guardar', id: pid, version, datos: { ...datos, miembros: [...p.miembros, id] } }); }
      if (t.proyecto && t.titulo.trim()) await intentar('Primera actividad', { tipo: 'actividad.guardar', datos: { proyectoId: t.proyecto, titulo: t.titulo, tipo: t.tipo || TIPOS_ACTIVIDAD[0], asignadoId: id, entrega: t.entrega, horasEstimadas: Number(t.horas), entregable: true } });
      const meta = (indicador: 'horas' | 'entregables', periodo: 'semana' | 'mes', v: string) => (Number(v) ? intentar('Meta', { tipo: 'meta.fijar', personaId: id, indicador, periodo, valor: Number(v), desde: periodo === 'semana' ? lunes(hoy) : inicioMes(hoy) }) : undefined);
      await meta('horas', 'semana', m.horas); await meta('entregables', 'semana', m.semana); await meta('entregables', 'mes', m.mes);
      if (Number(m.costo)) await intentar('Costo por hora', { tipo: 'costo.fijar', personaId: id, valor: Number(m.costo), desde: d.ingreso });
      let clave = ''; try { clave = await crearAcceso(yo.id, id); } catch (err) { fallas.push(`Acceso: ${(err as Error).message}`); }
      terminar({ id, clave, fallas });
    } catch (err) { fallar((err as Error).message); }
    enCurso.current = false; bloquear(false);
  }
  function seguir(ev: FormEvent) {
    ev.preventDefault();
    if (paso === 0 && e.personas.some((p) => p.correo === d.correo.trim().toLowerCase())) return fallar('Ya existe una cuenta con ese correo.');
    if (paso === 2 && t.proyecto && !t.titulo.trim()) return fallar('Escriba qué debe hacer, o deje la actividad sin proyecto.');
    if (paso < 4) mover(paso + 1); else void crear();
  }

  if (listo) return <Pagina titulo={`${d.nombre} ya tiene su cuenta`}><section className="eq-panel"><Hecho>Colaborador creado.</Hecho>
    {listo.clave && <ClaveTemporal clave={listo.clave} correo={d.correo.trim().toLowerCase()} />}
    {!!listo.fallas.length && <div className="eq-nota alerta"><p><b>Quedó pendiente:</b></p>{listo.fallas.map((f) => <p key={f}>{f}</p>)}<p>Complételo desde su ficha.</p></div>}
    <p>En la demostración no se envía ningún correo. Para probarlo, salga e ingrese con el correo y la clave.</p>
    <div className="eq-acciones"><Link className="eq-btn pri" to={`/colaboradores/${listo.id}`}>Ver su ficha</Link><Link className="eq-btn" to="/colaboradores">Volver a la lista</Link></div></section></Pagina>;

  const activos = e.proyectos.filter((p) => p.estado === 'activo'); const elegido = activos.find((p) => p.id === t.proyecto);
  return <Pagina titulo="Nuevo colaborador" bajada={`Paso ${paso + 1} de 5`} acciones={<Link className="eq-btn liso" to="/colaboradores">Cancelar</Link>}>
    <ol className="flex flex-wrap gap-2 list-none" aria-label="Pasos">{PASOS.map((n, i) => <li key={n} aria-current={i === paso ? 'step' : undefined}><button type="button" className={`eq-btn ${i === paso ? 'pri' : 'liso'}`} disabled={i > paso} onClick={() => mover(i)}>{i + 1}. {n}</button></li>)}</ol>
    <form className="eq-panel max-w-3xl" onSubmit={seguir}>
      <h2 ref={titulo} tabIndex={-1}>{['¿Quién se incorpora?', '¿Qué hará y con quién?', '¿En qué empezará?', '¿Qué podrá hacer?', 'Esto es lo que verá'][paso]}</h2>
      {paso === 0 && <CamposIdentidad d={d} cambiar={cambiar} />}
      {paso === 1 && <CamposPuesto d={d} cambiar={cambiar} />}
      {paso === 2 && <div className="eq-form">
        {investiga ? <><fieldset><legend>Proyectos asignados</legend><div className="eq-opciones">{activos.map((p) => <label key={p.id} className="eq-check"><input type="checkbox" checked={proyectos.includes(p.id)} onChange={(ev) => { unir(ev.target.checked ? [...proyectos, p.id] : proyectos.filter((x) => x !== p.id)); if (!ev.target.checked && t.proyecto === p.id) tarea({ ...t, proyecto: 0 }); }} /> {p.nombre}</label>)}</div></fieldset>
          <label>Primera actividad, en el proyecto<select value={t.proyecto || ''} onChange={(ev) => { const id = Number(ev.target.value); const p = activos.find((x) => x.id === id); tarea({ ...t, proyecto: id, entrega: p ? (addDays(hoy, 7) > p.entrega ? p.entrega : addDays(hoy, 7)) : '' }); if (id && !proyectos.includes(id)) unir([...proyectos, id]); }}><option value="">Asignar después</option>{activos.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}</select></label>
          {elegido && <><label>Qué debe hacer<input value={t.titulo} maxLength={140} onChange={(ev) => tarea({ ...t, titulo: ev.target.value })} /></label><label>Tipo<select value={t.tipo} required onChange={(ev) => tarea({ ...t, tipo: ev.target.value })}><option value="">Seleccione</option>{(d.actividades.length ? d.actividades : TIPOS_ACTIVIDAD).map((x) => <option key={x}>{x}</option>)}</select></label>
            <div className="eq-dos"><label>Fecha de entrega<input type="date" required min={elegido.inicio} max={elegido.entrega} value={t.entrega} onChange={(ev) => tarea({ ...t, entrega: ev.target.value })} /></label><label>Horas previstas<input type="number" required min=".5" max="500" step=".5" value={t.horas} onChange={(ev) => tarea({ ...t, horas: ev.target.value })} /></label></div></>}</> : <p className="eq-suave">Este perfil solo consulta. Puede asignarle proyectos después.</p>}
        {d.perfil !== 'lectura' && <fieldset><legend>Metas (opcionales)</legend><div className="eq-dos"><label>Horas por semana<input type="number" min="1" max="60" step=".5" value={m.horas} onChange={(ev) => metas({ ...m, horas: ev.target.value })} /></label>{investiga && <><label>Entregables por semana<input type="number" min="1" max="50" value={m.semana} onChange={(ev) => metas({ ...m, semana: ev.target.value })} /></label><label>Entregables por mes<input type="number" min="1" max="100" value={m.mes} onChange={(ev) => metas({ ...m, mes: ev.target.value })} /></label></>}</div></fieldset>}
        {puede(yo, 'ver_costos') && <label>Costo por hora, S/ (opcional; solo lo ven Henry y Johann)<input type="number" min="0" max="1000" step=".01" value={m.costo} onChange={(ev) => metas({ ...m, costo: ev.target.value })} /></label>}
      </div>}
      {paso === 3 && <CamposPermisos d={d} cambiar={cambiar} />}
      {paso === 4 && <><p>{d.nombre}, {d.cargo}. Supervisa {e.personas.find((p) => p.id === d.supervisorId)?.nombre}. Correo: {d.correo}.{d.fin ? ' Tiene fecha de término.' : ''}</p>{t.titulo && <p>Primera actividad: {t.titulo}.</p>}<VistaPrevia p={comoPersona(d)} proyectos={proyectos} /></>}
      <ErrorForm>{error}</ErrorForm>
      <div className="eq-acciones">{paso > 0 && <button type="button" className="eq-btn" onClick={() => mover(paso - 1)}>Atrás</button>}<button className="eq-btn pri" disabled={ocupado}>{paso < 4 ? 'Continuar' : ocupado ? 'Creando…' : 'Crear cuenta y clave'}</button></div>
    </form>
  </Pagina>;
}
