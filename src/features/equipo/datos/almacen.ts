// features/equipo/datos/almacen.ts — guarda la demo en este navegador para que sobreviva a una recarga.
// Solo funciona con PRESENTACION (modo demo). Fuera de la demo no lee ni escribe nada.
import { PRESENTACION } from '../../../lib/demo-mode';

const PREFIJO = 'bb.demo.';
const disponible = PRESENTACION && typeof localStorage !== 'undefined';
let reiniciando = false;

export function leerDemo<T>(clave: string): T | null {
  if (!disponible) return null;
  try { const s = localStorage.getItem(PREFIJO + clave); return s ? (JSON.parse(s) as T) : null; } catch { return null; }
}
export function guardarDemo(clave: string, valor: unknown): void {
  if (!disponible) return;
  try { localStorage.setItem(PREFIJO + clave, JSON.stringify(valor)); }
  catch { throw new Error('No se pudo guardar en este navegador. Libere espacio y vuelva a intentarlo; no se perdió lo que escribió.'); }
}
export function borrarDemo(): void {
  if (!disponible) return;
  reiniciando = true;
  Object.keys(localStorage).filter((k) => k.startsWith(PREFIJO)).forEach((k) => localStorage.removeItem(k));
}
/** Para los módulos que trabajan en memoria: se guardan al salir de la página. */
export function conservar(clave: string, leer: () => unknown): void {
  if (!disponible) return;
  // Una pestaña que no cambió nada no escribe: así no pisa lo guardado desde otra.
  let inicial = ''; queueMicrotask(() => { inicial = JSON.stringify(leer()); });
  window.addEventListener('pagehide', () => {
    if (reiniciando) return; const ahora = leer(); const texto = JSON.stringify(ahora); if (texto === inicial) return;
    try { guardarDemo(clave, ahora); inicial = texto; } catch { /* sin espacio */ }
  });
}
