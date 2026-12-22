import type { Objetivo } from './objetivos.js';

const clave = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ');

export function sumable(o: Objetivo) {
  return !o.menor && !o.noSumar && !/%|porcent|promedio|tasa|ratio|índice/i.test(o.unidad + ' ' + o.indicador);
}

// Una semana pertenece a un solo mes, incluso si se registra o corrige más tarde.
export function vinculadas(mes: Objetivo, semana: Objetivo) {
  return mes.frecuencia === 'Mes' && semana.frecuencia === 'Semana'
    && semana.inicio >= mes.inicio && semana.inicio <= mes.fin
    && mes.proceso === semana.proceso && mes.responsable === semana.responsable
    && clave(mes.indicador) === clave(semana.indicador) && clave(mes.unidad) === clave(semana.unidad)
    && sumable(mes) && sumable(semana);
}

export function semanasDe(mes: Objetivo, plan: Objetivo[]) {
  return plan.filter(s => vinculadas(mes,s)).sort((a,b) => b.inicio.localeCompare(a.inicio));
}

export function consolidar(plan: Objetivo[]): Objetivo[] {
  return plan.map(mes => {
    if (mes.frecuencia !== 'Mes') return mes;
    const semanas = semanasDe(mes,plan);
    const datos = semanas.flatMap(s => s.avances.slice(0,1));
    if (!datos.length) return mes;
    const valor = Number(datos.reduce((s,a) => s + a.valor,0).toFixed(8));
    const fecha = datos.map(a => a.fecha).sort().at(-1)!;
    // El registro manual anterior queda en el historial, nunca en la suma.
    return { ...mes, avances: [{ valor, fecha, autor:'Suma semanal',
      nota: datos.length + ' de ' + semanas.length + ' semanas con registro.' }, ...mes.avances] };
  });
}
