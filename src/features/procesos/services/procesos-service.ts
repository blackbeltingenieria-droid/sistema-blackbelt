import { todas } from '../../../lib/paginar';
import { cargarPlan, objetivos } from './plan-demo';
import cierre from './cierre-demo.json';
import { revisar } from '../domain/revision';
import { calcularIndicadores, reemplazarMeta } from '../domain/indicadores';
import { CIERRE_DEMO, PRESENTACION } from '../../../lib/demo-mode';
import { mesDeLosEjemplos, trasladar } from '../../../lib/reloj';
import { validaGastos } from '../../equipo/datos/servicio';
import { addMonths, todayIso } from '../../../lib/autofill';
import { conservar, leerDemo } from '../../equipo/datos/almacen';
import type { AuthUser } from '../../auth/types';
import { acceso } from './perfiles';
import { permite } from '../domain/acceso';
import { saltaPaso } from '../domain/flujo';
// features/procesos/services/procesos-service.ts
// Lee y escribe los formatos en el esquema `procesos` de Supabase.
// Sin base conectada (npm run dev:demo / dev:vacio) usa un almacén en memoria con datos de ejemplo,
// para probar la página sin tocar Supabase.

import { DEMO_MODE } from '../../../lib/demo-mode';
import { isSupabaseConfigured, supabase } from '../../../lib/supabase';
import type { Acta } from '../domain/revision';
import type { Datos } from '../domain/indicadores';
import { TABLAS, type NombreTabla, type Registro } from '../domain/tablas';
import { datosDemo, metasMarcha } from './demo-procesos';
import { ID } from '../../equipo/datos/escenario';
import { marcha } from '../../demo/marcha-actual';

export class ProcesosNoDisponible extends Error {}

const DUPLICADO = 'Ese indicador ya tiene un valor registrado en ese mes: edita ese registro.';

const TODAS: NombreTabla[] = ['contactos', 'casos', 'partes', 'entregas', 'encuestas', 'muestreos', 'no_conformidades', 'reclamos', 'lecciones', 'reuniones', 'acuerdos', 'metas', 'mediciones', 'seguimiento'];

// ---------------------------------------------------------------- memoria (modo demo)
let memoria: Record<NombreTabla, Registro[]> | null = null;
/** Un proyecto recién acordado, para ver que sin contrato no avanza. */
function sinContrato(casos: Registro[]) {
  const codigo = `INV-${todayIso().slice(0, 4)}-900`; if (casos.some((c) => c.codigo === codigo)) return;
  casos.push({ id: Math.max(0, ...casos.map((c) => Number(c.id))) + 1, codigo, cliente: 'Cliente nuevo', servicio: 'SV-01', responsable: 'Teddy', responsable_id: ID.teddy, estado: 'activo', fecha_contrato: null, contrato_cotizacion_cronograma: false, anexo_rondas_cambios: false });
}
function mem(): Record<NombreTabla, Registro[]> {
  if (!memoria) {
    const previo = leerDemo<{ memoria: Record<NombreTabla, Registro[]>; actas: Acta[] }>('procesos');
    if (previo?.memoria) { actas.push(...previo.actas); memoria = previo.memoria; if (marcha) sinContrato(memoria.casos); return memoria; }
    if (marcha) {
      const m = memoria = { ...structuredClone(marcha.formatos), metas: metasMarcha() }; sinContrato(m.casos);
      Object.keys(marcha.semanas).slice(0, -1).forEach((periodo) => {
        const cierre = periodo + '-28';
        actas.push({ id: 'marcha-' + periodo, periodo, autor: 'Henry · Demo', creada_en: cierre + 'T15:00:00Z', decisiones: 'Se revisaron las metas y se repartieron los pendientes.',
          filas: structuredClone(revisar(calcularIndicadores({ ...m, plan: marcha!.objetivos }, periodo, periodo + '-31'), m.seguimiento, periodo)) });
      });
      return memoria;
    }
    memoria = DEMO_MODE ? trasladar(datosDemo()) : Object.fromEntries(TODAS.map((t) => [t, []])) as unknown as Record<NombreTabla, Registro[]>;
    if (CIERRE_DEMO) {
      for (const [nombre, filas] of Object.entries(trasladar(cierre.cambios))) {
        const tabla = nombre as NombreTabla;
        memoria[tabla] = [...structuredClone(filas), ...memoria[tabla].filter(f => !filas.some(r => r.id === f.id))];
      }
      const periodo = mesDeLosEjemplos();
      const indicadores = calcularIndicadores({...memoria, plan:objetivos}, periodo, periodo + '-15');
      actas.push({ id:'demo-diciembre', periodo, autor:'Henry · Demo', creada_en:periodo + '-15T15:00:00Z',
        decisiones:cierre.decisiones, filas:structuredClone(revisar(indicadores, memoria.seguimiento, periodo)) });
    }
  }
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
    return new ProcesosNoDisponible('El módulo de procesos aún no está instalado en esta base: falta revisar las migraciones del módulo y exponer el esquema «procesos».');
  }
  if (code === 'P4110') return new Error(message); // Orden de pasos: la base ya explica qué falta.
  if (code === '23505' && tabla === 'mediciones') return new Error(DUPLICADO);
  return new Error(`${tabla}: ${message}`);
}

