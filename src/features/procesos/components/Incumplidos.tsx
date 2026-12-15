// features/procesos/components/Incumplidos.tsx
// Indicadores del mes en rojo o amarillo, con su meta y responsable: la lista para la reunión mensual (E.01).

import { ExternalLink } from 'lucide-react';
import { Card } from '../../../components/ui/Card';
import { incumplidos, type Indicador } from '../domain/indicadores';
import { COLOR, FICHA, formato, textoMeta } from './presentacion';

export function Incumplidos({ indicadores }: { indicadores: Indicador[] }) {
  const lista = incumplidos(indicadores);
  const conMeta = indicadores.filter((i) => i.meta && i.valor !== null).length;
  if (lista.length === 0) {
    return (
      <Card>
        <p className="bb-body font-medium">{conMeta ? 'Todos los indicadores con meta están en verde este mes.' : 'Este mes ningún indicador tiene meta y dato a la vez.'}</p>
        <p className="text-sm text-ink-soft mt-1">Los indicadores sin meta o sin datos no se cuentan como incumplidos.</p>
      </Card>
    );
  }
  return (
    <Card padding="p-0" className="overflow-hidden">
      <div className="px-5 pt-4 pb-3 border-b border-line">
        <h2 className="bb-display text-lg font-semibold">{lista.length} indicador{lista.length === 1 ? '' : 'es'} por atender</h2>
        <p className="text-sm text-ink-soft">Primero los que están fuera de meta. Solo se cuentan los que tienen meta y dato este mes.</p>
      </div>
      <ul>
        {lista.map((i) => (
          <li key={i.cod} className={`border-t border-line first:border-t-0 border-l-4 ${COLOR[i.semaforo].borde} px-5 py-3 grid gap-1 sm:grid-cols-[1fr_auto] sm:items-center`}>
            <div className="min-w-0">
              <p className="bb-label-xs text-ink-soft">
                {i.cod} · {i.proceso}
                <a className="inline-flex align-middle ml-2 hover:text-ink" href={FICHA(i.cod)} target="_blank" rel="noreferrer" aria-label={`Ficha del indicador ${i.cod}`}><ExternalLink size={13} aria-hidden /></a>
              </p>
              <p className="bb-body font-medium">{i.nombre}</p>
              <p className="text-xs text-ink-soft">Meta: {textoMeta(i)}{i.metaProvisional ? ' (provisional)' : ''} · Responsable: <span className="text-ink">{i.responsable}</span></p>
            </div>
            <div className="sm:text-right">
              <p className={`bb-mono text-xl ${COLOR[i.semaforo].texto}`}>{formato(i)}</p>
              <p className={`text-xs ${COLOR[i.semaforo].texto}`}>{COLOR[i.semaforo].etiqueta}</p>
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}
