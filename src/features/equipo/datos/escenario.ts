// features/equipo/datos/escenario.ts — SOLO DEMO. Qué conjunto de ejemplos está cargado y desde qué día se generó.
import { PRESENTACION } from '../../../lib/demo-mode';
import { guardarDemo, leerDemo } from './almacen';

export type Escenario = 'marcha' | 'normal' | 'retrasos' | 'al_dia';
export const ID = { henry: 9001, johann: 9019, teddy: 9020, jeferson: 9021, lucia: 9101, diego: 9102, camila: 9103, bruno: 9104, andrea: 9105, valentina: 9106, renzo: 9107 } as const;

/** Escenario cargado. La primera vez usa el de .env.demo; una demo ya iniciada conserva el suyo. */
export function escenarioActual(): Escenario {
  if (!PRESENTACION) return 'normal';
  const guardado = leerDemo<Escenario>('escenario'); if (guardado) return guardado;
  const inicial: Escenario = !leerDemo('equipo') && import.meta.env.VITE_ESCENARIO === 'marcha' ? 'marcha' : 'normal';
  try { guardarDemo('escenario', inicial); } catch { /* sigue en memoria */ }
  return inicial;
}
/** Día en que se generaron los ejemplos: queda fijo para que todos los módulos cuenten la misma historia. */
export function diaDeLosEjemplos(hoy: string): string {
  const previo = leerDemo<string>('dia-base'); if (previo) return previo;
  try { guardarDemo('dia-base', hoy); } catch { /* sigue en memoria */ }
  return hoy;
}
