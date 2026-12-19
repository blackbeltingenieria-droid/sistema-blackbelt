export type Frecuencia = 'Semana' | 'Mes';
export type Proceso = { codigo: string; nombre: string; responsable: number; descripcion: string; archivado: boolean };
export type Avance = { valor: number; nota: string; fecha: string; autor: string };
export type Objetivo = {
  codigoIndicador?: string;
  noSumar?: boolean; id: number; proceso: string; nombre: string; indicador: string; unidad: string;
  meta: number; menor: boolean; responsable: number; frecuencia: Frecuencia;
  inicio: string; fin: string; avances: Avance[];
};

const iso = (ms: number) => new Date(ms).toISOString().slice(0,10);
const dia = 86400000;
export function periodo(fecha: string, frecuencia: Frecuencia, salto = 0) {
  const d = new Date(fecha + 'T00:00:00Z');
  if (frecuencia === 'Semana') {
    const lunes = d.getTime() + (7 * salto - (d.getUTCDay() + 6) % 7) * dia;
    return { inicio: iso(lunes), fin: iso(lunes + 6 * dia) };
  }
  const mes = d.getUTCMonth() + salto;
  return { inicio: iso(Date.UTC(d.getUTCFullYear(), mes, 1)), fin: iso(Date.UTC(d.getUTCFullYear(), mes + 1, 0)) };
}

export function estado(o: Objetivo, hoy: string) {
  const ultimo = o.avances[0];
  if (hoy < o.inicio) return 'Programado';
  if (!ultimo) return hoy > o.fin ? 'Vencido sin dato' : 'Sin registrar';
  if (o.menor ? ultimo.valor <= o.meta : ultimo.valor >= o.meta) return 'En meta';
  return hoy > o.fin ? 'Fuera de meta' : 'Por alcanzar';
}

export function validarObjetivo(o: Objetivo, lista: Objetivo[]) {
  if (!o.nombre.trim() || !o.indicador.trim() || !o.unidad.trim() || !o.responsable || !o.proceso) return 'Complete el objetivo, el proceso, el indicador, la unidad y el responsable.';
  if (!Number.isFinite(o.meta) || o.meta < 0 || (!o.menor && o.meta === 0) || (o.unidad === '%' && o.meta > 100)) return 'Revise la meta. Use un valor positivo o un límite máximo de cero. Los porcentajes llegan hasta 100.';
  if (lista.some(x => x.id !== o.id && x.inicio === o.inicio && x.frecuencia === o.frecuencia && x.proceso === o.proceso && x.responsable === o.responsable && x.indicador.trim().toLowerCase() === o.indicador.trim().toLowerCase())) return 'Ya existe este indicador para la misma persona y período. Actualice su avance.';
  return '';
}

export function registrarAvance(o: Objetivo, avance: Avance, actor: number, gerente: boolean): Objetivo {
  if (!gerente && actor !== o.responsable) throw Error('Solo puede actualizar sus objetivos.');
  if (avance.fecha < o.inicio) throw Error('El período aún no empezó.');
  if (!Number.isFinite(avance.valor) || avance.valor < 0 || (o.unidad === '%' && avance.valor > 100)) throw Error('Revise la cantidad o porcentaje.');
  return { ...o, avances: [avance, ...o.avances] };
}

export function siguienteCodigo(tipo: string, procesos: Proceso[]) {
  const n = Math.max(0,...procesos.filter(p => p.codigo.startsWith(tipo+'.')).map(p => Number(p.codigo.slice(2))));
  return tipo + '.' + String(n+1).padStart(2,'0');
}
