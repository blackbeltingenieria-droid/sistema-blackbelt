// Mi día: elegir el día y el proceso, anotar horas y resultado. La semana y la meta del mes se suman solas.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, ChevronLeft, ChevronRight, CircleCheck, Clock, Coffee, FlaskConical } from 'lucide-react';
import { addDays } from '../../../lib/autofill';
import { Dibujo } from '../../../components/ui/Dibujo';
import { Anillo, Paso } from '../../../components/ui/visual';
import type { EnrichedMovement } from '../../movements/types';
import { rangoCorto } from '../components/fechas';
import { NOMBRES } from '../domain/mapa';
import { PRESENTACION } from '../../../lib/demo-mode';
import { lunesDe, ponerDia, semanaDeDias } from './dias';
import { marcarLibreRemoto, registrarDia, useDias } from './dias-remoto';
import type { Gasto as GastoReal, GastoPanel } from './gastos';
import { GastosSemana } from './GastosSemana';
import { GastosSemanaDemo } from './GastosSemanaDemo';
import type { Gasto as GastoDemo } from './gastosDemo';
import { diaDe, esLibre, jornada, marcarLibre, procesosDe } from './jornadas';
import { MisGastos } from './MisGastos';
import { MisGastosReal } from './MisGastosReal';
import { numero, resumen, type Encargo, type Persona, type Registro } from './modelo';
import { diaLargo, ESTADO_DIA } from './PorDia';
import { consultar, type PanelRemoto } from './remoto';
import type { AlgunGasto } from './Semana';
import { cargarMes } from './semanas';

interface Props { gerente: boolean; persona: Persona; usuario: number; hoy: string; inicial: string; movimientos: EnrichedMovement[]; refrescar: () => void; guardar: (r: Registro, gastos: AlgunGasto[]) => Promise<void>; ver: () => void }
const letra = (d: string) => 'DLMMJVS'[new Date(`${d}T00:00:00Z`).getUTCDay()];

