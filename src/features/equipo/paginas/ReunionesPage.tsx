// features/equipo/paginas/ReunionesPage.tsx — calendario del mes, agenda del día y acuerdos por cumplir.
import { useState } from 'react';
import { CalendarCheck, CalendarPlus, Check, ChevronLeft, ChevronRight, Clock, Handshake, Pencil, X } from 'lucide-react';
import { Modal, useDialogos } from '../../../components/ui/kit';
import { Cara, Vacio } from '../../../components/ui/visual';
import { addDays, addMonths } from '../../../lib/autofill';
import { monthLabel } from '../../../lib/format';
import { estructura } from '../../procesos/areas/modelo';
import { diasDelMes } from '../dominio/calendario';
import { accesoVigente, perfilDe, puede, supervisaPersona } from '../dominio/permisos';
import type { Acuerdo, Reunion } from '../dominio/tipos';
import { Chip, dia, ErrorForm, nombreDe, Pagina, Panel, plazo, plural, primerNombre, useGuardar, useYo } from '../componentes/comun';
import './reuniones.css';

const SEMANA = [['L', 'lunes'], ['M', 'martes'], ['M', 'miércoles'], ['J', 'jueves'], ['V', 'viernes'], ['S', 'sábado'], ['D', 'domingo']];
const orden = (a: Reunion, b: Reunion) => (a.dia + a.hora).localeCompare(b.dia + b.hora);

