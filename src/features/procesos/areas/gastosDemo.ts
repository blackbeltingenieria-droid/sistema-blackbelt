// Gastos que nacen en Procesos o Investigación. Hay UN solo libro (Finanzas): aquí se crean, corrigen, anulan y validan
// sus filas, y todo lo demás (costo del área, del proceso y del proyecto) se calcula leyéndolas.
import { comprobarBanco } from '../../movements/domain/operaciones';
import { SEED_AREAS, SEED_BUSINESS_UNITS, SEED_COST_CATEGORIES } from '../../catalogs/services/seed-data';
import { editarLibroDemo, getMovements } from '../../movements/services/movement-service';
import type { Adjunto, EnrichedMovement, MovementFormValues, PasoGasto, VinculoDemo } from '../../movements/types';
import type { DbMovement } from '../../../types/database';
import { computeControl, isEligible } from '../../movements/domain/movement-rules';
import { alcanceGastos, anotarGasto, autorizarGasto, autorizarValidacion } from '../../equipo/datos/servicio';
import { AREA_INVESTIGACION } from '../../equipo/dominio/tipos';
import { CATEGORIA_PERSONAL, type GastoProyecto } from '../../equipo/dominio/costos';
import { addDays } from '../../../lib/autofill';
import { ahora } from '../../../lib/reloj';
import { asignaciones, grupoDe, procesosUnicos, type Encargo } from './modelo';

export interface GastoNuevo { concepto: string; importe: string; fecha: string; categoria: number; metodo: string; numero: string; operacion?: string; archivo?: Adjunto }
export type Gasto = { id: number } | GastoNuevo;
type Fila = DbMovement & { procesoDemo?: VinculoDemo; operacion?: string };

export const areaDe = (m: DbMovement) => grupoDe(SEED_AREAS.find((a) => a.id === m.area_id)?.code ?? '');
export const estado = (m: EnrichedMovement) => (m.procesoDemo?.anulado ? 'Anulado' : isEligible(m) ? 'Validado'
  : m.procesoDemo?.observacion ? 'Observado' : m.control === 'OK' ? 'Por validar' : 'Revisar clasificación');
export const porValidar = (m: Fila) => !!m.procesoDemo && !m.procesoDemo.anulado && m.status === 'BORRADOR';
export const vinculado = (m: Fila, id: string, semana: string) => m.procesoDemo?.tarea === id && m.procesoDemo.semana === semana && !m.procesoDemo.anulado;
/** La fecha del gasto decide el mes contable. Una semana puede tener gastos de dos meses. */
export const fechaDeSemana = (fecha: string, semana: string) => fecha.slice(0, 7) === semana.slice(0, 7) || (fecha >= semana && fecha <= addDays(semana, 6));
export const disponible = (m: Fila, a: Encargo, semana: string) => !m.procesoDemo && m.record_type === 'COSTO_RECONOCIDO'
  && fechaDeSemana(m.movement_date, semana) && areaDe(m) === grupoDe(a.area)
  && asignaciones.some((t) => t.persona === a.persona && SEED_AREAS.find((x) => x.code === t.area)?.id === m.area_id)
  && (!['henry', 'johann', 'teddy', 'jeferson'].includes(m.responsible?.toLowerCase() ?? '') || m.responsible?.toLowerCase() === a.persona.toLowerCase());
/** Movimientos del área de investigación que todavía no pertenecen a un proyecto. */
export const disponibleProyecto = (m: Fila) => !m.procesoDemo && m.record_type === 'COSTO_RECONOCIDO' && areaDe(m) === AREA_INVESTIGACION && m.cost_category_id !== CATEGORIA_PERSONAL;
/** El costo del proyecto ya incluye al personal por sus horas: aceptar aquí una planilla la contaría dos veces. */
function sinPersonal(categoria: number) {
  if (categoria === CATEGORIA_PERSONAL) throw Error('El personal ya cuenta en el proyecto por sus horas. Registre su pago en Finanzas.');
}
export const comoGastoProyecto = (m: EnrichedMovement): GastoProyecto =>
  ({ id: m.id, importe: m.amount, proyectoId: m.procesoDemo?.anulado ? null : m.procesoDemo?.proyectoId ?? null, validado: isEligible(m), categoria: m.cost_category_id, fecha: m.movement_date });

const vigentes = (filas: Fila[]) => filas.filter((m) => !m.procesoDemo?.anulado);
const paso = (actorId: number, accion: string, detalle = ''): PasoGasto => ({ fecha: ahora().toISOString(), actorId, accion, detalle });
const TIPOS = ['image/jpeg', 'image/png', 'application/pdf'];

