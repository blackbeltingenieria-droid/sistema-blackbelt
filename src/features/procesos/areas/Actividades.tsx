// Actividades del mes: cuánto se trabajó cada semana, quién falta registrar y qué hizo cada persona.
import { useState, type CSSProperties } from 'react';
import { Clock } from 'lucide-react';
import { Cara } from '../../../components/ui/visual';
import { Chip, Hecho, plural } from '../../equipo/componentes/comun';
import type { EnrichedMovement } from '../../movements/types';
import { PRESENTACION } from '../../../lib/demo-mode';
import { rangoCorto } from '../components/fechas';
import { NOMBRES } from '../domain/mapa';
import { periodo } from '../domain/objetivos';
import type { Registro as Fila } from '../domain/tablas';
import { estado, vinculado } from './gastosDemo';
import { DERIVADO } from './semanas';
import { equipo, fecha, numero, semanas as semanasDelMes, soles, type Encargo, type Registro } from './modelo';
import '../components/procesos.css';

interface Props {
  gerente: boolean; persona: string; mes: string; hoy: string; tareas: Encargo[]; lista: Registro[]; movimientos: EnrichedMovement[]; seguimiento: Fila[];
  titulo: (area: string) => string | undefined; codigo: string; semana: string; elegirCodigo: (c: string) => void; elegirSemana: (s: string) => void;
  registrar: (tarea?: Encargo) => void; abrirEquipo: () => void;
}
const rango = (s: string) => rangoCorto(periodo(s, 'Semana'));

