// Registro por día: cada día se guarda aparte y la semana es su suma. Así metas, costos e historial siguen leyendo la semana.
import { addDays } from '../../../lib/autofill';
import { periodo } from '../domain/objetivos';
import type { Registro } from './modelo';

/** `anotado` es el día en que se escribió: si es posterior a `dia`, se registró tarde. */
export type Dia = { dia: string; horas: number; cantidad: number; actividades: string[]; nota: string; anotado: string };

export const lunesDe = (dia: string) => periodo(dia, 'Semana').inicio;
export const finDeSemana = (dia: string) => [0, 6].includes(new Date(`${dia}T00:00:00Z`).getUTCDay());
export const semanaDeDias = (dia: string) => Array.from({ length: 7 }, (_, i) => addDays(lunesDe(dia), i));

const redondear = (n: number) => Math.round(n * 100) / 100;
export function sumar(dias: Dia[]) {
  return {
    horas: redondear(dias.reduce((s, d) => s + d.horas, 0)), cantidad: dias.reduce((s, d) => s + d.cantidad, 0),
    actividades: [...new Set(dias.flatMap((d) => d.actividades))], nota: dias.map((d) => d.nota).filter(Boolean).join(' · '),
  };
}

type Entrada = Omit<Dia, 'anotado'>;
/** Pone o corrige un día dentro de su semana. `suma` son las horas que la persona ya tiene ese día en otros procesos. */
export function ponerDia(semana: Registro | undefined, id: string, entrada: Entrada, version: number | undefined, suma: number, hoy: string): Registro {
  const { dia, horas, cantidad } = entrada;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dia) || dia > hoy) throw Error('Elija un día que ya llegó.');
  if (!Number.isFinite(horas) || horas < 0 || !Number.isSafeInteger(cantidad) || cantidad < 0) throw Error('Revise las horas y el resultado.');
  if (horas + suma > 24) throw Error(`Ese día ya tiene ${suma} h en otros procesos: no puede pasar de 24.`);
  const previos = semana?.dias ?? []; const anterior = previos.find((d) => d.dia === dia);
  // Corregir no cambia cuándo se anotó por primera vez.
  const dias = [...previos.filter((d) => d.dia !== dia), { ...entrada, anotado: anterior?.anotado ?? hoy }].sort((a, b) => a.dia.localeCompare(b.dia));
  return { version, id, semana: lunesDe(dia), gasto: semana?.gasto ?? 0, fecha: hoy, dias, ...sumar(dias) };
}

const azar = (s: string) => [...s].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7);
/** SOLO DEMO. Reparte entre sus días hábiles una semana de ejemplo que solo tenía el total; la suma no cambia. */
export function repartir(r: Registro, persona: string, hoy: string): Dia[] {
  const habiles = semanaDeDias(r.semana).slice(0, 5).filter((d) => d <= hoy); if (!habiles.length) return [];
  const libres = habiles.filter((d) => d === hoy || azar(persona + d) % 13 !== 0); const base = libres.length ? libres : habiles;
  const cuantos = Math.max(1, Math.min(base.length, Math.ceil(r.horas / 1.5))); const desde = azar(r.id) % base.length;
  const dias = Array.from({ length: cuantos }, (_, i) => base[(desde + i) % base.length]).sort();
  const parte = Math.floor((2 * r.horas) / cuantos) / 2;
  return dias.map((dia, i) => ({
    dia, horas: i ? parte : redondear(r.horas - parte * (cuantos - 1)), cantidad: Math.floor((r.cantidad * (i + 1)) / cuantos) - Math.floor((r.cantidad * i) / cuantos),
    actividades: r.actividades.length ? [r.actividades[i % r.actividades.length]] : [], nota: '', anotado: dia < hoy && azar(persona + dia + 'x') % 9 === 0 ? addDays(dia, 1) : dia,
  }));
}