/** Lee el comprobante. Hasta 300 KB se conserva completo en la demo; si pesa más, solo sus datos. */
export async function leerAdjunto(f: File): Promise<Adjunto> {
  if (!TIPOS.includes(f.type) || f.size > 5_000_000) throw new Error('Adjunte un PDF, JPG o PNG de hasta 5 MB.');
  const datos = f.size > 300_000 ? null : await new Promise<string>((ok, mal) => {
    const l = new FileReader(); l.onload = () => ok(String(l.result)); l.onerror = () => mal(new Error('No se pudo leer el archivo.')); l.readAsDataURL(f);
  });
  return { nombre: f.name, tipo: f.type, tamano: f.size, datos };
}

function comprobar(g: GastoNuevo, hoy: string) {
  if (g.concepto.trim().length < 3) throw Error('Escriba en qué se gastó.');
  if (!(Number(g.importe) > 0) || Math.abs(Number(g.importe) * 100 - Math.round(Number(g.importe) * 100)) > 1e-6) throw Error('Revise el monto: use hasta dos decimales.');
  if (!g.fecha || g.fecha > hoy) throw Error('La fecha del gasto no puede ser futura.');
  if (!SEED_COST_CATEGORIES.some((c) => c.id === g.categoria)) throw Error('Seleccione la categoría.');
}
function valoresDe(g: GastoNuevo, codigoArea: string, responsable: string, nota: string): MovementFormValues {
  const area = SEED_AREAS.find((x) => x.code === codigoArea)!;
  const unidad = SEED_BUSINESS_UNITS.find((x) => (area.business_unit_id ? x.id === area.business_unit_id : x.code === 'CORP'))!;
  return { movement_date: g.fecha, amount: Number(g.importe), area_id: area.id, business_unit_id: unidad.id,
    expense_class: unidad.code === 'CORP' ? 'COMPARTIDO' : 'DIRECTO', cost_category_id: g.categoria, record_type: 'COSTO_RECONOCIDO', status: 'BORRADOR',
    detail: g.concepto.trim(), payment_method: g.metodo || null, responsible: responsable, project_id: null, counterparty: null,
    voucher_number: g.numero.trim() || null, notes: nota, operacion: g.operacion?.trim() };
}

export function registrarGastos(actorId: number, a: Encargo, semana: string, gastos: Gasto[], hoy: string) {
  const yo = autorizarGasto(actorId, null);
  editarLibroDemo((filas, crear) => {
    for (const g of gastos) {
      const enlace: VinculoDemo = { tarea: a.id, semana, persona: a.persona, personaId: yo.id };
      if ('id' in g) {
        const m = filas.find((x) => x.id === g.id);
        if (!m || !disponible(m, a, semana)) throw Error('Seleccione un gasto disponible. Cada movimiento solo puede vincularse una vez.');
        m.procesoDemo = { ...enlace, existente: true, historial: [paso(yo.id, 'Vinculó el gasto')] };
        continue;
      }
      comprobar(g, hoy);
      if (!fechaDeSemana(g.fecha, semana)) throw Error('La fecha debe ser de esa semana o de su mes.');
      const valores = valoresDe(g, a.area, a.persona, `Procesos · ${a.codigo} · ${semana}`);
      comprobarBanco(valores, vigentes(filas), false, true);
      crear(valores).procesoDemo = { ...enlace, archivo: g.archivo, historial: [paso(yo.id, 'Registró el gasto')] };
    }
  });
}

/** Gasto de un proyecto de investigación: nuevo, o uno de Finanzas que se vincula sin duplicarlo. */
export function registrarGastoProyecto(actorId: number, proyecto: { id: number; codigo: string }, g: Gasto, hoy: string) {
  const yo = autorizarGasto(actorId, proyecto.id);
  const enlace: VinculoDemo = { tarea: `${AREA_INVESTIGACION}/M.02`, semana: hoy, persona: yo.nombre, personaId: yo.id, proyectoId: proyecto.id };
  let id = 0;
  editarLibroDemo((filas, crear) => {
    if ('id' in g) {
      const m = filas.find((x) => x.id === g.id);
      if (!m || !disponibleProyecto(m)) throw Error('Ese gasto ya está vinculado o no pertenece a Investigación.');
      m.procesoDemo = { ...enlace, existente: true, historial: [paso(yo.id, 'Vinculó el gasto')] };
      id = m.id; return;
    }
    comprobar(g, hoy); sinPersonal(g.categoria);
    const valores = valoresDe(g, AREA_INVESTIGACION, yo.nombre, `Investigación · ${proyecto.codigo}`);
    comprobarBanco(valores, vigentes(filas), false, true);
    const nuevo = crear(valores);
    nuevo.procesoDemo = { ...enlace, archivo: g.archivo, historial: [paso(yo.id, 'Registró el gasto')] };
    id = nuevo.id;
  });
  anotarGasto(actorId, id, 'Registró un gasto', proyecto.codigo);
}

const propio = (m: Fila | undefined, actorId: number, nombre: string) =>
  !!m?.procesoDemo && (m.procesoDemo.personaId ? m.procesoDemo.personaId === actorId : nombre.startsWith(m.procesoDemo.persona));

