import type { Indicador } from './indicadores';
import type { Registro } from './tablas';

export function corresponde(frecuencia: string, mes: string) {
  const numero = Number(mes.slice(5));
  if (frecuencia === 'Trimestral') return numero % 3 === 0;
  if (frecuencia === 'Semestral') return numero % 6 === 0;
  return frecuencia === 'Mensual' || frecuencia === 'Por caso / mensual';
}

export function revisar(indicadores: Indicador[], plan: Registro[], mes: string) {
  return indicadores.map((i) => {
    const acciones = plan.filter((a) => a.tipo === 'accion' && a.indicador === i.cod && a.periodo === mes);
    const desvio = i.semaforo === 'rojo' || i.semaforo === 'amarillo';
    const pendiente = i.valor === null && corresponde(i.frecuencia, mes);
    return { ...i, acciones, desvio, pendiente };
  });
}

export interface Acta {
  id: string;
  periodo: string;
  autor: string;
  creada_en: string;
  decisiones: string;
  filas: ReturnType<typeof revisar>;
}
