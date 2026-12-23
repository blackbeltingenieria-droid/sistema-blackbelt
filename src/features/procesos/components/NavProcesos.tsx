// features/procesos/components/NavProcesos.tsx — un solo menú para áreas, objetivos y actividades; lo menos usado queda en «Más».
import { useRef } from 'react';
import { ChartColumn, ChevronDown, Footprints, Gauge, LayoutGrid, ListChecks, PencilLine, Target } from 'lucide-react';
import { DEMO_MODE, PRESENTACION } from '../../../lib/demo-mode';
import './procesos.css';

const PRINCIPALES = [['Áreas', LayoutGrid], ...(PRESENTACION ? [['Flujo', Footprints] as const] : []), ['Indicadores', Gauge], ['Historial', ChartColumn], ['Objetivos', Target], ['Actividades', ListChecks], [PRESENTACION ? 'Mi día' : 'Mi semana', PencilLine]] as const;

export function NavProcesos({ actual, gerente, avisos, ir }: { actual: string; gerente: boolean; avisos: number; ir: (v: string) => void }) {
  const mas = useRef<HTMLDetailsElement>(null);
  const otras = [...(gerente ? ['Comparar'] : []), 'Reuniones', 'Pendientes', DEMO_MODE ? 'Panel anterior' : 'Más opciones'];
  const elegir = (v: string) => { if (mas.current) mas.current.open = false; ir(v); };
  return <div className="pr-nav" role="navigation" aria-label="Secciones de procesos">
    {PRINCIPALES.filter(([v]) => gerente || !['Áreas', 'Historial'].includes(v)).map(([v, I]) => <button type="button" key={v} aria-current={v === actual ? 'page' : undefined} onClick={() => elegir(v)}><I size={20} aria-hidden />{v}</button>)}
    <details ref={mas} onKeyDown={(e) => { if (e.key === 'Escape' && mas.current?.open) { mas.current.open = false; mas.current.querySelector('summary')?.focus(); } }} onBlur={(e) => { if (mas.current && !mas.current.contains(e.relatedTarget)) mas.current.open = false; }}>
      <summary className={otras.includes(actual) ? 'activa' : ''}>{otras.includes(actual) ? actual : 'Más'}{avisos > 0 && <span className="cuenta" aria-label={`${avisos} pendientes`}>{avisos}</span>}<ChevronDown size={18} aria-hidden /></summary>
      <div>{otras.map((v) => <button type="button" key={v} aria-current={v === actual ? 'page' : undefined} onClick={() => elegir(v)}>{v}{v === 'Pendientes' && avisos > 0 && ` (${avisos})`}</button>)}</div>
    </details>
  </div>;
}
