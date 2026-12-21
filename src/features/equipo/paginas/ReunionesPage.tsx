// features/equipo/paginas/ReunionesPage.tsx — agenda única con sus acuerdos.
import { useState } from 'react';
import { Modal, useDialogos } from '../../../components/ui/kit';
import { addDays } from '../../../lib/autofill';
import { estructura } from '../../procesos/areas/modelo';
import { accesoVigente, perfilDe, puede, supervisaPersona } from '../dominio/permisos';
import type { Reunion } from '../dominio/tipos';
import { Chip, dia, ErrorForm, nombreDe, Pagina, Panel, plazo, useGuardar, useYo } from '../componentes/comun';

export function ReunionesPage() {
  const { yo, e, hoy } = useYo(); const { guardar, ocupado, error } = useGuardar(); const dialogo = useDialogos();
  const [form, abrir] = useState<Reunion | 'nueva' | null>(null); const [acuerdo, acordar] = useState<Reunion | null>(null);
  const convoca = puede(yo, 'programar_reunion'); const dirige = (r: Reunion) => convoca && (r.organizadorId === yo.id || perfilDe(yo.perfil).alcance === 'organizacion');
  const orden = (a: Reunion, b: Reunion) => (a.dia + a.hora).localeCompare(b.dia + b.hora);
  const proximas = e.reuniones.filter((r) => r.estado === 'programada').sort(orden); const pasadas = e.reuniones.filter((r) => r.estado !== 'programada').sort(orden).reverse();
  const abiertos = e.acuerdos.filter((a) => !a.cumplido).sort((a, b) => a.limite.localeCompare(b.limite)); const cumplidos = e.acuerdos.filter((a) => a.cumplido);
  return <Pagina titulo="Reuniones y acuerdos" acciones={convoca && <button type="button" className="eq-btn pri" onClick={() => abrir('nueva')}>Programar reunión</button>}>
    {error && <p role="alert" className="eq-error">{error}</p>}
    <Panel titulo="Próximas">{!proximas.length ? <p className="eq-vacio">No hay reuniones programadas.</p> : <ul className="eq-filas">{proximas.map((r) => <li key={r.id}><div><b>{r.asunto}</b><small>{dia(r.dia)}, {r.hora}. Convoca {nombreDe(e, r.organizadorId)}</small><small>Asisten: {r.invitados.map((i) => nombreDe(e, i)).join(', ')}</small>{r.nota && <p>{r.nota}</p>}{r.dia < hoy && <Chip tono="alerta">Falta indicar si se realizó</Chip>}</div>
      {dirige(r) && <div className="eq-acciones">{r.dia <= hoy && <button type="button" className="eq-btn" disabled={ocupado} onClick={() => void guardar({ tipo: 'reunion.estado', id: r.id, estado: 'realizada' }, 'Reunión realizada. Ahora puede anotar los acuerdos.').then((ok) => { if (ok) acordar(r); })}>Se realizó</button>}<button type="button" className="eq-btn" onClick={() => abrir(r)}>Cambiar</button><button type="button" className="eq-btn liso" onClick={async () => { if (await dialogo.confirmar({ titulo: '¿Cancelar la reunión?', boton: 'Cancelar reunión', peligro: true })) void guardar({ tipo: 'reunion.estado', id: r.id, estado: 'cancelada' }, 'Reunión cancelada.'); }}>Cancelar</button></div>}</li>)}</ul>}</Panel>
    <Panel titulo="Acuerdos pendientes" id="acuerdos">{!abiertos.length ? <p className="eq-vacio">No hay acuerdos pendientes.</p> : <ul className="eq-filas">{abiertos.map((a) => <li key={a.id}><div><b>{a.texto}</b><small>{nombreDe(e, a.responsableId)}. {dia(a.limite)}</small><Chip tono={a.limite < hoy ? 'peligro' : ''}>{plazo(a.limite, hoy).replace(/^./, (c) => c.toUpperCase())}</Chip></div>{(a.responsableId === yo.id || perfilDe(yo.perfil).alcance === 'organizacion') && <button type="button" className="eq-btn" disabled={ocupado} onClick={() => void guardar({ tipo: 'acuerdo.cumplir', id: a.id, cumplido: true }, 'Acuerdo cumplido.')}>Marcar cumplido</button>}</li>)}</ul>}
      {!!cumplidos.length && <details><summary>Cumplidos ({cumplidos.length})</summary><ul className="eq-filas">{cumplidos.map((a) => <li key={a.id}><div>{a.texto}<small>{nombreDe(e, a.responsableId)}, {dia(a.cumplido!)}</small></div><button type="button" className="eq-btn liso" disabled={ocupado} onClick={() => void guardar({ tipo: 'acuerdo.cumplir', id: a.id, cumplido: false }, 'Acuerdo reabierto.')}>Reabrir</button></li>)}</ul></details>}</Panel>
    {!!pasadas.length && <Panel titulo="Realizadas y canceladas"><ul className="eq-filas">{pasadas.map((r) => { const suyos = e.acuerdos.filter((a) => a.reunionId === r.id); return <li key={r.id}><div><b>{r.asunto}</b><small>{dia(r.dia)}, {r.hora}. {r.estado === 'realizada' ? `${suyos.filter((a) => a.cumplido).length} de ${suyos.length} acuerdos cumplidos` : 'Cancelada'}</small>{r.nota && <p>{r.nota}</p>}</div>{r.estado === 'realizada' && dirige(r) && <button type="button" className="eq-btn" onClick={() => acordar(r)}>Anotar acuerdo</button>}</li>; })}</ul></Panel>}
    {form && <FormReunion r={form === 'nueva' ? undefined : form} onCerrar={() => abrir(null)} />}
    {acuerdo && <FormAcuerdo r={acuerdo} onCerrar={() => acordar(null)} />}
  </Pagina>;
}

