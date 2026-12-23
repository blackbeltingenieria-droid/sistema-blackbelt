// features/procesos/components/IndicadoresClave.tsx — los indicadores de Investigación y Desarrollo, en el orden de un proyecto.
import { useMemo, useState } from 'react';
import { CircleCheck, CircleDashed, CircleX, HandCoins, Megaphone, Microscope, ShieldCheck, TriangleAlert, type LucideIcon } from 'lucide-react';
import { Cara } from '../../../components/ui/visual';
import { monthLabel } from '../../../lib/format';
import { Chip } from '../../equipo/componentes/comun';
import { historial, type Datos, type Indicador } from '../domain/indicadores';
import { APOYO, CLAVES, EN_PAUSA, PASOS, balance } from '../domain/investigacion';
import { COLOR, formato, formatoValor, mesesHasta } from './presentacion';

const ICONO: Record<string, LucideIcon> = { vender: Megaphone, investigar: Microscope, calidad: ShieldCheck, cobrar: HandCoins };
const ESTADO: Record<Indicador['semaforo'], { tono: '' | 'ok' | 'alerta' | 'peligro'; icono: LucideIcon; texto: string }> = {
  verde: { tono: 'ok', icono: CircleCheck, texto: 'En meta' }, amarillo: { tono: 'alerta', icono: TriangleAlert, texto: 'Cerca' }, rojo: { tono: 'peligro', icono: CircleX, texto: 'Fuera de meta' },
  sin_meta: { tono: '', icono: CircleDashed, texto: 'Con registro' }, sin_datos: { tono: '', icono: CircleDashed, texto: 'Sin datos' },
};
const corto = (mes: string) => monthLabel(mes).slice(0, 3).toLowerCase();
function meta(i: Indicador, gerente: boolean) {
  // La base solo deja leer algunas metas a quien no es gerencia: aquí no se sabe si falta o si no la ve.
  if (!i.meta) return gerente ? 'Meta por definir' : 'Consulte la meta con Gerencia';
  const v = i.meta.verde; const valor = formatoValor(v, v === 1 && i.unidad === 'rondas' ? 'ronda' : i.unidad);
  return i.unidad === '%' && v === 100 ? `Meta: ${valor}` : `Meta: ${valor} o ${i.sentido === 'menor' ? 'menos' : 'más'}`;
}
const Estado = ({ i }: { i: Indicador }) => <Chip tono={ESTADO[i.semaforo].tono} icono={ESTADO[i.semaforo].icono}>{ESTADO[i.semaforo].texto}</Chip>;

function Meses({ meses, serie }: { meses: string[]; serie: Record<string, Indicador> }) {
  const max = Math.max(1, ...meses.map((m) => serie[m].valor ?? 0));
  return <ul className="ic-meses">{meses.map((m) => { const x = serie[m]; return <li key={m}>
    <span className="riel" aria-hidden>{x.valor !== null && x.valor > 0 && <i className={x.semaforo} style={{ height: `${Math.max(8, (100 * x.valor) / max)}%` }} />}</span>
    <span aria-hidden>{corto(m)}</span><span className="sr-only">{monthLabel(m)}: {x.valor === null ? 'sin datos' : `${formato(x)}, ${COLOR[x.semaforo].etiqueta.toLowerCase()}`}</span></li>; })}</ul>;
}

export function IndicadoresClave({ datos, mes, hoy, gerente, persona, registrar }: { datos: Datos; mes: string; hoy: string; gerente: boolean; persona: string; registrar: () => void }) {
  const [quien, elegir] = useState(''); const elegida = gerente ? quien : persona;
  const meses = useMemo(() => mesesHasta(mes, 5), [mes]);
  const series = useMemo(() => new Map(historial(datos, meses, hoy).map((f) => [f.cod, f])), [datos, meses, hoy]);
  const actual = (cod: string) => series.get(cod)!.meses[mes];
  const pasos = PASOS.filter((p) => !elegida || p.persona === elegida);
  const b = balance((elegida ? pasos.flatMap((p) => p.claves.map((c) => c.cod)) : [...CLAVES]).map(actual)); const enCurso = hoy.startsWith(mes);
  const evaluados = b.enMeta + b.atencion + b.fuera; const conDato = b.total - b.sinDato;
  return <>
    <section className="ic-resumen" aria-label="Resumen">
      <div><h2>{gerente ? 'Investigación y Desarrollo' : 'Sus indicadores'}</h2>
        <p><b>{evaluados ? b.enMeta : conDato} de {b.total}</b> {evaluados ? 'en meta' : 'con registro'}{enCurso && ', con el mes en curso'}</p>{!gerente && persona === 'Teddy' && <small>Cuenta solo los proyectos a su cargo.</small>}</div>
      <div className="ic-cuenta">{b.enMeta > 0 && <Chip tono="ok">{b.enMeta} en meta</Chip>}{b.atencion > 0 && <Chip tono="alerta">{b.atencion} cerca</Chip>}{b.fuera > 0 && <Chip tono="peligro" icono={CircleX}>{b.fuera} fuera de meta</Chip>}
        {b.sinMeta > 0 && <Chip icono={CircleDashed}>{b.sinMeta} {gerente ? 'sin meta' : 'con registro'}</Chip>}{b.sinDato > 0 && <Chip icono={CircleDashed}>{b.sinDato} sin datos</Chip>}</div>
    </section>
    {!conDato && <p className="ic-vacio">Se llenan al registrar el trabajo del mes. <button type="button" className="enlace" onClick={registrar}>Ir a registrar</button></p>}
    {gerente && <div className="bt-tabs" role="group" aria-label="Ver los indicadores de">{['', ...PASOS.map((p) => p.persona)].map((p) => <button type="button" key={p} aria-pressed={quien === p} onClick={() => elegir(p)}>{p || 'Todos'}</button>)}</div>}
    {pasos.map((p) => { const I = ICONO[p.id]; return <section className={`ic-paso ${p.id}`} key={p.id} aria-label={p.titulo}>
      <header><span className="ic-icono"><I size={26} aria-hidden /></span><h3>{p.titulo}</h3><span className="ic-quien"><Cara nombre={p.persona} />{p.persona}</span></header>
      <div className="ic-tarjetas">{p.claves.map(({ cod, pregunta }) => { const i = actual(cod); return <article key={cod} aria-label={i.nombre}>
        <h4>{pregunta}</h4><div className="ic-valor"><strong>{formato(i)}</strong><Estado i={i} /></div>
        <p>{meta(i, gerente)}{i.meta && i.metaProvisional ? ' (provisional)' : ''}</p><Meses meses={meses} serie={series.get(cod)!.meses} />
        <details><summary>Cómo se mide</summary><p><b>{i.nombre}.</b> {i.detalle}.</p></details></article>; })}</div>
    </section>; })}
    {gerente && !quien && <>
      <details className="ic-otros"><summary>Ver {APOYO.length} de apoyo</summary><ul>{APOYO.map((cod) => { const i = actual(cod); return <li key={cod}><span>{i.nombre}</span><b>{formato(i)}</b><Estado i={i} /></li>; })}</ul></details>
      <details className="ic-otros"><summary>Ver {Object.keys(EN_PAUSA).length} en pausa</summary><p>Se activan cuando esa línea tenga trabajo.</p><ul>{Object.entries(EN_PAUSA).map(([cod, linea]) => <li key={cod}><span>{actual(cod).nombre}</span><small>{linea}</small></li>)}</ul></details></>}
  </>;
}
