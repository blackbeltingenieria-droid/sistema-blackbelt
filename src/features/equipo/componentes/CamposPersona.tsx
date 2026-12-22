// features/equipo/componentes/CamposPersona.tsx — campos y vista previa que comparten el alta y la edición.
import { useId } from 'react';
import { estructura, grupoDe, procesosUnicos } from '../../procesos/areas/modelo';
import { NOMBRES } from '../../procesos/domain/mapa';
import type { DatosPersona } from '../dominio/operaciones';
import { accesoVigente, accionesDe, dirige, EXCLUSIVAS, esGerencia, NOMBRE_ACCION, pantallasDe, PERFILES, perfilDe, alcanzaProyecto, puede } from '../dominio/permisos';
import { TIPOS_ACTIVIDAD, type Accion, type PerfilId, type Persona } from '../dominio/tipos';
import { useYo } from './comun';

/* eslint-disable react-refresh/only-export-components -- valores iniciales del mismo formulario */
type Props = { d: DatosPersona; cambiar: (c: Partial<DatosPersona>) => void; id?: number };
const alternar = <T,>(lista: T[], x: T, si: boolean) => (si ? [...new Set([...lista, x])] : lista.filter((y) => y !== x));
export const procesosDe = (area: string) => [...new Set(procesosUnicos.filter((t) => grupoDe(t.area) === grupoDe(area)).map((t) => t.codigo))];
export const comoPersona = (d: DatosPersona, base?: Persona): Persona => ({ activo: true, guiaVista: false, version: 0, acceso: { estado: 'sin_acceso', sesion: 0 }, id: -1, ...base, ...d });

export function CamposIdentidad({ d, cambiar }: Props) {
  return <div className="eq-form">
    <label>Nombre completo<input value={d.nombre} onChange={(ev) => cambiar({ nombre: ev.target.value })} required minLength={3} maxLength={100} autoComplete="off" /></label>
    <div className="eq-dos"><label>Correo electrónico<input type="email" value={d.correo} onChange={(ev) => cambiar({ correo: ev.target.value })} required autoComplete="off" placeholder="nombre@example.com" /></label>
      <label>Teléfono (opcional)<input type="tel" value={d.telefono} onChange={(ev) => cambiar({ telefono: ev.target.value })} maxLength={20} autoComplete="off" /></label></div>
    <div className="eq-dos"><label>Fecha de incorporación<input type="date" value={d.ingreso} onChange={(ev) => cambiar({ ingreso: ev.target.value })} required /></label>
      <label>Fecha de término {d.perfil === 'temporal' ? '' : '(opcional)'}<input type="date" min={d.ingreso} value={d.fin ?? ''} onChange={(ev) => cambiar({ fin: ev.target.value || null })} required={d.perfil === 'temporal'} /></label></div>
  </div>;
}

export function CamposPuesto({ d, cambiar, id }: Props) {
  const { yo, e, hoy } = useYo(); const grupo = useId();
  const jefes = e.personas.filter((p) => p.id !== id && accesoVigente(p, hoy) && perfilDe(p.perfil).nivel > perfilDe(d.perfil).nivel);
  return <div className="eq-form">
    <fieldset><legend>Perfil de acceso</legend>{PERFILES.filter((p) => (p.id === 'gerente_general') === (d.perfil === 'gerente_general') && dirige(yo, { perfil: p.id })).map((p) => <label key={p.id} className="eq-check"><input type="radio" name={grupo} checked={d.perfil === p.id} onChange={() => cambiar({ perfil: p.id as PerfilId, supervisorId: e.personas.some((x) => x.id === d.supervisorId && perfilDe(x.perfil).nivel > p.nivel) ? d.supervisorId : null })} /><span><b>{p.nombre}</b><small>{p.descripcion}</small></span></label>)}</fieldset>
    {d.perfil === 'temporal' && !d.fin && <label>Fecha de término (obligatoria para este perfil)<input type="date" required min={d.ingreso} value="" onChange={(ev) => cambiar({ fin: ev.target.value || null })} /></label>}
    <label>Cargo<input value={d.cargo} onChange={(ev) => cambiar({ cargo: ev.target.value })} required maxLength={80} placeholder="Ej. Asistente de investigación" /></label>
    <label>Su función, en una frase<input value={d.funcion} onChange={(ev) => cambiar({ funcion: ev.target.value })} maxLength={160} placeholder="La verá al ingresar por primera vez" /></label>
    <div className="eq-dos"><label>Área<select value={grupoDe(d.area)} onChange={(ev) => cambiar({ area: ev.target.value, procesos: ev.target.value === 'U03-MET' ? ['M.02'] : [] })}>{estructura.map((g) => <option key={g.code} value={g.code}>{g.name}</option>)}</select></label>
      {d.perfil !== 'gerente_general' && <label>Supervisor<select value={d.supervisorId ?? ''} required onChange={(ev) => cambiar({ supervisorId: Number(ev.target.value) || null })}><option value="">Seleccione</option>{jefes.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}</select></label>}</div>
    <fieldset><legend>Procesos en los que participa</legend><div className="eq-opciones">{[...new Set([...procesosDe(d.area), ...d.procesos])].map((c) => <label key={c} className="eq-check"><input type="checkbox" checked={d.procesos.includes(c)} onChange={(ev) => cambiar({ procesos: alternar(d.procesos, c, ev.target.checked) })} /> {NOMBRES[c] ?? c}</label>)}</div></fieldset>
    {d.procesos.includes('M.02') && <details><summary>Limitar los tipos de actividad ({d.actividades.length || 'cualquiera'})</summary><p className="eq-suave">Si no marca ninguno, puede recibir cualquier actividad.</p><div className="eq-opciones">{TIPOS_ACTIVIDAD.map((t) => <label key={t} className="eq-check"><input type="checkbox" checked={d.actividades.includes(t)} onChange={(ev) => cambiar({ actividades: alternar(d.actividades, t, ev.target.checked) })} /> {t}</label>)}</div></details>}
  </div>;
}

