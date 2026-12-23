// Verificación diaria: quién registró cada día y qué hizo. Tocar una casilla abre ese día.
import { useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Circle, CircleCheck, Clock, Coffee, Minus, X, type LucideIcon } from 'lucide-react';
import { addDays } from '../../../lib/autofill';
import { Cara } from '../../../components/ui/visual';
import { Chip } from '../../equipo/componentes/comun';
import { fecha } from './modelo';
import { jornada, type Estado, type Jornada } from './jornadas';
import { equipo, numero, type Persona } from './modelo';
import { lunesDe } from './dias';
import { useDias } from './dias-remoto';

/* eslint-disable react-refresh/only-export-components -- textos e iconos que comparte «Mi día» */
export const ESTADO_DIA: Record<Estado, { texto: string; icono: LucideIcon }> = {
  hecho: { texto: 'Registrado', icono: Check }, falta: { texto: 'Sin registro', icono: X }, libre: { texto: 'No trabajó', icono: Coffee },
  hoy: { texto: 'Aún no registra', icono: Clock }, descanso: { texto: 'Fin de semana', icono: Minus }, antes: { texto: 'Antes del registro diario', icono: Minus }, futuro: { texto: 'Todavía no llega', icono: Circle },
};
const largo = new Intl.DateTimeFormat('es-PE', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
export const diaLargo = (d: string) => largo.format(new Date(`${d}T00:00:00Z`)).replace(',', '');
const tono = (e: Estado) => (e === 'hecho' ? 'ok' : e === 'falta' ? 'peligro' : e === 'hoy' ? 'alerta' : '');

interface Props { gerente: boolean; persona: Persona; mes: string; hoy: string; cambiarMes: (m: string) => void; registrar: () => void }
export function PorDia({ gerente, persona, mes, hoy, cambiarMes, registrar }: Props) {
  const ultimo = new Date(Date.UTC(+mes.slice(0, 4), +mes.slice(5), 0)).toISOString().slice(0, 10);
  const [elegido, elegir] = useState(hoy); const dia = elegido.startsWith(mes) ? elegido : hoy.startsWith(mes) ? hoy : ultimo;
  const dias = Array.from({ length: Number(ultimo.slice(8)) }, (_, i) => `${mes}-${String(i + 1).padStart(2, '0')}`); const personas = gerente ? equipo : [persona];
  const lectura = useDias(dias[0], ultimo);
  if (!lectura.listo) return lectura.error ? <p role="alert">{lectura.error} <button type="button" className="enlace" onClick={lectura.recargar}>Reintentar</button></p> : <p>Cargando días…</p>;
  const filas = personas.map((p) => ({ p, dias: dias.map((d) => jornada(p, d, hoy)) }));
  const ir = (d: string) => { if (!d || d > hoy) return; elegir(d); if (!d.startsWith(mes)) cambiarMes(d.slice(0, 7)); };
  const delDia = filas.map((f) => ({ p: f.p, j: f.dias.find((x) => x.dia === dia)! })); const listos = delDia.filter((x) => x.j.estado === 'hecho').length;
  return <div className="eq pr pd">
    <section className="eq-panel pd-dia" aria-label="Día elegido">
      <div className="pd-cab"><button type="button" aria-label="Día anterior" onClick={() => ir(addDays(dia, -1))}><ChevronLeft size={24} aria-hidden /></button>
        <h2>{diaLargo(dia)}</h2><button type="button" aria-label="Día siguiente" disabled={dia >= hoy} onClick={() => ir(addDays(dia, 1))}><ChevronRight size={24} aria-hidden /></button>
        <label><span className="sr-only">Ir a una fecha</span><input type="date" max={hoy} value={dia} onChange={(e) => ir(e.target.value)} /></label>
        {gerente ? <Chip tono={listos === personas.length ? 'ok' : ''} icono={CircleCheck}>{listos} de {personas.length} registraron</Chip> : <button type="button" className="eq-btn pri" onClick={registrar}>Registrar mi día</button>}</div>
      <div className="pd-personas">{delDia.map(({ p, j }) => <Persona key={p} nombre={p} j={j} />)}</div>
    </section>
    <section className="eq-panel" aria-label="Todos los días"><h3>Día por día</h3>
      <p className="pd-leyenda">{(['hecho', 'falta', 'libre'] as const).map((e) => { const I = ESTADO_DIA[e].icono; return <span key={e}><i className={e}><I size={14} strokeWidth={3} aria-hidden /></i>{ESTADO_DIA[e].texto}</span>; })}</p>
      <div className="pd-mapa">{filas.map((f) => <div key={f.p} role="group" aria-label={`Días de ${f.p}`}><span className="pd-quien"><b>{f.p}</b><small>{numero(f.dias.reduce((s, x) => s + x.horas, 0))} h</small></span>
        <div>{f.dias.map((x) => { const E = ESTADO_DIA[x.estado]; return <button type="button" key={x.dia} disabled={x.dia > hoy} className={`${x.estado === 'antes' ? 'descanso' : x.estado}${x.dia === dia ? ' activo' : ''}${lunesDe(x.dia) === lunesDe(dia) ? '' : ' otra'}`} aria-pressed={x.dia === dia}
          aria-label={`${f.p}, ${diaLargo(x.dia)}: ${x.estado === 'hecho' ? `${numero(x.horas)} horas` : E.texto}`} onClick={() => ir(x.dia)}><small>{Number(x.dia.slice(8))}</small><span aria-hidden>{x.estado === 'hecho' ? Math.round(x.horas) || '<1' : ['futuro', 'descanso', 'antes'].includes(x.estado) ? '' : <E.icono size={16} strokeWidth={3} />}</span></button>; })}</div></div>)}</div>
    </section>
  </div>;
}

function Persona({ nombre, j }: { nombre: string; j: Jornada }) {
  const E = ESTADO_DIA[j.estado];
  return <article aria-label={nombre}><header><Cara nombre={nombre} /><b>{nombre}</b>{j.estado === 'hecho' ? <strong>{numero(j.horas)} h</strong> : <Chip tono={tono(j.estado)} icono={E.icono}>{E.texto}</Chip>}</header>
    {!!j.anotaciones.length && <ul>{j.anotaciones.map((a, i) => <li key={i}><span><b>{a.titulo}</b><small>{a.cantidad === null ? a.detalle : `${a.detalle}: ${a.cantidad}`}</small>{!!a.actividades.length && <small>{a.actividades.join(', ')}</small>}{a.nota && <small>{a.nota}</small>}
      {a.tarde && <Chip tono="alerta" icono={Clock}>Anotado el {fecha(a.tarde).slice(0, 5)}</Chip>}</span><b>{numero(a.horas)} h</b></li>)}</ul>}</article>;
}
