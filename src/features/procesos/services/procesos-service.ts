// features/procesos/services/procesos-service.ts
// Lee y escribe los formatos en el esquema `procesos` de Supabase.
// Sin base conectada (npm run dev:demo / dev:vacio) usa un almacén en memoria con datos de ejemplo,
// para probar la página sin tocar Supabase.

import { DEMO_MODE } from '../../../lib/demo-mode';
import { isSupabaseConfigured, supabase } from '../../../lib/supabase';
import type { Datos } from '../domain/indicadores';
import { TABLAS, type NombreTabla, type Registro } from '../domain/tablas';
import { datosDemo } from './demo-procesos';

export class ProcesosNoDisponible extends Error {}

const TODAS: NombreTabla[] = ['contactos', 'casos', 'partes', 'entregas', 'encuestas', 'muestreos', 'no_conformidades', 'reclamos', 'lecciones', 'reuniones', 'acuerdos', 'metas'];

// ---------------------------------------------------------------- memoria (modo demo)
let memoria: Record<NombreTabla, Registro[]> | null = null;
function mem(): Record<NombreTabla, Registro[]> {
  if (!memoria) memoria = DEMO_MODE ? datosDemo() : Object.fromEntries(TODAS.map((t) => [t, []])) as unknown as Record<NombreTabla, Registro[]>;
  return memoria;
}
/** Solo para pruebas. */
export function reiniciarMemoria(datos?: Record<NombreTabla, Registro[]>) { memoria = datos ?? null; }

// ---------------------------------------------------------------- Supabase
// El esquema `procesos` no está en los tipos generados de public.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = () => (supabase as any).schema('procesos');

function traducirError(tabla: string, message: string, code?: string): Error {
  if (/schema|does not exist|not found|PGRST106|PGRST205/i.test(`${code ?? ''} ${message}`)) {
    return new ProcesosNoDisponible('El módulo de procesos aún no está instalado en esta base: falta correr la migración 20261204000001_procesos_calidad.sql y exponer el esquema «procesos».');
  }
  return new Error(`${tabla}: ${message}`);
}

export async function listar(tabla: NombreTabla): Promise<Registro[]> {
  const def = TABLAS[tabla];
  if (!isSupabaseConfigured()) {
    const filas = [...mem()[tabla]];
    const { key, asc } = def.orden;
    return filas.sort((a, b) => (String(a[key] ?? '') < String(b[key] ?? '') ? (asc ? -1 : 1) : (asc ? 1 : -1)));
  }
  const { data, error } = await db().from(tabla).select('*').order(def.orden.key, { ascending: def.orden.asc });
  if (error) throw traducirError(tabla, error.message, error.code);
  return (data ?? []) as Registro[];
}

export async function guardar(tabla: NombreTabla, registro: Registro): Promise<Registro> {
  const clave = TABLAS[tabla].clave ?? 'id';
  const limpio = Object.fromEntries(Object.entries(registro).map(([k, v]) => [k, v === '' ? null : v]));
  if (!isSupabaseConfigured()) {
    const filas = mem()[tabla];
    const i = filas.findIndex((f) => f[clave] !== undefined && f[clave] === limpio[clave]);
    if (i >= 0) { filas[i] = { ...filas[i], ...limpio }; return filas[i]; }
    const nuevo = clave === 'id' ? { ...limpio, id: Math.max(0, ...filas.map((f) => Number(f.id) || 0)) + 1 } : limpio;
    filas.push(nuevo); return nuevo;
  }
  const existe = limpio[clave] !== undefined && limpio[clave] !== null;
  const q = existe && clave === 'id'
    ? db().from(tabla).update(limpio).eq('id', limpio.id).select().single()
    : db().from(tabla).upsert(limpio, { onConflict: clave }).select().single();
  const { data, error } = await q;
  if (error) throw traducirError(tabla, error.message, error.code);
  return data as Registro;
}

export async function eliminar(tabla: NombreTabla, registro: Registro): Promise<void> {
  const clave = TABLAS[tabla].clave ?? 'id';
  if (!isSupabaseConfigured()) {
    memoria = { ...mem(), [tabla]: mem()[tabla].filter((f) => f[clave] !== registro[clave]) };
    return;
  }
  const { error } = await db().from(tabla).delete().eq(clave, registro[clave]);
  if (error) throw traducirError(tabla, error.message, error.code);
}

export async function cargarDatos(): Promise<Datos & { reuniones: Registro[]; lecciones: Registro[] }> {
  const filas = await Promise.all(TODAS.map((t) => listar(t)));
  return Object.fromEntries(TODAS.map((t, i) => [t, filas[i]])) as unknown as Datos & { reuniones: Registro[]; lecciones: Registro[] };
}