export function ReunionesPage() {
  const { yo, e, hoy } = useYo(); const { guardar, ocupado, error } = useGuardar(); const dialogo = useDialogos();
  const [form, abrir] = useState<Reunion | 'nueva' | null>(null); const [acuerdo, acordar] = useState<Reunion | null>(null);
  const [mes, irAMes] = useState(hoy.slice(0, 7)); const [elegido, elegir] = useState(''); const [todas, verTodas] = useState(false);
  const convoca = puede(yo, 'programar_reunion'); const general = perfilDe(yo.perfil).alcance === 'organizacion'; const dirige = (r: Reunion) => convoca && (r.organizadorId === yo.id || general);
  const reuniones = e.reuniones.filter((r) => r.estado !== 'cancelada').sort(orden);
  const abiertos = e.acuerdos.filter((a) => !a.cumplido).sort((a, b) => a.limite.localeCompare(b.limite)); const cumplidos = e.acuerdos.filter((a) => a.cumplido);
  const programadas = e.reuniones.filter((r) => r.estado === 'programada').sort(orden);
  const lista = elegido ? e.reuniones.filter((r) => r.dia === elegido).sort(orden) : programadas; const venceElDia = elegido ? abiertos.filter((a) => a.limite === elegido) : [];
  const pasar = (n: number) => { irAMes(addMonths(`${mes}-01`, n).slice(0, 7)); elegir(''); };
  const vencidos = abiertos.filter((a) => a.limite < hoy).length;

  const ficha = (r: Reunion) => { const suyos = e.acuerdos.filter((a) => a.reunionId === r.id); return <li key={r.id} className={`re-cita ${r.estado}`}>
    <div className="re-hora"><b>{r.hora}</b><small>{dia(r.dia)}</small></div>
    <div className="re-que"><b>{r.asunto}</b>
      <span className="re-gente">{[...new Set([r.organizadorId, ...r.invitados])].map((i) => <span key={i}><Cara nombre={nombreDe(e, i)} />{primerNombre(nombreDe(e, i))}</span>)}</span>
      {r.nota && <small>{r.nota}</small>}
      {r.estado === 'programada' && r.dia < hoy && <Chip tono="alerta">¿Se realizó?</Chip>}
      {r.estado === 'realizada' && <Chip tono="ok">Realizada{suyos.length ? `, ${suyos.filter((a) => a.cumplido).length} de ${suyos.length} acuerdos cumplidos` : ''}</Chip>}{r.estado === 'cancelada' && <Chip icono={X}>Cancelada</Chip>}
      {dirige(r) && r.estado === 'programada' && <div className="eq-acciones">
        {r.dia <= hoy && <button type="button" className="eq-btn" disabled={ocupado} onClick={() => void guardar({ tipo: 'reunion.estado', id: r.id, estado: 'realizada' }, 'Reunión realizada. Ahora puede anotar los acuerdos.').then((ok) => { if (ok) acordar(r); })}><Check size={18} aria-hidden />Se realizó</button>}
        <button type="button" className="eq-btn" onClick={() => abrir(r)}><Pencil size={18} aria-hidden />Cambiar</button>
        <button type="button" className="eq-btn liso" onClick={async () => { if (await dialogo.confirmar({ titulo: '¿Cancelar la reunión?', boton: 'Cancelar reunión', peligro: true })) void guardar({ tipo: 'reunion.estado', id: r.id, estado: 'cancelada' }, 'Reunión cancelada.'); }}>Cancelar</button></div>}
      {dirige(r) && r.estado === 'realizada' && <div className="eq-acciones"><button type="button" className="eq-btn" onClick={() => acordar(r)}><Handshake size={18} aria-hidden />Anotar acuerdo</button></div>}
    </div></li>; };
  const tarjeta = (a: Acuerdo) => <li key={a.id} className="re-acuerdo"><Cara nombre={nombreDe(e, a.responsableId)} /><div><b>{a.texto}</b><small>{primerNombre(nombreDe(e, a.responsableId))}</small>
    <Chip tono={a.limite < hoy ? 'peligro' : ''} icono={a.limite < hoy ? undefined : Clock}>{plazo(a.limite, hoy).replace(/^./, (c) => c.toUpperCase())}</Chip></div>
    {(a.responsableId === yo.id || general) && <button type="button" className="eq-btn" disabled={ocupado} onClick={() => void guardar({ tipo: 'acuerdo.cumplir', id: a.id, cumplido: true }, 'Acuerdo cumplido.')}><Check size={18} aria-hidden />Cumplido</button>}</li>;

  return <Pagina titulo="Reuniones" bajada={[programadas.length && plural(programadas.length, 'programada', 'programadas'), vencidos && plural(vencidos, 'acuerdo vencido', 'acuerdos vencidos')].filter(Boolean).join(', ') || undefined}
    acciones={convoca && <button type="button" className="eq-btn pri" onClick={() => abrir('nueva')}><CalendarPlus size={20} aria-hidden />Programar reunión</button>}>
    {error && <p role="alert" className="eq-error">{error}</p>}
    <div className="re-dos">
      <section className="eq-panel" aria-label="Calendario">
        <div className="re-mes"><button type="button" className="eq-btn" aria-label="Mes anterior" onClick={() => pasar(-1)}><ChevronLeft size={20} aria-hidden /></button><h2 aria-live="polite">{monthLabel(mes)}</h2>
          <button type="button" className="eq-btn" aria-label="Mes siguiente" onClick={() => pasar(1)}><ChevronRight size={20} aria-hidden /></button>
          {mes !== hoy.slice(0, 7) && <button type="button" className="eq-btn hoy" onClick={() => { irAMes(hoy.slice(0, 7)); elegir(''); }}>Hoy</button>}</div>
        <div className="re-cabeza" aria-hidden>{SEMANA.map(([l, n]) => <span key={n}>{l}</span>)}</div>
        <div className="re-dias" role="group" aria-label="Días del mes">{diasDelMes(mes).map(({ fecha, columna }) => {
          const citas = reuniones.filter((r) => r.dia === fecha); const vencen = abiertos.filter((a) => a.limite === fecha);
          return <button type="button" key={fecha} style={{ gridColumn: columna }} className={`${fecha === hoy ? 'hoy' : ''} ${fecha < hoy ? 'ayer' : ''}`} aria-pressed={fecha === elegido} aria-current={fecha === hoy ? 'date' : undefined} onClick={() => elegir(fecha === elegido ? '' : fecha)}>
            <b>{Number(fecha.slice(8))}</b>
            {citas.slice(0, 2).map((r) => <span key={r.id} className={`ev ${r.estado}`}>{r.hora} <i>{r.asunto}</i></span>)}
            {vencen.length > 0 && <span className="ev acuerdo"><i>{vencen.length > 1 ? `${vencen.length} acuerdos` : 'Acuerdo'}</i></span>}
            {citas.length > 2 && <span className="mas">+{citas.length - 2} más</span>}
          </button>;
        })}</div>
        <p className="re-leyenda"><span><i className="programada" />Programada</span><span><i className="realizada" />Realizada</span><span><i className="acuerdo" />Vence un acuerdo</span></p>
      </section>
      <Panel titulo={elegido ? dia(elegido).replace(/^./, (c) => c.toUpperCase()) : 'Próximas'} accion={elegido ? <button type="button" className="eq-btn liso" onClick={() => elegir('')}>Ver próximas</button> : undefined}>
        {lista.length > 0 && <ul className="re-citas">{(elegido || todas ? lista : lista.slice(0, 3)).map(ficha)}</ul>}
        {!elegido && lista.length > 3 && <button type="button" className="eq-btn liso" onClick={() => verTodas(!todas)}>{todas ? 'Ver menos' : `Ver las ${lista.length}`}</button>}
        {venceElDia.length > 0 && <><h3>Vence este día</h3><ul className="re-citas">{venceElDia.map(tarjeta)}</ul></>}
        {!lista.length && !venceElDia.length && <Vacio de="reuniones" titulo={elegido ? 'Día libre' : 'No hay reuniones programadas'}>{convoca && (!elegido || elegido >= hoy) && <button type="button" className="eq-btn" onClick={() => abrir('nueva')}><CalendarPlus size={20} aria-hidden />{elegido ? 'Programar este día' : 'Programar la primera'}</button>}</Vacio>}
      </Panel>
    </div>
    <Panel titulo="Acuerdos por cumplir" id="acuerdos">{!abiertos.length ? <Vacio de="listo" titulo="Todos los acuerdos están cumplidos" /> : <ul className="re-acuerdos">{abiertos.map(tarjeta)}</ul>}
      {!!cumplidos.length && <details><summary><CalendarCheck size={20} aria-hidden />{plural(cumplidos.length, 'cumplido', 'cumplidos')}</summary><ul className="eq-filas">{cumplidos.map((a) => <li key={a.id}><div>{a.texto}<small>{nombreDe(e, a.responsableId)}, {dia(a.cumplido!)}</small></div>{(a.responsableId === yo.id || general) && <button type="button" className="eq-btn liso" disabled={ocupado} onClick={() => void guardar({ tipo: 'acuerdo.cumplir', id: a.id, cumplido: false }, 'Acuerdo reabierto.')}>Reabrir</button>}</li>)}</ul></details>}</Panel>
    {form && <FormReunion r={form === 'nueva' ? undefined : form} fecha={elegido >= hoy ? elegido : undefined} onCerrar={() => abrir(null)} />}
    {acuerdo && <FormAcuerdo r={acuerdo} onCerrar={() => acordar(null)} />}
  </Pagina>;
}

