// components/ui/visual.tsx — piezas gráficas pequeñas: anillo de avance, persona y monto. No conocen ningún módulo.
import type { ReactNode } from 'react';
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
