// features/equipo/componentes/Trabajo.tsx — registrar, entregar, corregir y revisar actividades.
import { useState, type FormEvent } from 'react';
import { Modal } from '../../../components/ui/kit';
import { esEnlaceSeguro } from '../dominio/operaciones';
import { rondasDe } from '../dominio/indicadores';
import { puede, supervisaProyecto } from '../dominio/permisos';
import type { Actividad, Entrega, RegistroHoras } from '../dominio/tipos';
import { ChipActividad, Chip, dia, ErrorForm, horas, nombreDe, plazo, puedeTrabajar, useGuardar, useYo } from './comun';

/** Un solo formulario: horas y, si terminó, el entregable. Fecha, persona, proyecto y área se completan solos. */
export function RegistrarAvance({ inicial, onCerrar }: { inicial?: number; onCerrar: () => void }) {
  const { yo, e, hoy } = useYo(); const { guardar, ocupado, error, avisar } = useGuardar();
  const activos = new Set(e.proyectos.filter((p) => p.estado === 'activo').map((p) => p.id));
  const mias = e.actividades.filter((a) => a.asignadoId === yo.id && activos.has(a.proyectoId) && a.estado !== 'aprobado').sort((a, b) => a.entrega.localeCompare(b.entrega));
  const [id, elegir] = useState(inicial ?? mias.find(puedeTrabajar)?.id ?? 0);
  const a = mias.find((x) => x.id === id);
  const [termino, marcar] = useState(false);
  const [horasListas, marcarHoras] = useState(false);
  const [archivo, adjuntar] = useState('');
  const [clave] = useState(() => crypto.randomUUID());
  const observacion = a?.estado === 'observado' ? rondasDe(e, a.id).at(-1)?.observacion : '';

  async function enviar(ev: FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    const f = new FormData(ev.currentTarget); const texto = (k: string) => String(f.get(k) ?? '').trim();
    const n = Number(texto('horas') || 0);
    if (!a) return avisar('Elija la actividad.');
    if (!horasListas && !n && !termino) return avisar('Anote las horas que trabajó.');
    if (termino && a.entregable && !texto('enlace') && !archivo) return avisar('Pegue el enlace o adjunte el archivo que va a entregar.');
    if (texto('enlace') && !esEnlaceSeguro(texto('enlace'))) return avisar('El enlace debe empezar con https://');
    if (!horasListas && n) {
      if (!(await guardar({ tipo: 'registro.guardar', clave: `${clave}-h`, actividadId: a.id, fecha: texto('fecha') || hoy, horas: n, nota: texto('nota'), dificultad: texto('dificultad') }, termino ? 'Horas guardadas.' : 'Avance guardado. Sus indicadores ya se actualizaron.'))) return;
      marcarHoras(true);
    }
    if (termino && !(await guardar({ tipo: 'entrega.enviar', clave: `${clave}-e`, actividadId: a.id, enlace: texto('enlace'), archivo, nota: texto('nota') }, `Enviado a revisión. Lo verá ${nombreDe(e, e.proyectos.find((p) => p.id === a.proyectoId)?.responsableId ?? null)}.`))) return;
    onCerrar();
  }
  return <Modal abierto titulo={observacion ? 'Corregir y volver a entregar' : 'Registrar avance'} onCerrar={onCerrar} ancho="max-w-lg">
    {!mias.length ? <p className="eq">No tiene actividades abiertas. Pida a su supervisor que le asigne una.</p> : <form className="eq eq-form" onSubmit={enviar} noValidate>
      <label>Actividad<select value={id} disabled={horasListas} onChange={(ev) => { elegir(+ev.target.value); marcar(false); }}>{mias.map((x) => <option key={x.id} value={x.id}>{x.titulo} ({e.proyectos.find((p) => p.id === x.proyectoId)?.nombre})</option>)}</select></label>
      {observacion && <p className="eq-nota alerta"><b>Qué debe corregir:</b> {observacion}</p>}
      {horasListas ? <p className="eq-nota ok">Sus horas ya quedaron guardadas. Falta enviar la entrega.</p> : <div className="eq-dos">
        <label>Horas trabajadas<input name="horas" type="number" inputMode="decimal" min=".25" max="16" step=".25" placeholder="Ej. 4" data-autofocus /></label>
        <label>Día<input name="fecha" type="date" max={hoy} defaultValue={hoy} /></label>
      </div>}
      {a && (puedeTrabajar(a) ? <fieldset><legend>¿Cómo quedó?</legend>
        <label className="eq-check"><input type="radio" name="estado" checked={!termino} onChange={() => marcar(false)} /> Sigo trabajando en ella</label>
        <label className="eq-check"><input type="radio" name="estado" checked={termino} onChange={() => marcar(true)} /> {observacion ? 'Ya corregí: enviar a revisión' : 'Terminé: enviar a revisión'}</label>
      </fieldset> : <p className="eq-nota">Esta actividad ya está en revisión. Puede anotar horas adicionales.</p>)}
      {termino && a && <div className="eq-form">
        <label>Enlace del trabajo {a.entregable ? '' : '(opcional)'}<input name="enlace" type="url" inputMode="url" placeholder="https://" /></label>
        <label>O adjunte el archivo<input type="file" accept=".pdf,.doc,.docx,.xls,.xlsx,.jpg,.jpeg,.png" onChange={(ev) => { const x = ev.target.files?.[0]; if (x && x.size > 10_000_000) { avisar('El archivo supera los 10 MB. Comparta un enlace.'); ev.target.value = ''; } else { adjuntar(x?.name ?? ''); avisar(''); } }} /></label>
        {archivo && <small>En la demo se guarda solo el nombre del archivo: {archivo}</small>}
      </div>}
      <label>Nota (opcional)<textarea name="nota" rows={2} maxLength={500} placeholder="Qué avanzó o qué debe saber quien revisa" /></label>
      <details><summary>Tuve una dificultad</summary><label>¿Qué le impide avanzar?<textarea name="dificultad" rows={2} maxLength={500} /></label></details>
      <ErrorForm>{error}</ErrorForm>
      <button className="eq-btn pri" disabled={ocupado}>{ocupado ? 'Guardando…' : termino ? 'Enviar a revisión' : 'Guardar avance'}</button>
    </form>}
  </Modal>;
}