function FormReunion({ r, fecha, onCerrar }: { r?: Reunion; fecha?: string; onCerrar: () => void }) {
  const { yo, e, hoy } = useYo(); const { guardar, ocupado, error } = useGuardar(); const [clave] = useState(() => crypto.randomUUID()); const org = perfilDe(yo.perfil).alcance === 'organizacion';
  const invitables = e.personas.filter((p) => p.id !== (r?.organizadorId ?? yo.id) && p.activo && (org ? accesoVigente(p, hoy) : supervisaPersona(yo, p) || perfilDe(p.perfil).nivel >= 50));
  return <Modal abierto titulo={r ? 'Cambiar reunión' : 'Programar reunión'} onCerrar={onCerrar} ancho="max-w-lg"><form className="eq eq-form" onSubmit={async (ev) => { ev.preventDefault(); const f = new FormData(ev.currentTarget); const t = (k: string) => String(f.get(k) ?? '').trim();
    if (await guardar({ tipo: 'reunion.guardar', clave, id: r?.id, version: r?.version, datos: { asunto: t('asunto'), dia: t('dia'), hora: t('hora'), area: t('area'), proyectoId: Number(t('proyecto')) || null, invitados: f.getAll('invitado').map(Number), nota: t('nota') } }, r ? 'Reunión actualizada.' : 'Reunión programada.')) onCerrar(); }}>
    <label>Asunto<input name="asunto" required minLength={3} maxLength={120} defaultValue={r?.asunto} data-autofocus /></label>
    <div className="eq-dos"><label>Día<input type="date" name="dia" required min={hoy} defaultValue={r?.dia ?? fecha ?? addDays(hoy, 1)} /></label><label>Hora<input type="time" name="hora" required defaultValue={r?.hora ?? '09:00'} /></label></div>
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
