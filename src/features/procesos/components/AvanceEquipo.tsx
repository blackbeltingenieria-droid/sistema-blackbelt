import { resumenAvance } from '../domain/avance';
import type { Objetivo } from '../domain/objetivos';
import { personas } from '../services/plan-demo';

type Props = {
  lista: Objetivo[];
  persona: number;
  elegir: (id: number) => void;
  futuro: boolean;
};

export function AvanceEquipo({ lista, persona, elegir, futuro }: Props) {
  const equipo = personas.filter(p => !persona || p.id === persona);
  return <section aria-label="Avance por responsable" className="space-y-2">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h3 className="text-base font-semibold">Avance por responsable</h3>
      {persona ? <button className="underline" onClick={() => elegir(0)}>Ver todo el equipo</button>
        : <span className="text-xs text-ink-soft">Seleccione una persona para ver sus objetivos</span>}
    </div>
    <div className={persona ? '' : 'grid grid-cols-2 gap-2 xl:grid-cols-4'}>
      {equipo.map(p => {
        const { avance, sinDato, cumplidos, total } = resumenAvance(lista.filter(o => o.responsable === p.id));
        const titulo = !total ? 'Sin objetivos' : futuro ? 'Programado' : avance === null ? 'Sin registro' : avance + ' %';
        const completo = avance === 100;
        return <button key={p.id} aria-pressed={persona === p.id}
          onClick={() => elegir(persona ? 0 : p.id)}
          className="min-w-0 rounded-xl border border-line bg-paper p-3 text-left hover:border-gold focus-visible:ring-2 focus-visible:ring-gold sm:p-4">
          <span className="block font-semibold">{p.nombre}</span>
          <span className="mt-2 block">
            <strong className={avance === null ? 'text-sm text-ink-soft' : 'text-2xl tabular-nums'}>{titulo}</strong>
            {avance !== null && <span className="text-xs text-ink-soft"> de avance</span>}
          </span>
          <span className="my-2 block h-2 overflow-hidden rounded-full bg-line" aria-hidden="true">
            <span className={'block h-full rounded-full ' + (completo ? 'bg-ok' : 'bg-gold')} style={{width: (avance ?? 0) + '%'}} />
          </span>
          <span className="block text-sm">{total ? cumplidos + ' de ' + total + (total === 1 ? ' objetivo cumplido' : ' objetivos cumplidos') : 'Sin asignaciones'}</span>
          <span className="mt-1 block text-xs text-ink-soft">{!total ? 'En este período' : futuro ? 'Por iniciar' :
            sinDato ? sinDato + ' sin registrar' : completo ? 'Todas las metas alcanzadas' : 'Todos con registro'}</span>
        </button>;
      })}
    </div>
    <details className="text-xs text-ink-soft">
      <summary className="cursor-pointer">¿Cómo se calcula el avance?</summary>
      <p className="mt-2">Cada objetivo pesa igual. Se usa el último total registrado y se cuenta hasta el 100 % de cada meta.
        Si hay registros pendientes, aportan cero al promedio. Si faltan todos, se muestra «Sin registro».
        Los límites máximos cuentan como 100 % cuando se respetan y 0 % cuando se superan.
        Los filtros de período, proceso y persona cambian este resumen. Los estados solo filtran el detalle.</p>
    </details>
  </section>;
}