export function RegistroDia({ gerente, persona, usuario, hoy, inicial, movimientos, refrescar, guardar, ver }: Props) {
  const [dia, cambiar] = useState(hoy); const [, repintar] = useState(0); const [error, fallo] = useState(''); const [panel, fijar] = useState<PanelRemoto>();
  const lunes = lunesDe(dia); const lectura = useDias(lunes, addDays(lunes, 6), async () => fijar(await consultar(lunes.slice(0, 7), persona, gerente)));
  // En producción la meta es la que Gerencia definió para el mes de esa semana.
  const tareas = procesosDe(persona).map((t) => (PRESENTACION ? t : { ...t, meta: panel?.parametros.find((p) => p.id === t.id)?.meta ?? 0 })); const [id, elegir] = useState(inicial || tareas[0]?.id || '');
  const actual = tareas.find((t) => t.id === id) ?? tareas[0]; const lista = PRESENTACION ? cargarMes(lunes.slice(0, 7)) : panel?.semanas ?? []; const j = jornada(persona, dia, hoy); const libre = esLibre(persona, dia);
  const siguiente = tareas.find((t) => t.id !== actual?.id && !diaDe(t.id, dia)); const semana = semanaDeDias(dia); const total = semana.reduce((s, d) => s + jornada(persona, d, hoy).horas, 0);
  const mover = (n: number) => { const d = addDays(dia, n); cambiar(d > hoy ? hoy : d); };
  async function libreHoy() {
    fallo(''); if (PRESENTACION) { marcarLibre(persona, dia, !libre); repintar((n) => n + 1); return; }
    try { await marcarLibreRemoto(dia, !libre); lectura.recargar(); } catch (e) { fallo((e as Error).message); }
  }
  if (!lectura.listo) return lectura.error ? <p role="alert">{lectura.error} <button type="button" className="enlace" onClick={lectura.recargar}>Reintentar</button></p> : <p>Cargando su semana…</p>;
  return <>
    <div className="rd-semana"><button type="button" aria-label="Semana anterior" onClick={() => mover(-7)}><ChevronLeft size={24} aria-hidden /></button>
      <b>{lunesDe(dia) === lunesDe(hoy) ? 'Esta semana' : rangoCorto({ inicio: semana[0], fin: semana[6] })}<small>{numero(total)} h</small></b>
      <button type="button" aria-label="Semana siguiente" disabled={semana[6] >= hoy} onClick={() => mover(7)}><ChevronRight size={24} aria-hidden /></button></div>
    <div className="rd-dias" role="group" aria-label="Día de registro">{semana.map((d) => { const x = jornada(persona, d, hoy); const E = ESTADO_DIA[x.estado];
      return <button type="button" key={d} className={x.estado} aria-pressed={d === dia} disabled={d > hoy} aria-label={`${diaLargo(d)}: ${x.estado === 'hecho' ? `${numero(x.horas)} horas` : E.texto}`} onClick={() => cambiar(d)}>
        <span>{letra(d)}</span><b>{Number(d.slice(8))}</b><small>{x.estado === 'hecho' ? `${numero(x.horas)} h` : <E.icono size={18} aria-hidden />}</small></button>; })}</div>
    <div className="fila"><h3 className="rd-titulo">{dia === hoy ? 'Hoy, ' : ''}{diaLargo(dia)}{j.horas > 0 && <small>{numero(j.horas)} h anotadas</small>}</h3>
      {!j.anotaciones.length && <button type="button" className="linea" aria-pressed={libre} onClick={() => void libreHoy()}><Coffee size={20} aria-hidden />{libre ? 'Sí trabajé este día' : 'No trabajé este día'}</button>}</div>
    {error && <p role="alert">{error}</p>}
    {libre && !j.anotaciones.length ? <p className="se-listo" role="status">Día marcado sin trabajo. No aparecerá como pendiente.</p> : actual && <div className="se-dos">
      <div className="se-procesos" role="group" aria-label="Elegir proceso">{tareas.map((t) => { const d = diaDe(t.id, dia);
        return <button type="button" key={t.id} className="renglon" aria-pressed={t === actual} onClick={() => elegir(t.id)}><span><b>{NOMBRES[t.codigo]}</b>
          <small className={d ? 'ok' : ''}>{d ? <><CircleCheck size={16} aria-hidden />{numero(d.horas)} h</> : <><Clock size={16} aria-hidden />Sin anotar</>}</small></span></button>; })}
        {PRESENTACION && <Link className="linea" to="/investigacion"><FlaskConical size={20} aria-hidden />Horas en proyectos</Link>}<small>Anote solo lo que trabajó ese día.</small></div>
      <Ficha key={dia + actual.id} {...{ a: actual, dia, hoy, persona, movimientos, ver, lista }} reales={panel?.gastos ?? []} guardar={async (r, g) => { await guardar(r, g); repintar((n) => n + 1); }} alGuardar={() => { lectura.recargar(); refrescar(); }} avanzar={siguiente ? () => { elegir(siguiente.id); document.querySelector('.se-form')?.scrollIntoView({ block: 'start' }); } : undefined} />
    </div>}
    {PRESENTACION ? <MisGastos usuario={usuario} movimientos={movimientos} refrescar={refrescar} /> : <MisGastosReal movimientos={panel?.gastos ?? []} refrescar={() => { lectura.recargar(); refrescar(); }} />}
  </>;
}