export function RevisarEntrega({ entrega, onCerrar }: { entrega: Entrega; onCerrar: () => void }) {
  const { e, hoy } = useYo(); const { guardar, ocupado, error, avisar } = useGuardar(); const [texto, escribir] = useState('');
  const a = e.actividades.find((x) => x.id === entrega.actividadId)!; const p = e.proyectos.find((x) => x.id === a.proyectoId)!;
  const previas = rondasDe(e, a.id).filter((x) => x.id !== entrega.id);
  async function decidir(aprobar: boolean) {
    if (!aprobar && texto.trim().length < 5) return avisar('Explique qué debe corregirse.');
    if (await guardar({ tipo: 'entrega.revisar', id: entrega.id, aprobar, observacion: texto }, aprobar ? 'Aprobado. Ya cuenta como resultado.' : 'Observación enviada.')) onCerrar();
  }
  return <Modal abierto titulo="Revisar entrega" onCerrar={onCerrar} ancho="max-w-lg"><div className="eq eq-form">
    <div><h3>{a.titulo}</h3><small>{p.nombre}. Entregó {nombreDe(e, entrega.autorId)} el {dia(entrega.fecha)}; la actividad {plazo(a.entrega, hoy)}.</small></div>
    {entrega.enlace ? <a className="eq-btn" href={entrega.enlace} target="_blank" rel="noopener noreferrer">Abrir el trabajo entregado</a> : entrega.archivo ? <p>Archivo: {entrega.archivo}</p> : <p>Actividad sin documento.</p>}
    {entrega.nota && <p className="eq-nota">{entrega.nota}</p>}
    {previas.map((x) => <p key={x.id} className="eq-suave">Ronda {x.ronda}: {x.observacion || 'sin observación'}</p>)}
    <label>Qué debe corregirse (solo si observa)<textarea rows={3} maxLength={500} value={texto} onChange={(ev) => { escribir(ev.target.value); avisar(''); }} /></label>
    <ErrorForm>{error}</ErrorForm>
    <div className="eq-acciones"><button type="button" className="eq-btn pri" disabled={ocupado} onClick={() => void decidir(true)}>Aprobar</button><button type="button" className="eq-btn" disabled={ocupado} onClick={() => void decidir(false)}>Pedir corrección</button></div>
  </div></Modal>;
}

function CorregirRegistro({ r, onCerrar }: { r: RegistroHoras; onCerrar: () => void }) {
  const { hoy } = useYo(); const { guardar, ocupado, error } = useGuardar();
  return <form className="eq-form" onSubmit={async (ev) => {
    ev.preventDefault(); const f = new FormData(ev.currentTarget);
    if (await guardar({ tipo: 'registro.guardar', id: r.id, version: r.version, actividadId: r.actividadId, fecha: String(f.get('fecha')), horas: Number(f.get('horas')), nota: String(f.get('nota')), dificultad: r.dificultad }, 'Registro corregido.')) onCerrar();
  }}>
    <div className="eq-dos"><label>Horas<input name="horas" type="number" min=".25" max="16" step=".25" required defaultValue={r.horas} /></label><label>Día<input name="fecha" type="date" max={hoy} required defaultValue={r.fecha} /></label></div>
    <label>Nota<input name="nota" maxLength={500} defaultValue={r.nota} /></label>
    <ErrorForm>{error}</ErrorForm>
    <div className="eq-acciones"><button className="eq-btn pri" disabled={ocupado}>Guardar corrección</button><button type="button" className="eq-btn liso" onClick={onCerrar}>Cancelar</button></div>
  </form>;
}