async function listar(tabla: NombreTabla, actor: Awaited<ReturnType<typeof acceso>>): Promise<Registro[]> {
  const def = TABLAS[tabla];
  if (tabla === 'casos' && actor.perfil === 'calidad') {
    if (!isSupabaseConfigured()) return mem().casos.map(({ id, codigo, cliente }) => ({ id, codigo, cliente }));
    const { data, error } = await db().rpc('referencias_casos');
    if (error) throw new Error('No se pudieron consultar las referencias de casos.');
    return data;
  }
  if (!isSupabaseConfigured()) {
    const filas = mem()[tabla].filter((f) => !(tabla === 'mediciones' && f.indicador === 'E.01.I01') && permite(actor, tabla, f, mem().casos));
    const { key, asc } = def.orden;
    return filas.sort((a, b) => (String(a[key] ?? '') < String(b[key] ?? '') ? (asc ? -1 : 1) : (asc ? 1 : -1)));
  }
  const { data, error } = await todas<Registro>((desde, hasta) => db().from(tabla).select('*', { count: 'exact' }).order(def.orden.key, { ascending: def.orden.asc }).order(def.clave ?? 'id').range(desde, hasta));
  if (error) throw traducirError(tabla, error.message, error.code);
  return data;
}

export async function guardar(user: AuthUser, tabla: NombreTabla, registro: Registro): Promise<Registro> {
  if (DEMO_MODE && tabla === 'mediciones' && registro.indicador === 'E.01.I01') throw Error('El cumplimiento se calcula desde Objetivos.');
  const actor = await acceso(user);
  if (!isSupabaseConfigured()) {
    const original = registro.id == null ? undefined : mem()[tabla].find((f) => f.id === registro.id);
    if (original && tabla === 'seguimiento' && !actor.gerente) {
      const cambios = Object.keys(registro).filter((k) => (original[k] ?? '') !== (registro[k] ?? ''));
      if (cambios.some((k) => !['avance_pct', 'notas', 'evidencia'].includes(k))) throw new Error('Solo gerencia puede modificar el encargo o su plazo.');
    }
    if ((registro.id != null && !original) || (original && !permite(actor, tabla, original, mem().casos, true))
      || !permite(actor, tabla, registro, mem().casos, true)) throw new Error('No tiene acceso a este registro.');
    const salto = PRESENTACION ? saltaPaso(tabla, registro, original, mem(), todayIso()) : null;
    if (salto) throw new Error(salto);
  }
  const def = TABLAS[tabla];
  const clave = def.clave ?? 'id';
  const limpio = Object.fromEntries(Object.entries(registro).map(([k, v]) => [k, v === '' ? null : v]));
  // Las correcciones identifican la medición por su id.
  const mismaUnica = (f: Registro) => !!def.unica && def.unica.every((k) => f[k] === limpio[k]);
  if (!isSupabaseConfigured()) {
    const filas = mem()[tabla];
    const i = filas.findIndex((f) => f[clave] !== undefined && f[clave] === limpio[clave]);
    if (def.unica) {
      const j = filas.findIndex((f, k) => k !== i && mismaUnica(f));
      if (j >= 0) throw new Error(DUPLICADO);
    }
    if (tabla === 'metas' && PRESENTACION && limpio.estado === 'aprobada' && !validaGastos(user.id)) {
      const igual = i >= 0 && filas[i].estado === 'aprobada' && ['verde', 'amarillo', 'sentido'].every((k) => String(filas[i][k]) === String(limpio[k]));
      if (!igual) throw new Error('Solo Gerencia aprueba una meta o cambia una aprobada. Guárdela como provisional.');
    }
    if (i >= 0 && tabla === 'metas') { filas[i] = reemplazarMeta(filas[i], limpio, addMonths(todayIso().slice(0, 7) + '-01', -1).slice(0, 7)); return filas[i]; }
    if (i >= 0) { filas[i] = { ...filas[i], ...limpio }; return filas[i]; }
    const nuevo = clave === 'id' ? { ...limpio, id: Math.max(0, ...filas.map((f) => Number(f.id) || 0)) + 1 } : limpio;
    filas.push(nuevo); return nuevo;
  }
  const existe = limpio[clave] !== undefined && limpio[clave] !== null;
  const q = existe && clave === 'id'
    ? db().from(tabla).update(limpio).eq('id', limpio.id).select().single()
    : def.unica
      ? db().from(tabla).insert(limpio).select().single()
      : db().from(tabla).upsert(limpio, { onConflict: clave }).select().single();
  const { data, error } = await q;
  if (error) throw traducirError(tabla, error.message, error.code);
  return data as Registro;
}