function Ficha({ a, dia, hoy, persona, movimientos, lista, reales, guardar, alGuardar, avanzar, ver }: { lista: Registro[]; reales: GastoPanel[]; alGuardar: () => void; a: Encargo; dia: string; hoy: string; persona: Persona; movimientos: EnrichedMovement[]; guardar: Props['guardar']; avanzar?: () => void; ver: () => void }) {
  const lunes = lunesDe(dia); const semana = lista.find((r) => r.id === a.id && r.semana === lunes); const previo = diaDe(a.id, dia);
  const [horas, ponerHoras] = useState(previo?.horas.toString() ?? ''); const [cantidad, poner] = useState(previo?.cantidad.toString() ?? ''); const [version, fijar] = useState(PRESENTACION ? semana?.version : previo?.version);
  const [gastos, cambiar] = useState<AlgunGasto[]>([]); const [ocupado, bloquear] = useState(false); const [listo, informar] = useState(false); const [error, fallo] = useState('');
  const sinTocar = () => { informar(false); fallo(''); };
  const valor = resumen(lista, [a]).cantidad - (previo?.cantidad ?? 0) + Number(cantidad);
  return <form className="se-form" onChange={sinTocar} onSubmit={async (e) => {
    e.preventDefault(); if (ocupado) return; const f = new FormData(e.currentTarget); bloquear(true);
    try {
      const otras = jornada(persona, dia, hoy).horas - (previo?.horas ?? 0);
      const entrada = { dia, horas: Number(horas), cantidad: Number(cantidad), actividades: f.getAll('actividad').map(String), nota: String(f.get('nota')).trim() };
      const registro = ponerDia(semana, a.id, entrada, version, otras, hoy); // Avisa antes de enviar; la base vuelve a comprobarlo.
      if (PRESENTACION) { await guardar(registro, gastos); fijar((version ?? 0) + 1); }
      else { fijar(await registrarDia({ ...entrada, id: a.id, version: version ?? 0 }, gastos as GastoReal[])); alGuardar(); }
      cambiar([]); informar(true);
    } catch (err) { fallo((err as Error).message); } finally { bloquear(false); }
  }}>
    <h3>{NOMBRES[a.codigo]}</h3>
    <div className="se-pasos"><Paso id="rd-horas" nombre="Horas trabajadas" valor={horas} poner={(v) => { ponerHoras(v); sinTocar(); }} max={24} step="0.25" />
      <Paso id="rd-cantidad" nombre={a.resultado} valor={cantidad} poner={(v) => { poner(v); sinTocar(); }} step="1" unidad="Ponga 0 si no hubo." /></div>
    <div className="se-meta" aria-live="polite"><Anillo tam={88} valor={a.meta ? (100 * valor) / a.meta : null} nombre="Meta del mes con este día" />
      <span><b>{!a.meta ? 'Meta por definir' : valor >= a.meta ? 'Meta del mes lograda' : `${a.meta - valor === 1 ? 'Falta' : 'Faltan'} ${numero(a.meta - valor)} para la meta`}</b><small>{numero(valor)}{a.meta ? ` de ${a.meta}` : ''} en el mes</small></span></div>
    <fieldset><legend>¿Qué hizo?</legend><div className="se-fichas">{a.actividades.map((t) => <label key={t} className="casilla"><input type="checkbox" name="actividad" value={t} defaultChecked={previo?.actividades.includes(t)} />{t}</label>)}</div></fieldset>
    {PRESENTACION ? <GastosSemanaDemo {...{ a, semana: lunes, hoy, cambiar, movimientos }} gastos={gastos as GastoDemo[]} /> : <GastosSemana {...{ a, semana: lunes, hoy, cambiar }} gastos={gastos as GastoReal[]} movimientos={reales} />}
    {!!semana?.sin_dia && <small>Esta semana ya tenía {numero(semana.sin_dia.horas)} h anotadas en total. Se conservan.</small>}
    <label>Nota o enlace (opcional)<input name="nota" maxLength={300} defaultValue={previo?.nota} /></label>
    {error && <p role="alert">{error}</p>}
    {listo ? <div className="se-listo" role="status"><Dibujo de="listo" tam={64} /><div><b>Día guardado.</b></div>
      {avanzar && <button type="button" className="accion" onClick={avanzar}>Otro proceso<ArrowRight size={20} aria-hidden /></button>}<button type="button" className="linea" onClick={ver}>Ver mis días</button></div>
      : <button className="accion" type="submit" disabled={ocupado}><Check size={20} aria-hidden />{previo ? 'Corregir día' : 'Guardar día'}</button>}
  </form>;
}
