// features/equipo/componentes/FormProyecto.tsx — crear o cambiar un proyecto y sus actividades.
import { useState } from 'react';
import { Modal } from '../../../components/ui/kit';
import { addDays } from '../../../lib/autofill';
import { grupoDe, procesosUnicos } from '../../procesos/areas/modelo';
import { NOMBRES } from '../../procesos/domain/mapa';
import { accesoVigente, perfilDe, puede, supervisaPersona } from '../dominio/permisos';
import { AREA_INVESTIGACION, TIPOS_ACTIVIDAD, type Actividad, type Proyecto } from '../dominio/tipos';
import { ErrorForm, useGuardar, useYo } from './comun';

export function FormProyecto({ proyecto: p, onCerrar }: { proyecto?: Proyecto; onCerrar: () => void }) {
  const { yo, e, hoy } = useYo(); const { guardar, ocupado, error } = useGuardar(); const [clave] = useState(() => crypto.randomUUID());
  const org = perfilDe(yo.perfil).alcance === 'organizacion'; const procesos = org ? Object.keys(NOMBRES) : yo.procesos;
  const [proceso, situar] = useState(p?.proceso ?? (procesos.includes('M.02') ? 'M.02' : procesos[0]));
  const areaDe = (c: string) => grupoDe(procesosUnicos.find((t) => t.codigo === c)?.area ?? AREA_INVESTIGACION);
  const responsables = e.personas.filter((x) => accesoVigente(x.id === yo.id ? yo : { ...x, ingreso: x.ingreso || hoy }, hoy) && puede(x, 'revisar') && (x.id === yo.id || x.id === p?.responsableId || supervisaPersona(yo, x)));
  const equipo = e.personas.filter((x) => (x.activo && puede(x, 'ver') && x.id !== yo.id && supervisaPersona(yo, x)) || p?.miembros.includes(x.id));
  return <Modal abierto titulo={p ? 'Cambiar proyecto' : 'Nuevo proyecto'} onCerrar={onCerrar} ancho="max-w-2xl"><form className="eq eq-form" onSubmit={async (ev) => {
    ev.preventDefault(); const f = new FormData(ev.currentTarget); const t = (k: string) => String(f.get(k) ?? '').trim();
    const ok = await guardar({ tipo: 'proyecto.guardar', clave, id: p?.id, version: p?.version, datos: { nombre: t('nombre'), area: areaDe(proceso), proceso, cliente: t('cliente'), responsableId: Number(t('responsable')), miembros: f.getAll('miembro').map(Number), inicio: t('inicio'), entrega: t('entrega'), prioridad: t('prioridad') as Proyecto['prioridad'], ingreso: t('ingreso') ? Number(t('ingreso')) : null } }, p ? 'Proyecto actualizado.' : 'Proyecto creado. Ahora agregue sus actividades.');
    if (ok) onCerrar();
  }}>
    <label>Nombre<input name="nombre" required minLength={5} maxLength={140} defaultValue={p?.nombre} data-autofocus /></label>
    {procesos.length > 1 && <label>Proceso<select value={proceso} onChange={(ev) => situar(ev.target.value)}>{procesos.map((c) => <option key={c} value={c}>{NOMBRES[c]}</option>)}</select></label>}
    <label>Cliente (solo lo ve quien supervisa)<input name="cliente" maxLength={120} defaultValue={p?.cliente} /></label>
    <div className="eq-dos"><label>Inicio<input type="date" name="inicio" required defaultValue={p?.inicio ?? hoy} /></label><label>Entrega final<input type="date" name="entrega" required defaultValue={p?.entrega ?? addDays(hoy, 60)} /></label></div>
    <div className="eq-dos"><label>Responsable<select name="responsable" required defaultValue={p?.responsableId ?? (responsables.find((x) => x.area === AREA_INVESTIGACION) ?? responsables[0])?.id}>{responsables.map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}</select></label><label>Prioridad<select name="prioridad" defaultValue={p?.prioridad ?? 'media'}><option value="alta">Alta</option><option value="media">Media</option><option value="baja">Baja</option></select></label></div>
    {puede(yo, 'ver_costos') && <label>Ingreso contratado, S/ (opcional)<input type="number" name="ingreso" min="0" step=".01" defaultValue={p?.ingreso ?? ''} /></label>}
    <fieldset><legend>Colaboradores</legend><div className="eq-opciones">{equipo.map((x) => <label key={x.id} className="eq-check"><input type="checkbox" name="miembro" value={x.id} defaultChecked={p?.miembros.includes(x.id)} /> {x.nombre}{x.activo ? '' : ' (inactivo)'}</label>)}</div></fieldset>
    <ErrorForm>{error}</ErrorForm><button className="eq-btn pri" disabled={ocupado}>{p ? 'Guardar cambios' : 'Crear proyecto'}</button>
  </form></Modal>;
}

