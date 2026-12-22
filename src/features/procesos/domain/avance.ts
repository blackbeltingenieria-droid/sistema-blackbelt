import { consolidar } from './acumulado.js';
import type { Objetivo } from './objetivos.js';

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

/** Un objetivo mensual equivale a un voto. Las semanas solo aportan cantidades. */
export function resumenMensual(plan: Objetivo[], mes: string) {
  const delMes = plan.filter(o => o.inicio.slice(0,7) === mes);
  const lista = consolidar(delMes).filter(o => o.frecuencia === 'Mes');
  const { cumplidos, total, sinDato } = resumenAvance(lista);
  const suma = lista.reduce((s,o) => s + (fraccion(o) ?? 0), 0);
  const tasa = (valor:number) => !total || sinDato === total ? null :
    valor === total ? 100 : Math.min(99.9, Math.round(valor * 1000 / total) / 10);
  return { total, cumplidos, sinDato, avance:tasa(suma), cumplimiento:tasa(cumplidos) };
}
