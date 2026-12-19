import type { Indicador } from '../domain/indicadores';
import { COLOR, formato, formatoValor } from './presentacion';

export function ResumenIndicador({ indicador: i }: { indicador: Indicador }) {
  const color = COLOR[i.semaforo];
  return <div className="text-sm">
    <div className="flex flex-wrap items-center justify-between gap-1">
      <strong>{i.nombre}</strong>
      <span className={'rounded px-2 py-1 text-xs font-semibold ' + color.fondo + ' ' + color.texto}>{color.etiqueta}</span>
    </div>
    <div className="mt-1 text-xs text-ink-soft">
      <b className="text-ink">{formato(i)}</b>
      {i.meta && <> · {i.metaProvisional ? 'Meta provisional' : 'Meta'} {i.sentido === 'menor' ? '≤' : '≥'} {formatoValor(i.meta.verde,i.unidad)}</>}
    </div>
  </div>;
}