export function FormActividad({ proyecto: p, actividad: a, onCerrar }: { proyecto: Proyecto; actividad?: Actividad; onCerrar: () => void }) {
  const { yo, e, hoy } = useYo(); const { guardar, ocupado, error } = useGuardar(); const [clave] = useState(() => crypto.randomUUID()); const [quien, elegir] = useState(a?.asignadoId ?? 0);
  const equipo = e.personas.filter((x) => (x.activo && puede(x, 'registrar') && (x.id === yo.id || supervisaPersona(yo, x))) || x.id === a?.asignadoId)
    .sort((x, y) => Number(p.miembros.includes(y.id)) - Number(p.miembros.includes(x.id)));
  const habilitadas = e.personas.find((x) => x.id === quien)?.actividades ?? []; const tipos = [...new Set([...TIPOS_ACTIVIDAD, ...e.actividades.map((x) => x.tipo), ...habilitadas])].filter((t) => !habilitadas.length || habilitadas.includes(t) || t === a?.tipo);
  const [tipo, tipear] = useState(a?.tipo ?? ''); const [otro, escribir] = useState('');
  const sugerida = addDays(hoy, 7) > p.entrega ? p.entrega : addDays(hoy, 7);
  return <Modal abierto titulo={a ? 'Cambiar actividad' : 'Nueva actividad'} onCerrar={onCerrar} ancho="max-w-lg"><form className="eq eq-form" onSubmit={async (ev) => {
    ev.preventDefault(); const f = new FormData(ev.currentTarget); const t = (k: string) => String(f.get(k) ?? '').trim();
    if (await guardar({ tipo: 'actividad.guardar', clave, id: a?.id, version: a?.version, datos: { proyectoId: p.id, tipo: tipo === '+' ? otro.trim() : tipo, titulo: t('titulo'), asignadoId: quien, entrega: t('entrega'), horasEstimadas: Number(t('horas')), entregable: f.get('entregable') === 'on' } }, a ? 'Actividad actualizada.' : 'Actividad asignada.')) onCerrar();
  }}>
    <label>Qué debe hacerse<input name="titulo" required minLength={3} maxLength={140} defaultValue={a?.titulo} data-autofocus /></label>
    <label>Quién la hace<select required value={quien || ''} onChange={(ev) => elegir(+ev.target.value)}><option value="">Seleccione</option>{equipo.map((x) => <option key={x.id} value={x.id}>{x.nombre}{p.miembros.includes(x.id) ? '' : ' (se sumará al proyecto)'}{x.activo ? '' : ' (inactivo)'}</option>)}</select></label>
    <label>Tipo<select required value={tipo} onChange={(ev) => tipear(ev.target.value)}><option value="">Seleccione</option>{tipos.map((t) => <option key={t}>{t}</option>)}{!habilitadas.length && <option value="+">Otro tipo…</option>}</select></label>
    {tipo === '+' && <label>Nombre del nuevo tipo<input required minLength={3} maxLength={60} value={otro} onChange={(ev) => escribir(ev.target.value)} /></label>}
    <div className="eq-dos"><label>Fecha de entrega<input type="date" name="entrega" required min={p.inicio} max={p.entrega} defaultValue={a?.entrega ?? sugerida} /></label><label>Horas previstas<input type="number" name="horas" required min=".5" max="500" step=".5" defaultValue={a?.horasEstimadas ?? 8} /></label></div>
    <label className="eq-check"><input type="checkbox" name="entregable" defaultChecked={a?.entregable ?? true} /> Termina con un documento que debe aprobarse</label>
    <ErrorForm>{error}</ErrorForm><button className="eq-btn pri" disabled={ocupado}>{a ? 'Guardar cambios' : 'Asignar actividad'}</button>
  </form></Modal>;
}