export function Actividades({ gerente, persona, mes, hoy, tareas, lista, movimientos, seguimiento, titulo, codigo, semana, elegirCodigo, elegirSemana, registrar, abrirEquipo }: Props) {
  const [quien, elegir] = useState('');
  const actual = periodo(hoy, 'Semana').inicio; const semanas = semanasDelMes(mes); const enCurso = semanas.includes(actual);
  const delProceso = tareas.filter((t) => !codigo || t.codigo === codigo); const visibles = delProceso.filter((t) => !quien || t.persona === quien);
  const de = (ts: Encargo[], s?: string) => lista.filter((r) => ts.some((t) => t.id === r.id) && (!s || r.semana === s)); const suma = (l: Registro[]) => l.reduce((n, r) => n + r.horas, 0);
  const elegida = semanas.includes(semana) ? semana : '';
  const revisada = elegida || (enCurso ? actual : '');
  // La investigación se registra en cada proyecto; aquí no se pide otra vez.
  const faltan = (ts: Encargo[]) => (revisada && revisada <= hoy ? ts.filter((t) => !(PRESENTACION && t.codigo === DERIVADO) && !lista.some((r) => r.id === t.id && r.semana === revisada)) : []);
  const pendientes = faltan(visibles); const personas = equipo.filter((p) => tareas.some((t) => t.persona === p));
  const horasSemana = semanas.map((s) => suma(de(visibles, s))); const max = Math.max(1, ...horasSemana);
  const grupos = [...semanas].reverse().filter((s) => (!elegida || s === elegida) && de(visibles, s).length);
  const plan = seguimiento.filter((f) => String(f.inicio ?? '').slice(0, 7) <= mes && String(f.fecha_limite ?? '').slice(0, 7) >= mes && visibles.some((t) => String(f.indicador).startsWith(t.codigo + '.')) && (!quien || String(f.responsable).includes(quien)));

  return <div className="eq pr">
    <header className="eq-cab"><div><h2>{gerente ? 'Actividades del equipo' : 'Mis actividades'}</h2></div><button type="button" className="eq-btn pri" onClick={() => registrar()}>Registrar mi semana</button></header>
    <section className="eq-panel" aria-label="Horas por semana">
      <div className="eq-cab"><h3>{numero(suma(de(visibles, elegida || undefined)))} horas {elegida ? `del ${rango(elegida)}` : 'en el mes'}</h3>{elegida && <button type="button" className="eq-btn liso" onClick={() => elegirSemana('')}>Ver todo el mes</button>}</div>
      <div className="ac-semanas" role="group" aria-label="Elegir semana">{semanas.map((s, i) => <button type="button" key={s} disabled={s > hoy} aria-pressed={s === elegida} onClick={() => elegirSemana(s === elegida ? '' : s)} aria-label={s > hoy ? `${rango(s)}, todavía no empieza` : undefined}>
        <b>{s > hoy ? '–' : `${numero(horasSemana[i])} h`}</b><span className="barras" aria-hidden><i style={{ '--v': `${(100 * horasSemana[i]) / max}%` } as CSSProperties} /></span><span>{s === actual ? 'Esta semana' : rango(s)}</span></button>)}</div>
    </section>
    {gerente && <div className="pr-gente" role="group" aria-label="Filtrar por persona">{personas.map((p) => { const suyas = delProceso.filter((t) => t.persona === p); const n = faltan(suyas).length;
      return <button type="button" key={p} aria-pressed={quien === p} onClick={() => elegir(quien === p ? '' : p)}><Cara nombre={p} /><span><b>{p}</b><small>{numero(suma(de(suyas, elegida || undefined)))} h{revisada && (n ? `, ${n === 1 ? 'falta 1' : `faltan ${n}`}` : ', al día')}</small></span></button>; })}</div>}
    <div className="pr-periodo"><select aria-label="Proceso de actividad" value={codigo} onChange={(ev) => elegirCodigo(ev.target.value)}><option value="">Todos los procesos</option>{[...new Set(tareas.map((t) => t.codigo))].map((c) => <option key={c} value={c}>{NOMBRES[c]}</option>)}</select></div>
    {revisada && revisada <= hoy && (pendientes.length ? <section className="eq-panel" aria-label="Falta registrar"><h3>Falta registrar {revisada === actual ? 'esta semana' : `la semana del ${rango(revisada)}`}</h3>
      <div className="ac-faltan">{personas.filter((p) => pendientes.some((t) => t.persona === p)).map((p) => <div key={p}><Cara nombre={p} /><p><b>{p}</b>{pendientes.filter((t) => t.persona === p).map((t) => p === persona
        ? <button type="button" key={t.id} className="eq-btn" onClick={() => registrar(t)}>Registrar {NOMBRES[t.codigo]}</button> : <Chip key={t.id} tono="alerta">{NOMBRES[t.codigo]}</Chip>)}</p></div>)}</div></section>
      : !!visibles.length && <Hecho>{revisada === actual ? 'Esta semana está completa.' : 'Esa semana está completa.'}</Hecho>)}
    {!grupos.length && <p className="eq-panel eq-vacio">No hay registros con estos filtros.</p>}
    {grupos.map((s, i) => { const filas = de(visibles, s); return <details className="ac-grupo" key={s + elegida} open={i === 0}><summary>{s === actual ? 'Esta semana' : `Semana del ${rango(s)}`}: {plural(filas.length, 'registro', 'registros')}</summary>
      <div className="pr-fichas">{filas.map((r) => { const t = visibles.find((x) => x.id === r.id)!; const gastos = PRESENTACION ? movimientos.filter((m) => vinculado(m, r.id, r.semana)) : [];
        return <article className="pr-ficha" key={r.id}><header><span><Cara nombre={t.persona} />{t.persona}</span><Chip icono={Clock}>{numero(r.horas)} h</Chip></header>
          <div className="pr-logro"><span className="cifra">{numero(r.cantidad)}</span><div><b>{t.resultado}</b><small>{NOMBRES[t.codigo]}</small></div></div>
          {!!r.actividades.length && <ul className="ac-etiquetas">{r.actividades.map((a) => <li key={a}>{a}</li>)}</ul>}
          <details><summary>Ver detalle</summary><small>{titulo(t.area)}. Actualizado el {fecha(r.fecha)}</small>{r.nota && <p>{r.nota}</p>}
            {gastos.map((m) => <small key={m.id}>{m.detail}: {soles(m.amount)}, {estado(m).toLowerCase()}</small>)}{r.gasto > 0 && <small>{PRESENTACION ? 'Gasto previo de prueba' : 'Gasto adicional'}: {soles(r.gasto)}</small>}
            {gerente && t.tarifa != null && <small>Costo estimado: {soles((r.costo ?? r.horas * t.tarifa) + r.gasto)}</small>}</details>
        </article>; })}</div></details>; })}
    {gerente && !!plan.length && <details><summary>Plan de trabajo anterior: {plural(plan.length, 'tarea', 'tareas')}</summary><p className="eq-suave">Estas tareas no suman horas.</p>
      <ul className="eq-filas">{plan.map((f) => <li key={String(f.id)}><div><b>{String(f.titulo)}</b><small>{String(f.responsable)}, {Number(f.avance_pct)} %</small></div></li>)}</ul><button type="button" className="eq-btn" onClick={abrirEquipo}>Abrir seguimiento del equipo</button></details>}
  </div>;
}
