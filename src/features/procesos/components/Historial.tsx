// features/procesos/components/Historial.tsx
// Cada indicador mes a mes (últimos 6 meses hasta el mes elegido), coloreado por semáforo.
// Al elegir un indicador se ve su evolución en un gráfico con las líneas de la meta.

import { useMemo, useState } from 'react';
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Card } from '../../../components/ui/Card';
import { TOKENS } from '../../../lib/design-tokens';
import { monthShort } from '../../../lib/format';
import { compararProceso, historial, type Datos } from '../domain/indicadores';
import { COLOR, formatoValor, mesesHasta, textoMeta } from './presentacion';

const TICK = { fontSize: 12, fill: TOKENS.inkSoft } as const;

export function Historial({ datos, mes, hoy, inicial = '' }: { inicial?: string; datos: Datos; mes: string; hoy: string }) {
  const meses = useMemo(() => mesesHasta(mes, 6), [mes]);
  const filas = useMemo(() => historial(datos, meses, hoy), [datos, meses, hoy]);
  const procesos = useMemo(() => [...new Set(filas.map((f) => f.proceso))].sort(compararProceso), [filas]);
  const [proceso, setProceso] = useState(inicial);
  const [elegido, setElegido] = useState<string | null>(null);
  const visibles = proceso ? filas.filter((f) => f.proceso === proceso) : filas;
  const fila = filas.find((f) => f.cod === elegido) ?? null;
  const ultimo = fila ? fila.meses[meses[meses.length - 1]] : null;
  const puntos = fila ? meses.map((m) => ({ mes: monthShort(m), valor: fila.meses[m]?.valor ?? null })) : [];

  return (
    <>
      <div className="flex flex-wrap items-end gap-3 mb-3">
        <div>
          <label htmlFor="historial-proceso" className="bb-label">Proceso</label>
          <select id="historial-proceso" className="bb-input !bg-paper" value={proceso} onChange={(e) => setProceso(e.target.value)}>
            <option value="">Todos</option>
            {procesos.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
        </div>
        <p className="text-xs text-ink-soft pb-2">Seleccione un indicador para ver su gráfico. Los colores usan las metas actuales. Consulte las actas en Revisión mensual para ver los resultados guardados.</p>
      </div>

      {fila && ultimo && (
        <Card className="mb-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="bb-label-xs text-ink-soft">{fila.cod} · {fila.proceso}</p>
              <h2 className="bb-display text-lg font-semibold">{fila.nombre}</h2>
              <p className="text-xs text-ink-soft">Meta: {textoMeta(ultimo)}{ultimo.metaProvisional && ultimo.meta ? ' (provisional)' : ''}</p>
            </div>
            <button type="button" onClick={() => setElegido(null)} className="text-sm underline text-ink-soft">Cerrar</button>
          </div>
          <div className="mt-3" role="img" aria-label={`Evolución de ${fila.nombre}: ${puntos.map((p) => `${p.mes} ${p.valor ?? 'sin dato'}`).join(', ')}`}>
            <ResponsiveContainer width="100%" height={220}>
              <LineChart data={puntos} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
                <CartesianGrid vertical={false} stroke={TOKENS.line} />
                <XAxis dataKey="mes" tick={TICK} tickLine={false} axisLine={{ stroke: TOKENS.line }} />
                <YAxis tick={TICK} tickLine={false} axisLine={false} width={48} />
                {ultimo.meta && <ReferenceLine y={ultimo.meta.verde} stroke={TOKENS.ok} strokeDasharray="4 3" label={{ value: 'verde', fill: TOKENS.ok, fontSize: 11, position: 'insideTopRight' }} />}
                {ultimo.meta && <ReferenceLine y={ultimo.meta.amarillo} stroke={TOKENS.alerta} strokeDasharray="4 3" label={{ value: 'amarillo', fill: TOKENS.alerta, fontSize: 11, position: 'insideBottomRight' }} />}
                <Tooltip formatter={(v: number) => formatoValor(v, fila.unidad)} />
                <Line isAnimationActive={false} type="monotone" dataKey="valor" name={fila.nombre} stroke={TOKENS.ink} strokeWidth={2} connectNulls dot={{ r: 3.5, stroke: TOKENS.paper, strokeWidth: 2 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>
      )}

      <Card padding="p-0" className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-canvas text-left">
              <tr>
                <th className="px-3 py-2 bb-label-xs text-ink-soft sticky left-0 bg-canvas">Indicador</th>
                {meses.map((m) => <th key={m} className="px-3 py-2 bb-label-xs text-ink-soft text-right whitespace-nowrap">{monthShort(m)}</th>)}
              </tr>
            </thead>
            <tbody>
              {visibles.map((f) => (
                <tr key={f.cod} className={`border-t border-line ${elegido === f.cod ? 'bg-canvas' : ''}`}>
                  <th scope="row" className="px-3 py-2 text-left font-normal sticky left-0 bg-paper min-w-[12rem]">
                    <button type="button" onClick={() => setElegido(f.cod)} className="text-left hover:underline">
                      <span className="bb-label-xs text-ink-soft block">{f.cod}</span>
                      <span className="block">{f.nombre}</span>
                    </button>
                  </th>
                  {meses.map((m) => {
                    const i = f.meses[m];
                    return (
                      <td key={m} className={`px-3 py-2 text-right whitespace-nowrap bb-mono ${COLOR[i.semaforo].fondo} ${COLOR[i.semaforo].texto}`} title={COLOR[i.semaforo].etiqueta}>
                        {formatoValor(i.valor, f.unidad)}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="px-4 py-2 text-xs text-ink-soft border-t border-line">
          Fondo verde: en meta · ámbar: atención · rojo: fuera de meta · sin fondo: sin meta o sin datos.
        </p>
      </Card>
    </>
  );
}
