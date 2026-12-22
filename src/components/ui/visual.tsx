// components/ui/visual.tsx — piezas gráficas pequeñas: anillo de avance, persona y monto. No conocen ningún módulo.
import type { CSSProperties, ReactNode } from 'react';
import { CircleCheck, Clock, Minus, Plus, TriangleAlert, type LucideIcon } from 'lucide-react';
import { formatPen } from '../../lib/format';
import { Dibujo, type NombreDibujo } from './Dibujo';
import './visual.css';

/** Anillo de avance. Con `valor` null queda vacío: sin registro no es lo mismo que cero. */
export function Anillo({ valor, nombre, tam = 72, children }: { valor: number | null; nombre: string; tam?: number; children?: ReactNode }) {
  const v = Math.min(100, Math.max(0, valor ?? 0)); const r = 42; const largo = 2 * Math.PI * r;
  return <span className="vi-anillo" style={{ width: tam, height: tam }} role="img" aria-label={`${nombre}: ${valor === null ? 'sin registro' : `${Math.round(valor)} %`}`}>
    <svg viewBox="0 0 100 100" aria-hidden><circle className="riel" cx="50" cy="50" r={r} strokeDasharray={valor === null ? '4 7' : undefined} />
      {v > 0 && <circle className={v >= 100 ? 'arco lleno' : 'arco'} cx="50" cy="50" r={r} strokeDasharray={`${(v / 100) * largo} ${largo}`} />}</svg>
    <span aria-hidden>{children ?? (valor === null ? '–' : `${Math.round(valor)}%`)}</span>
  </span>;
}
export const Cara = ({ nombre }: { nombre: string }) => <span className="vi-cara" aria-hidden>{nombre.split(' ').slice(0, 2).map((p) => p[0]).join('')}</span>;

/** Importe con los céntimos en pequeño. El texto completo se conserva para copiar y para lectores de pantalla. */
export function Monto({ valor }: { valor: number }) {
  const [entero, cent] = Math.abs(valor).toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).split('.');
  return <span className="vi-monto">{valor < 0 && '−'}S/ {entero}<span className="cent">.{cent}</span></span>;
}

/** Barra comparable: el ancho es la parte de `max`. La cifra va siempre al lado. */
export const BarraDe = ({ valor, max, color }: { valor: number; max: number; color?: string }) => (
  <span className="bb-barra" aria-hidden><i style={{ '--v': `${max > 0 ? Math.max(valor > 0 ? 2 : 0, Math.min(100, (100 * valor) / max)) : 0}%`, ...(color ? { '--c': color } : {}) } as CSSProperties} /></span>
);

/** Número grande con botones para restar y sumar. */
export function Paso({ id, nombre, valor, poner, unidad, paso = 1, max, step = 'any', name }: { id: string; nombre: string; valor: string; poner: (v: string) => void; unidad?: string; paso?: number; max?: number; step?: string; name?: string }) {
  const n = Number(valor) || 0;
  return <div className="vi-paso"><label htmlFor={id}>{nombre}</label>
    <div><button type="button" className="bt" aria-label="Restar" disabled={n <= 0} onClick={() => poner(String(Math.max(0, n - paso)))}><Minus size={24} aria-hidden /></button>
      <input id={id} name={name} type="number" inputMode="decimal" required min={0} max={max} step={step} placeholder="0" value={valor} onChange={(e) => poner(e.target.value)} onFocus={(e) => e.target.select()} />
      <button type="button" className="bt" aria-label="Sumar" onClick={() => poner(String(max === undefined ? n + paso : Math.min(max, n + paso)))}><Plus size={24} aria-hidden /></button></div>
    {unidad && <small>{unidad}</small>}</div>;
}

/** Cuando no hay nada que mostrar: un dibujo, qué pasa y, si corresponde, qué hacer. */
export const Vacio = ({ de = 'vacio', titulo, children }: { de?: NombreDibujo; titulo: string; children?: ReactNode }) => (
  <div className="bb-vacio"><Dibujo de={de} tam={112} />{titulo && <b>{titulo}</b>}{children}</div>
);

/** Colores de las series: ingresos y egresos validados para daltonismo. */
export const COLOR_SERIE = { entra: '#1E7F4F', sale: '#B98516', falta: '#9A2F1C' };

/** Montos comparables; tocar un renglón abre sus registros. */
export function ListaBarras({ items, color, testId, vacio, onAbrir }: { items: { key: string | number; name: string; amount: number; ids: number[] }[]; color?: string; testId?: string; vacio: string; onAbrir: (nombre: string, ids: number[]) => void }) {
  const max = Math.max(1, ...items.map((i) => i.amount));
  if (!items.length) return <p className="text-ink-soft">{vacio}</p>;
  return <ul className="lb" data-testid={testId}>{items.map((i) => <li key={i.key}><button type="button" title="Ver los registros" onClick={() => onAbrir(i.name, i.ids)}>
    <span className="n"><span>{i.name}</span><span>{formatPen(i.amount)}</span></span><BarraDe valor={i.amount} max={max} color={color} /></button></li>)}</ul>;
}

const ICONO: Record<string, LucideIcon | undefined> = { ok: CircleCheck, alerta: Clock, peligro: TriangleAlert };
/** Estado en una palabra: siempre icono y texto, nunca solo color. */
export function Pildora({ tono = '', children }: { tono?: 'ok' | 'alerta' | 'peligro' | ''; children: ReactNode }) {
  const I = ICONO[tono];
  return <span className={`pil ${tono}`}>{I && <I size={16} aria-hidden />}{children}</span>;
}

/** La respuesta principal de la página en una frase, con su dibujo. */
export const Veredicto = ({ de, sobre, texto, testId, children }: { de: NombreDibujo; sobre?: ReactNode; texto: string; testId?: string; children?: ReactNode }) => (
  <section className="vd"><Dibujo de={de} tam={84} /><div>{sobre && <small>{sobre}</small>}<b data-testid={testId}>{texto}</b></div>{children}</section>
);
