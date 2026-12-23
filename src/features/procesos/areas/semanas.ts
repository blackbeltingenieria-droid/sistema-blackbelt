// Registros semanales por proceso de la demo. M.02 no se escribe aquí: se calcula con lo registrado en Investigación.
import { PRESENTACION } from '../../../lib/demo-mode';
import { addMonths, todayIso } from '../../../lib/autofill';
import { mesDeLosEjemplos } from '../../../lib/reloj';
import { guardarDemo, leerDemo } from '../../equipo/datos/almacen';
import { semanaInvestigacion } from '../../equipo/datos/servicio';
import { marcha } from '../../demo/marcha-actual';
import { repartir } from './dias';
import { demoRegistros, procesosUnicos, semanas, type Registro } from './modelo';

const memoria = new Map<string, Registro[]>();
export const DERIVADO = 'M.02';
const tareaDerivada = () => procesosUnicos.find((t) => t.codigo === DERIVADO)!;

function guardados(mes: string): Registro[] {
  if (!memoria.has(mes)) {
    const conEjemplos = mes >= addMonths(`${mesDeLosEjemplos()}-01`, -5).slice(0, 7) && mes <= mesDeLosEjemplos();
    const filas = leerDemo<Registro[]>(`semanas.${mes}`) ?? (marcha ? marcha.semanas[mes] ?? [] : conEjemplos ? demoRegistros(mes, todayIso(), PRESENTACION) : []);
    memoria.set(mes, PRESENTACION ? filas.map((r) => (r.dias ? r : { ...r, dias: repartir(r, procesosUnicos.find((t) => t.id === r.id)?.persona ?? '', todayIso()) })) : filas);
  }
  return memoria.get(mes)!;
}
export function cargarMes(mes: string): Registro[] {
  const filas = guardados(mes);
  if (!PRESENTACION) return filas;
  const t = tareaDerivada();
  const derivadas = semanas(mes).filter((s) => s <= todayIso()).flatMap((s): Registro[] => {
    const r = semanaInvestigacion(s);
    return r ? [{ id: t.id, semana: s, cantidad: r.aprobados, horas: r.horas, costo: r.costo, gasto: 0, actividades: r.tipos, nota: 'Calculado desde Investigación', fecha: r.ultima }] : [];
  });
  return [...filas.filter((r) => r.id !== t.id), ...derivadas];
}
/** Relee lo guardado y rechaza el cambio si alguien modificó ese registro después de abrirlo. */
export function vigentes(mes: string, r: Registro): Registro[] {
  if (PRESENTACION) memoria.delete(mes);
  const filas = cargarMes(mes); const actual = filas.find((x) => x.id === r.id && x.semana === r.semana);
  if (PRESENTACION && (actual?.version ?? 0) !== (r.version ?? 0)) throw new Error('Este registro cambió en otra ventana. Vuelva a abrir la semana para ver el dato actual y corregirlo.');
  return filas;
}
export function guardarMes(mes: string, filas: Registro[]) {
  const propias = PRESENTACION ? filas.filter((r) => r.id !== tareaDerivada().id) : filas;
  guardarDemo(`semanas.${mes}`, propias);
  memoria.set(mes, propias);
}