/** El responsable corrige su gasto mientras no esté validado; vuelve a la bandeja de Gerencia. */
export function corregirGasto(actorId: number, id: number, g: GastoNuevo, hoy: string) {
  const yo = autorizarGasto(actorId, null);
  editarLibroDemo((filas) => {
    const m = filas.find((x) => x.id === id);
    if (!propio(m, actorId, yo.nombre)) throw Error('Solo puede corregir sus propios gastos.');
    if (!porValidar(m!)) throw Error('Este gasto ya no se puede corregir. Pida a Gerencia que lo anule.');
    if (m!.procesoDemo!.existente) throw Error('Este movimiento se registró en Finanzas. Corríjalo allí o quite el vínculo.');
    comprobar(g, hoy); if (m!.procesoDemo!.proyectoId) sinPersonal(g.categoria);
    const antes = `${m!.detail} · S/ ${m!.amount.toFixed(2)}`;
    const cambios = { movement_date: g.fecha, amount: Number(g.importe), detail: g.concepto.trim(), cost_category_id: g.categoria, payment_method: g.metodo || null, voucher_number: g.numero.trim() || null, operacion: g.operacion?.trim() };
    comprobarBanco({ ...m!, ...cambios }, vigentes(filas).filter((x) => x.id !== id), false, true);
    Object.assign(m!, cambios);
    m!.procesoDemo = { ...m!.procesoDemo!, archivo: g.archivo ?? m!.procesoDemo!.archivo, observacion: undefined, historial: [...(m!.procesoDemo!.historial ?? []), paso(actorId, 'Corrigió el gasto', `Antes: ${antes}`)] };
  });
  anotarGasto(actorId, id, 'Corrigió un gasto', '');
}

/** Anular no borra: la fila queda en el historial y deja de contar. Lo validado solo lo anula Gerencia. */
export function anularGasto(actorId: number, id: number, motivo: string) {
  if (motivo.trim().length < 5) throw Error('Explique por qué se anula.');
  editarLibroDemo((filas) => {
    const m = filas.find((x) => x.id === id);
    if (!m?.procesoDemo || m.procesoDemo.anulado) throw Error('Este gasto ya no está disponible.');
    const historial = [...(m.procesoDemo.historial ?? [])];
    if (m.status === 'VALIDADO') autorizarValidacion(actorId);
    else {
      let gerencia = true;
      try { autorizarValidacion(actorId); } catch { gerencia = false; }
      if (!gerencia && !propio(m, actorId, autorizarGasto(actorId, null).nombre)) throw Error('Solo puede anular sus propios gastos.');
    }
    if (m.procesoDemo.existente) { delete m.procesoDemo; return; } // El movimiento de Finanzas sigue intacto; solo se quita el enlace.
    m.status = 'BORRADOR';
    m.procesoDemo = { ...m.procesoDemo, anulado: motivo.trim(), historial: [...historial, paso(actorId, 'Anuló el gasto', motivo.trim())] };
  });
  anotarGasto(actorId, id, 'Anuló un gasto', motivo.trim());
}

/** Validar u observar: exclusivo de Gerencia. */
export function revisar(actorId: number, id: number, observacion = '') {
  autorizarValidacion(actorId);
  editarLibroDemo((filas) => {
    const m = filas.find((x) => x.id === id);
    if (!m || !porValidar(m)) throw Error('Este gasto ya no está pendiente.');
    const unidad = SEED_BUSINESS_UNITS.find((x) => x.id === m.business_unit_id);
    if (!observacion) {
      if (m.procesoDemo!.observacion) throw Error('Está observado: espere la corrección del responsable.');
      if (!unidad || computeControl(m, unidad.code) !== 'OK') throw Error('Corrija la clasificación antes de validar.');
      comprobarBanco(m, vigentes(filas).filter((x) => x.id !== m.id), false);
      m.status = 'VALIDADO';
    }
    m.procesoDemo = { ...m.procesoDemo!, observacion: observacion || undefined, historial: [...(m.procesoDemo!.historial ?? []), paso(actorId, observacion ? 'Observó' : 'Validó', observacion)] };
  });
  anotarGasto(actorId, id, observacion ? 'Observó un gasto' : 'Validó un gasto', observacion);
}

/** Movimientos que `actorId` puede consultar: Gerencia y Administración, todos; el resto, los suyos y los que puede vincular. */
export async function movimientosPara(actorId: number): Promise<EnrichedMovement[]> {
  const todos = await getMovements();
  const alcance = alcanceGastos(actorId);
  if (alcance.todos) return todos;
  const propias = procesosUnicos.filter((t) => alcance.nombre.startsWith(t.persona)).map((t) => grupoDe(t.area));
  return todos.filter((m) => (m.procesoDemo ? propio(m, actorId, alcance.nombre)
    : alcance.registra && m.record_type === 'COSTO_RECONOCIDO' && propias.includes(areaDe(m))));
}
