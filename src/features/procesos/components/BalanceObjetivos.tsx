import { monthLabel } from '../../../lib/format';
import type { resumenMensual } from '../domain/avance';

type Props = { mes:string; resumen?:ReturnType<typeof resumenMensual>; historico?:boolean };

export function BalanceObjetivos({mes, resumen, historico}:Props) {
  if (!resumen) return null;
  const {total, cumplidos, avance, cumplimiento, sinDato} = resumen;
  const medidas = [
    { nombre:'Avance promedio', valor:avance, barra:'bg-gold',
      detalle:'Incluye el progreso parcial de cada objetivo.' },
    { nombre:'Cumplimiento de objetivos', valor:cumplimiento, barra:'bg-ok',
      detalle: cumplidos + ' de ' + total + ' objetivos cumplidos.' },
  ];
  return <section aria-label="Resultados mensuales de la organización" className="mb-4 rounded-xl border border-line bg-paper p-4 text-sm">
    <div className="flex flex-wrap items-center justify-between gap-1">
      <h3 className="font-semibold">Toda la organización · {monthLabel(mes)}</h3>
      <span className="text-xs text-ink-soft">E.01.I01 · {historico?'Acta guardada':'Cálculo automático'}</span>
    </div>
    {!total ? <p className="mt-2">Sin objetivos mensuales. Cree una meta mensual para comenzar.</p> :
      <div className="mt-3 grid gap-4 sm:grid-cols-2 sm:gap-6">
        {medidas.map(({nombre,valor,barra,detalle})=><div key={nombre}>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <span>{nombre}</span>
            <strong className="text-xl tabular-nums">{valor===null?'Sin datos':valor.toLocaleString('es-PE')+' %'}</strong>
          </div>
          <div aria-hidden="true" className="my-2 h-2 overflow-hidden rounded-full bg-line">
            <div className={'h-full rounded-full '+barra} style={{width:(valor??0)+'%'}}/>
          </div>
          <p className="text-xs text-ink-soft">{detalle}</p>
        </div>)}
      </div>}
    {sinDato>0 && <p className="mt-3 text-xs text-alerta">{sinDato} sin registrar. {sinDato===total?'Aún no hay resultados para calcular.':'Se incluyen en el total y aportan cero al promedio.'}</p>}
  </section>;
}
