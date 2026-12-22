// features/dashboard-general/components/Tablero.tsx — piezas del Dashboard general. Solo presentación.
import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import type { TonoKpi } from '../../../components/ui/KpiCard';

export const PanelGrafico = ({ titulo, children, className = '', testId }: { titulo: string; children: ReactNode; className?: string; testId?: string }) => (
  <section className={`pn ${className}`} data-testid={testId}><h2>{titulo}</h2>{children}</section>
);

/** Cifra con icono. `testId` va en el número (las pruebas leen el monto exacto). */
export const TarjetaCifra = ({ etiqueta, valor, icono: I, tono, nota, testId }: { etiqueta: string; valor: string; icono: LucideIcon; tono: TonoKpi; nota?: string; testId?: string }) => (
  <div className={`kpi kpi-${tono}`}><p className="kpi-nombre"><span className="kpi-icono"><I size={20} aria-hidden /></span>{etiqueta}</p>
    <p className="kpi-valor" data-testid={testId}>{valor}</p>{nota && <p className="kpi-nota">{nota}</p>}</div>
);
