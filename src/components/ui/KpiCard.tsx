// components/ui/KpiCard.tsx
// Cifra principal: icono de color, nombre y número grande.
// Opcional: variación vs. mes anterior (con flecha y texto) y una frase corta en lenguaje simple.

import { Minus, TrendingDown, TrendingUp, type LucideIcon } from 'lucide-react';

export type TonoKpi = 'verde' | 'dorado' | 'azul' | 'morado' | 'rojo' | 'gris' | 'negro';

interface KpiCardProps {
  label: string;
  value: string;
  valueColor?: string; // Clase de texto, p. ej. 'text-rust'
  subtext?: string;
  className?: string;
  icono?: LucideIcon;
  /** Color del icono. «negro» invierte la tarjeta: solo para la cifra más importante de la pantalla. */
  tono?: TonoKpi;
  /** Variación % contra el mes anterior. `null` = sin base de comparación. Omitir = no mostrar. */
  delta?: number | null;
  /** Qué dirección es buena: ingresos suben (up), gastos bajan (down). Define el color. */
  deltaGood?: 'up' | 'down';
  /** Frase corta en lenguaje simple bajo la cifra. */
  note?: string;
}

function DeltaLine({ delta, good, negro }: { delta: number | null; good: 'up' | 'down'; negro: boolean }) {
  if (delta === null) return <p className="kpi-nota" data-testid="kpi-delta">Sin mes anterior para comparar</p>;
  const igual = delta === 0; const bien = delta > 0 ? good === 'up' : good === 'down';
  const I = igual ? Minus : delta > 0 ? TrendingUp : TrendingDown;
  return (
    <p className={`kpi-nota flex items-center gap-1.5 ${negro || igual ? '' : bien ? '!text-ok' : '!text-peligro'}`} data-testid="kpi-delta">
      <I size={17} aria-hidden="true" /> {Math.abs(delta).toFixed(1)} % {igual ? 'de cambio' : delta > 0 ? 'más' : 'menos'} que el mes anterior
    </p>
  );
}

export function KpiCard({
  label, value, valueColor = '', subtext, className = '', icono: I, tono = 'gris', delta, deltaGood = 'up', note,
}: KpiCardProps) {
  return (
    <div className={`kpi kpi-${tono} ${className}`}>
      <p className="kpi-nombre">{I && <span className="kpi-icono"><I size={20} aria-hidden="true" /></span>}{label}</p>
      <p className={`kpi-valor ${valueColor}`}>{value}</p>
      {delta !== undefined && <DeltaLine delta={delta} good={deltaGood} negro={tono === 'negro'} />}
      {subtext && <p className="kpi-nota">{subtext}</p>}
      {note && <p className="kpi-nota" data-testid="kpi-note">{note}</p>}
    </div>
  );
}
