// features/procesos/components/presentacion.ts
// Colores, textos y formato de valores del semáforo, compartidos por el tablero, incumplidos e historial.

import type { Indicador, Semaforo } from '../domain/indicadores';

export const COLOR: Record<Semaforo, { borde: string; texto: string; fondo: string; etiqueta: string }> = {
  verde: { borde: 'border-l-ok', texto: 'text-ok', fondo: 'bg-ok-bg', etiqueta: 'En meta' },
  amarillo: { borde: 'border-l-alerta', texto: 'text-alerta', fondo: 'bg-alerta-bg', etiqueta: 'Atención' },
  rojo: { borde: 'border-l-peligro', texto: 'text-peligro', fondo: 'bg-peligro-bg', etiqueta: 'Fuera de meta' },
  sin_meta: { borde: 'border-l-line', texto: 'text-ink', fondo: '', etiqueta: 'Línea base (sin meta)' },
  sin_datos: { borde: 'border-l-line', texto: 'text-ink-soft', fondo: '', etiqueta: 'Sin datos' },
};

export const ORDEN_SEMAFORO: Semaforo[] = ['verde', 'amarillo', 'rojo', 'sin_meta', 'sin_datos'];

export const FICHA = (cod: string) => `https://procesos.blackbeltcorp.com/#/i/${cod}`;

export function formatoValor(valor: number | null, unidad: string): string {
  if (valor === null) return '—';
  const n = valor.toLocaleString('es-PE');
  if (unidad === '%') return `${n} %`;
  if (unidad === 'S/') return `S/ ${n}`;
  if (unidad === 'n.º') return n;
  return `${n} ${unidad}`;
}

export const formato = (i: Indicador) => formatoValor(i.valor, i.unidad);

/** «verde ≥ 90 · rojo < 75» según el sentido de la meta. */
export function textoMeta(i: Indicador): string {
  if (!i.meta) return 'Sin meta';
  const { verde, amarillo } = i.meta;
  const u = (v: number) => formatoValor(v, i.unidad);
  return i.sentido === 'menor' ? `verde ≤ ${u(verde)} · rojo > ${u(amarillo)}` : `verde ≥ ${u(verde)} · rojo < ${u(amarillo)}`;
}

/** Los `n` meses (AAAA-MM) que terminan en `hasta`, del más antiguo al más reciente. */
export function mesesHasta(hasta: string, n: number): string[] {
  const [y, m] = hasta.split('-').map(Number);
  return Array.from({ length: n }, (_, k) => {
    const t = y * 12 + (m - 1) - (n - 1 - k);
    return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, '0')}`;
  });
}