function FormReunion({ r, onCerrar }: { r?: Reunion; onCerrar: () => void }) {
  const { yo, e, hoy } = useYo(); const { guardar, ocupado, error } = useGuardar(); const [clave] = useState(() => crypto.randomUUID()); const org = perfilDe(yo.perfil).alcance === 'organizacion';
  const invitables = e.personas.filter((p) => p.id !== (r?.organizadorId ?? yo.id) && p.activo && (org ? accesoVigente(p, hoy) : supervisaPersona(yo, p) || perfilDe(p.perfil).nivel >= 50));
  return <Modal abierto titulo={r ? 'Cambiar reunión' : 'Programar reunión'} onCerrar={onCerrar} ancho="max-w-lg"><form className="eq eq-form" onSubmit={async (ev) => { ev.preventDefault(); const f = new FormData(ev.currentTarget); const t = (k: string) => String(f.get(k) ?? '').trim();
    if (await guardar({ tipo: 'reunion.guardar', clave, id: r?.id, version: r?.version, datos: { asunto: t('asunto'), dia: t('dia'), hora: t('hora'), area: t('area'), proyectoId: Number(t('proyecto')) || null, invitados: f.getAll('invitado').map(Number), nota: t('nota') } }, r ? 'Reunión actualizada.' : 'Reunión programada.')) onCerrar(); }}>
    <label>Asunto<input name="asunto" required minLength={3} maxLength={120} defaultValue={r?.asunto} data-autofocus /></label>
    <div className="eq-dos"><label>Día<input type="date" name="dia" required min={hoy} defaultValue={r?.dia ?? addDays(hoy, 1)} /></label><label>Hora<input type="time" name="hora" required defaultValue={r?.hora ?? '09:00'} /></label></div>
    <fieldset><legend>Quiénes asisten</legend><div className="eq-opciones">{invitables.map((p) => <label key={p.id} className="eq-check"><input type="checkbox" name="invitado" value={p.id} defaultChecked={r?.invitados.includes(p.id)} /> {p.nombre}</label>)}</div></fieldset>
    <div className="eq-dos"><label>Área<select name="area" defaultValue={r?.area ?? yo.area}>{estructura.map((g) => <option key={g.code} value={g.code}>{g.name}</option>)}</select></label><label>Proyecto (opcional)<select name="proyecto" defaultValue={r?.proyectoId ?? ''}><option value="">Ninguno</option>{e.proyectos.filter((p) => p.estado === 'activo').map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}</select></label></div>
    <label>Qué se tratará (opcional)<textarea name="nota" rows={2} maxLength={400} defaultValue={r?.nota} /></label>
    <ErrorForm>{error}</ErrorForm><button className="eq-btn pri" disabled={ocupado}>{r ? 'Guardar cambios' : 'Programar'}</button>
  </form></Modal>;
}

function FormAcuerdo({ r, onCerrar }: { r: Reunion; onCerrar: () => void }) {
  const { e, hoy } = useYo(); const { guardar, ocupado, error } = useGuardar(); const [n, otra] = useState(0);
  return <Modal abierto titulo={`Acuerdos de «${r.asunto}»`} onCerrar={onCerrar} ancho="max-w-lg"><form key={n} className="eq eq-form" onSubmit={async (ev) => { ev.preventDefault(); const f = new FormData(ev.currentTarget);
    if (await guardar({ tipo: 'acuerdo.crear', datos: { reunionId: r.id, texto: String(f.get('texto')), responsableId: Number(f.get('quien')), limite: String(f.get('limite')) } }, 'Acuerdo guardado.')) otra(n + 1); }}>
    {!!n && <p className="eq-nota ok">Guardado. Puede anotar otro o cerrar.</p>}
    <label>Qué se acordó<textarea name="texto" rows={2} required minLength={5} maxLength={300} data-autofocus /></label>
    <div className="eq-dos"><label>Responsable<select name="quien" required defaultValue=""><option value="">Seleccione</option>{r.invitados.map((i) => <option key={i} value={i}>{nombreDe(e, i)}</option>)}</select></label><label>Para cuándo<input type="date" name="limite" required min={hoy} defaultValue={addDays(hoy, 7)} /></label></div>
    <ErrorForm>{error}</ErrorForm><div className="eq-acciones"><button className="eq-btn pri" disabled={ocupado}>Guardar acuerdo</button><button type="button" className="eq-btn" onClick={onCerrar}>Cerrar</button></div>
  </form></Modal>;
}
