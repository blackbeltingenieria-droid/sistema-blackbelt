// features/equipo/dominio/avisos.ts
// Qué se avisa, a quién y cuándo. Un solo correo por persona y día, con clave única para no repetirlo.

import { addDays } from '../../../lib/autofill';
import { actividadesActivas, lunes, puntualidad, semanaDe, sinRegistro, situacion, vencida, entregablesAprobados } from './indicadores';
import { accesoVigente, perfilDe, puede, supervisaProyecto } from './permisos';
import type { Envio, Estado } from './tipos';

export interface Aviso { clave: string; personaId: number; asunto: string; lineas: string[] }
export interface DatosGerencia { gastosPorValidar: number; importePorValidar: number; costoMes: number; costoMesAnterior: number; areaMayor: string }

const cuenta = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;
const fecha = (s: string) => s.split('-').reverse().slice(0, 2).join('/');

/**
 * Lunes: resumen de la semana. Resto de días hábiles: solo si algo vence mañana, venció ayer o llegó una observación.
 * Sin nada que hacer no se envía nada. Fines de semana, tampoco.
 */
export function avisosDelDia(e: Estado, hoy: string, gerencia?: DatosGerencia): Aviso[] {
  const dia = new Date(hoy).getUTCDay();
  if (dia === 0 || dia === 6) return [];
  const esLunes = dia === 1;
  const avisos: Aviso[] = [];
  for (const p of e.personas.filter((x) => accesoVigente(x, hoy) && x.acceso.estado !== 'sin_acceso')) {
    const lineas: string[] = [];
    const mias = actividadesActivas(e).filter((a) => a.asignadoId === p.id && ['pendiente', 'en_proceso', 'observado'].includes(a.estado));
    for (const a of mias) {
      if (a.estado === 'observado') { if (esLunes || e.entregas.some((x) => x.actividadId === a.id && x.revisada === addDays(hoy, -1))) lineas.push(`Corregir: ${a.titulo}`); }
      else if (esLunes && a.entrega < hoy) lineas.push(`Atrasada desde el ${fecha(a.entrega)}: ${a.titulo}`);
      else if (esLunes && a.entrega <= addDays(hoy, 6)) lineas.push(`Para el ${fecha(a.entrega)}: ${a.titulo}`);
      else if (!esLunes && a.entrega === addDays(hoy, 1)) lineas.push(`Vence mañana: ${a.titulo}`);
      else if (!esLunes && a.entrega === addDays(hoy, -1)) lineas.push(`Venció ayer: ${a.titulo}`);
    }
    for (const a of e.acuerdos.filter((x) => x.responsableId === p.id && !x.cumplido)) {
      if (a.limite === addDays(hoy, 1) || (esLunes && a.limite <= addDays(hoy, 6))) lineas.push(`Acuerdo para el ${fecha(a.limite)}: ${a.texto}`);
    }
    if (esLunes && puede(p, 'revisar') && perfilDe(p.perfil).alcance !== 'organizacion') {
      const dirigidos = e.proyectos.filter((x) => x.estado === 'activo' && supervisaProyecto(p, x));
      const ids = new Set(e.actividades.filter((a) => dirigidos.some((x) => x.id === a.proyectoId)).map((a) => a.id));
      const cola = e.entregas.filter((x) => x.estado === 'por_revisar' && ids.has(x.actividadId)).length;
      if (cola) lineas.unshift(`Tiene ${cola} ${cola === 1 ? 'entrega' : 'entregas'} por revisar`);
      const tarde = dirigidos.filter((x) => situacion(e, x, hoy) === 'atrasado');
      if (tarde.length) lineas.push(`Proyectos atrasados: ${tarde.map((x) => x.nombre).join(', ')}`);
    }
    if (esLunes && perfilDe(p.perfil).alcance === 'organizacion') lineas.unshift(...informeSemanal(e, hoy, gerencia));
    if (lineas.length) avisos.push({ clave: `${hoy}:${p.id}`, personaId: p.id, asunto: esLunes ? 'Su semana en BLACKBELT' : 'Pendientes de hoy', lineas });
  }
  return avisos;
}

/** Informe del lunes: resultados de la semana pasada y decisiones de esta. */
export function informeSemanal(e: Estado, hoy: string, g?: DatosGerencia): string[] {
  const anterior = semanaDe(addDays(lunes(hoy), -7));
  const activos = e.proyectos.filter((p) => p.estado === 'activo');
  const atrasados = activos.filter((p) => situacion(e, p, hoy) === 'atrasado');
  const aprobados = entregablesAprobados(e, anterior).length;
  const plazo = puntualidad(e, e.actividades.filter((a) => a.entrega >= anterior.inicio && a.entrega <= anterior.fin), hoy);
  const vencidos = actividadesActivas(e).filter((a) => vencida(a, hoy)).length;
  const faltan = sinRegistro(e, addDays(hoy, -7));
  const soles = (n: number) => `S/ ${n.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const lineas = [];
  if (g) {
    if (g.gastosPorValidar) lineas.push(`Decidir: ${cuenta(g.gastosPorValidar, 'gasto', 'gastos')} por validar, ${soles(g.importePorValidar)}`);
    lineas.push(`Costo validado del mes: ${soles(g.costoMes)} (mes anterior a la misma fecha: ${soles(g.costoMesAnterior)}). Mayor costo: ${g.areaMayor}`);
  }
  if (atrasados.length) lineas.push(`Decidir: ${cuenta(atrasados.length, 'proyecto atrasado', 'proyectos atrasados')} (${atrasados.map((p) => p.nombre).join(', ')}) con ${cuenta(vencidos, 'actividad vencida', 'actividades vencidas')}`);
  lineas.push(`Semana pasada: ${cuenta(aprobados, 'entregable aprobado', 'entregables aprobados')}; ${plazo.den ? `${plazo.num} de ${plazo.den} entregas a tiempo` : 'sin entregas previstas'}`);
  if (faltan.length) lineas.push(`Sin registro la semana pasada: ${faltan.map((p) => p.nombre.split(' ')[0]).join(', ')}`);
  return lineas;
}

const MAX_INTENTOS = 3;
/** Envío simulado: no repite lo ya enviado y reintenta lo fallido hasta tres veces. */
export function simularEnvio(previos: Envio[], avisos: Aviso[], ahora: string, falla: (a: Aviso) => boolean = () => false): Envio[] {
  const lista = [...previos];
  for (const a of avisos) {
    const i = lista.findIndex((x) => x.clave === a.clave);
    if (i >= 0 && (lista[i].estado === 'simulado' || lista[i].intentos >= MAX_INTENTOS)) continue;
    const mal = falla(a);
    const fila: Envio = { clave: a.clave, fecha: ahora, personaId: a.personaId, asunto: a.asunto, intentos: (i >= 0 ? lista[i].intentos : 0) + 1, estado: mal ? 'fallido' : 'simulado', error: mal ? 'Falla simulada del servicio de correo' : '' };
    if (i >= 0) lista[i] = fila; else lista.push(fila);
  }
  return lista;
}
