// lib/reloj.ts — fecha y hora del sistema. En la demo puede adelantarse para simular semanas y cierres de mes.
import { PRESENTACION } from './demo-mode';

const DIAS = 'bb.demo.dias';
const BASE = 'bb.demo.base';
const leer = (clave: string) => { try { return localStorage.getItem(clave); } catch { return null; } };
let dias = PRESENTACION ? Number(leer(DIAS)) || 0 : 0;

export const diasAdelantados = () => dias;
export const ahora = () => (dias ? new Date(Date.now() + dias * 86_400_000) : new Date());

export function adelantar(cantidad: number) {
  if (!PRESENTACION) throw new Error('El reloj solo se adelanta en la demo.');
  dias = cantidad;
  try { localStorage.setItem(DIAS, String(dias)); } catch { /* sin almacenamiento */ }
}

/** Mes (AAAA-MM) en que se generaron los ejemplos. Queda fijo hasta reiniciar la demo. */
export function mesDeLosEjemplos(): string {
  if (!PRESENTACION) return MES_ORIGINAL;
  const guardado = leer(BASE);
  if (guardado) return guardado;
  const d = new Date(); const mes = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  try { localStorage.setItem(BASE, mes); } catch { /* sin almacenamiento */ }
  return mes;
}

/** Los ejemplos se escribieron para diciembre de 2026: se corren al mes en que se usa la demo. */
const MES_ORIGINAL = '2026-12';
const orden = (mes: string) => Number(mes.slice(0, 4)) * 12 + Number(mes.slice(5, 7)) - 1;
export function trasladar<T>(datos: T, mes = mesDeLosEjemplos()): T {
  const salto = orden(mes) - orden(MES_ORIGINAL);
  if (!salto) return datos;
  const mover = (v: unknown): unknown => {
    if (typeof v === 'string' && /^\d{4}-\d{2}(-\d{2}(T.*)?)?$/.test(v)) {
      const n = orden(v) + salto; const anio = Math.floor(n / 12); const m = (n % 12) + 1;
      const nuevo = `${anio}-${String(m).padStart(2, '0')}`;
      if (v.length === 7) return nuevo;
      const ultimo = new Date(Date.UTC(anio, m, 0)).getUTCDate();
      return `${nuevo}-${String(Math.min(Number(v.slice(8, 10)), ultimo)).padStart(2, '0')}${v.slice(10)}`;
    }
    if (Array.isArray(v)) return v.map(mover);
    if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, mover(x)]));
    return v;
  };
  return mover(datos) as T;
}