export function CamposPermisos({ d, cambiar }: Props) {
  const { yo } = useYo(); const base = perfilDe(d.perfil).acciones; const tiene = accionesDe(comoPersona(d));
  const fijar = (a: Accion, si: boolean) => cambiar({ excepciones: base.includes(a) ? { ...d.excepciones, quitar: alternar(d.excepciones.quitar, a, !si) } : { ...d.excepciones, conceder: alternar(d.excepciones.conceder, a, si) } });
  if (esGerencia(d)) return <p>Gerencia tiene todos los permisos, sin excepciones.</p>;
  return <fieldset><legend>Permisos</legend><p className="eq-suave">Ya vienen marcados los del perfil «{perfilDe(d.perfil).nombre}». Cambie solo las excepciones.</p>
    <div className="eq-opciones">{(Object.keys(NOMBRE_ACCION) as Accion[]).map((a) => { const cerrado = EXCLUSIVAS.includes(a) || a === 'ver' || !puede(yo, a); return <label key={a} className="eq-check"><input type="checkbox" disabled={cerrado} checked={tiene.includes(a)} onChange={(ev) => fijar(a, ev.target.checked)} /><span>{NOMBRE_ACCION[a]}{EXCLUSIVAS.includes(a) ? <small>Exclusivo de Gerencia</small> : tiene.includes(a) !== base.includes(a) && <small>{tiene.includes(a) ? 'Excepción concedida' : 'Excepción retirada'}</small>}</span></label>; })}</div>
  </fieldset>;
}

/** Se calcula con las mismas reglas que abren las pantallas y autorizan las operaciones. */
export function VistaPrevia({ p, proyectos = [] }: { p: Persona; proyectos?: number[] }) {
  const { e } = useYo(); const suyos = e.proyectos.filter((x) => x.estado === 'activo' && (alcanzaProyecto(p, x) || proyectos.includes(x.id))); const si = accionesDe(p);
  const org = perfilDe(p.perfil).alcance === 'organizacion';
  const oculto = [!puede(p, 'ver_costos') && 'costos, remuneraciones e ingresos', !org && 'datos personales de otros', !puede(p, 'administrar') && 'administración de colaboradores', !org && 'Finanzas general', !puede(p, 'validar_gasto') && 'validación de gastos'].filter(Boolean);
  return <div className="eq-form">
    <div><h3>Pantallas de su menú</h3><div className="eq-acciones">{[...pantallasDe(p).map((x) => x.nombre), ...(org ? ['Finanzas y demás módulos'] : [])].join(', ')}.</div></div>
    <div><h3>Procesos</h3><p>{org ? 'Todos.' : p.procesos.map((c) => NOMBRES[c] ?? c).join(', ') || 'Ninguno.'}</p></div>
    <div><h3>Proyectos</h3><p>{org ? 'Todos.' : suyos.map((x) => x.nombre).join(', ') || 'Ninguno todavía.'}</p></div>
    <div><h3>Actividades</h3><p>{perfilDe(p.perfil).alcance === 'asignado' && p.perfil !== 'lectura' ? 'Solo las que tenga asignadas.' : 'Todas las de los proyectos anteriores.'} {p.actividades.length ? `Puede recibir: ${p.actividades.join(', ')}.` : ''}</p></div>
    <div><h3>Puede</h3><p>{si.map((a) => NOMBRE_ACCION[a].toLowerCase()).join(', ')}.</p></div>
    {!!oculto.length && <div><h3>No verá</h3><p>{oculto.join(', ')}.</p></div>}
  </div>;
}