export async function eliminar(user: AuthUser, tabla: NombreTabla, registro: Registro): Promise<void> {
  if (!(await acceso(user)).gerente) throw new Error('Solo gerencia puede eliminar registros.');
  const clave = TABLAS[tabla].clave ?? 'id';
  if (!isSupabaseConfigured()) {
    memoria = { ...mem(), [tabla]: mem()[tabla].filter((f) => f[clave] !== registro[clave]) };
    return;
  }
  const { error } = await db().from(tabla).delete().eq(clave, registro[clave]);
  if (error) throw traducirError(tabla, error.message, error.code);
}

export async function cargarDatos(user: AuthUser): Promise<Datos & { gerente: boolean; reuniones: Registro[]; lecciones: Registro[]; seguimiento: Registro[] }> {
  const actor = await acceso(user);
  const [filas] = await Promise.all([Promise.all(TODAS.map((t) => listar(t, actor))), cargarPlan(user.id)]);
  return { gerente: actor.gerente, plan:actor.gerente ? [...objetivos] : undefined, ...Object.fromEntries(TODAS.map((t, i) => [t, filas[i]])) } as unknown as Datos & { gerente: boolean; reuniones: Registro[]; lecciones: Registro[]; seguimiento: Registro[] };
}

const actas: Acta[] = [];
if (PRESENTACION) conservar('procesos', () => (memoria ? { memoria, actas } : leerDemo('procesos')));

export async function listarActas(user: AuthUser, periodo: string): Promise<Acta[]> {
  if (!(await acceso(user)).gerente) return [];
  if (!isSupabaseConfigured()) return actas.filter((a) => a.periodo === periodo);
  const { data, error } = await db().from('revisiones').select('*').eq('periodo', periodo).order('creada_en', { ascending: false });
  if (error) throw new Error('No se pudieron consultar las actas del periodo.');
  return data;
}

export async function guardarActa(user: AuthUser, contenido: Omit<Acta, 'creada_en'>): Promise<Acta> {
  if (!(await acceso(user)).gerente) throw new Error('Solo gerencia puede guardar actas.');
  if (!isSupabaseConfigured()) {
    const acta = structuredClone({ ...contenido, creada_en: new Date().toISOString() });
    actas.unshift(acta);
    return acta;
  }
  const { data, error } = await db().from('revisiones').insert(contenido).select().single();
  if (error) throw new Error('No se pudo guardar el acta. Revise los permisos y la instalación del módulo.');
  return data;
}