/** Detalle con entregas, horas e historial. Cada persona recibe solo lo que puede ver. */
export function VerActividad({ id, onCerrar, registrar, editar }: { id: number; onCerrar: () => void; registrar: (id: number) => void; editar?: (a: Actividad) => void }) {
  const { yo, e, hoy } = useYo(); const [corrige, corregir] = useState(0);
  const a = e.actividades.find((x) => x.id === id); if (!a) return null;
  const p = e.proyectos.find((x) => x.id === a.proyectoId)!; const manda = supervisaProyecto(yo, p);
  const registros = e.registros.filter((r) => r.actividadId === id).sort((x, y) => y.fecha.localeCompare(x.fecha) || y.id - x.id);
  const rondas = rondasDe(e, id); const eventos = e.bitacora.filter((b) => b.entidad === 'actividad' && b.entidadId === id);
  const corregible = (r: RegistroHoras) => (r.personaId === yo.id ? puede(yo, 'editar_propios') : manda && puede(yo, 'editar_equipo'));
  return <Modal abierto titulo={a.titulo} onCerrar={onCerrar} ancho="max-w-2xl"><div className="eq eq-form">
    <div className="eq-acciones"><ChipActividad a={a} hoy={hoy} /><small>{a.tipo}. {a.estado === 'aprobado' ? `Fecha acordada: ${dia(a.entrega)}` : `Para el ${dia(a.entrega)}, ${plazo(a.entrega, hoy)}`}</small></div>
    <p>{p.nombre}. A cargo de {nombreDe(e, a.asignadoId)}; revisa {nombreDe(e, p.responsableId)}. Llevan {horas(registros.reduce((s, r) => s + r.horas, 0))} de {horas(a.horasEstimadas)} previstas.</p>
    <div className="eq-acciones">
      {a.asignadoId === yo.id && a.estado !== 'aprobado' && p.estado === 'activo' && puede(yo, 'registrar') && <button type="button" className="eq-btn pri" onClick={() => registrar(a.id)}>{a.estado === 'observado' ? 'Corregir' : 'Registrar avance'}</button>}
      {editar && manda && puede(yo, 'asignar') && a.estado !== 'aprobado' && <button type="button" className="eq-btn" onClick={() => editar(a)}>Cambiar o reasignar</button>}
    </div>
    <h3>Entregas</h3>
    {!rondas.length ? <p className="eq-vacio">Todavía no se entregó.</p> : <ul className="eq-filas">{rondas.map((x) => <li key={x.id}><div>
      <b>Ronda {x.ronda}, {dia(x.fecha)}</b>{x.enlace ? <a href={x.enlace} target="_blank" rel="noopener noreferrer" className="underline">Abrir entrega</a> : x.archivo && <span>{x.archivo}</span>}{x.nota && <small>{x.nota}</small>}
      {x.observacion && <p className="eq-nota alerta">{x.observacion}</p>}{x.revisada && <small>Revisó {nombreDe(e, x.revisorId)} el {dia(x.revisada)}</small>}</div>
      <Chip tono={x.estado === 'aprobada' ? 'ok' : x.estado === 'observada' ? 'alerta' : ''}>{{ por_revisar: 'Por revisar', observada: 'Observada', aprobada: 'Aprobada' }[x.estado]}</Chip></li>)}</ul>}
    <h3>Horas registradas</h3>
    {!registros.length ? <p className="eq-vacio">Sin horas registradas.</p> : <ul className="eq-filas">{registros.map((r) => <li key={r.id}>{corrige === r.id ? <CorregirRegistro r={r} onCerrar={() => corregir(0)} /> : <>
      <div><b>{dia(r.fecha)}, {horas(r.horas)}</b><small>{nombreDe(e, r.personaId)}{r.nota && `. ${r.nota}`}</small>{r.dificultad && <p className="eq-nota alerta">Dificultad: {r.dificultad}</p>}</div>
      {corregible(r) && <button type="button" className="eq-btn liso" onClick={() => corregir(r.id)}>Corregir</button>}</>}</li>)}</ul>}
    {!!eventos.length && <details><summary>Historial de cambios</summary><ol className="eq-historial">{eventos.map((b) => <li key={b.id}>{dia(b.fecha)}: {b.accion}, {nombreDe(e, b.actorId)}. {b.detalle}</li>)}</ol></details>}
  </div></Modal>;
}
