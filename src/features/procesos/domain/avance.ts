import type { Objetivo } from './objetivos';

// Un límite máximo es una condición de cumplimiento, no una cantidad acumulable.
export function fraccion(o: Objetivo) {
  const dato = o.avances[0];
  if (!dato) return null;
  if (o.menor) return dato.valor <= o.meta ? 1 : 0;
  return Math.min(1, dato.valor / o.meta);
}

export function porcentaje(valor: number) {
  return valor === 1 ? 100 : Math.min(99, Math.round(valor * 100));
}

export function resumenAvance(lista: Objetivo[]) {
  const valores = lista.map(fraccion);
  const total = lista.length;
  const cumplidos = valores.filter(v => v === 1).length;
  const sinDato = valores.filter(v => v === null).length;
  const suma = valores.reduce<number>((s, v) => s + (v ?? 0), 0);
  const avance = total === sinDato ? null : porcentaje(suma / total);
  return { total, cumplidos, sinDato, avance };
}
