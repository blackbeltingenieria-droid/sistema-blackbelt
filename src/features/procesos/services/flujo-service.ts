// Preparación de entregas y campañas. La demo las guarda en el navegador; producción, en la base, que vuelve a exigir el orden.
import { PRESENTACION } from '../../../lib/demo-mode';
import { supabase } from '../../../lib/supabase';
import type { AuthUser } from '../../auth/types';
import { llamarProcesos } from '../areas/dias-remoto';
import { identificar } from '../areas/remoto';
import { claveRonda, type Borrador, type Campana, type PasoCampana } from '../domain/flujo';
import * as demo from './flujo-demo';

export type EstadoFlujo = ReturnType<typeof demo.cargarFlujo>;
type Formatos = Parameters<typeof demo.cargarFlujo>[0]; type Caso = Formatos['casos'][number];
interface Preparacion { caso_id: number; parte_numero: number; ronda: number; revision: string }
type Reporte = Omit<Preparacion, 'revision'> & { id: number; fecha: string; sim: number; ia: number; archivado: boolean };

export async function leerFlujo(d: Formatos): Promise<EstadoFlujo> {
  if (PRESENTACION) return demo.cargarFlujo(d);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const db = (supabase as any).schema('procesos'); const abiertos = d.casos.filter((c) => c.estado === 'activo').map((c) => c.id);
  const [p, r, c] = await Promise.all([db.from('preparaciones').select('*').in('caso_id', abiertos), db.from('reportes_entrega').select('*').in('caso_id', abiertos).order('id', { ascending: false }), db.from('campanas').select('*').order('id', { ascending: false })]);
  if (p.error || r.error || c.error) throw Error('No se pudo leer el flujo. Revise su conexión y vuelva a intentarlo.');
  const borradores: Record<string, Borrador> = {};
  for (const x of p.data as Preparacion[]) borradores[claveRonda(x.caso_id, x.parte_numero, x.ronda)] = { revision: x.revision, mediciones: [] };
  for (const x of (r.data as Reporte[]).reverse()) borradores[claveRonda(x.caso_id, x.parte_numero, x.ronda)]?.mediciones.push({ fecha: x.fecha, sim: x.sim, ia: x.ia, archivado: x.archivado });
  return { borradores, campanas: (c.data as (Campana & { aprobado_por: number | null })[]).map((x) => ({ ...x, aprobo: x.aprobado_por ? identificar(x.aprobado_por) ?? 'Gerencia' : '' })) };
}
export const prepararEntrega = (user: AuthUser, d: Formatos, caso: Caso, dato: { revision: true } | { sim: number; ia: number; archivado: boolean }) => PRESENTACION ? demo.prepararEntrega(user, d, caso, dato)
  : llamarProcesos<void>('preparar_entrega', { caso: caso.id, datos: 'revision' in dato ? { paso: 'revision' } : { paso: 'reportes', ...dato } });
export const crearCampana = (user: AuthUser, d: Formatos, c: Pick<Campana, 'nombre' | 'canal' | 'objetivo' | 'presupuesto' | 'limite'>) => PRESENTACION ? demo.crearCampana(user, d, c) : llamarProcesos<void>('crear_campana', { datos: c });
export const pasoCampana = (user: AuthUser, d: Formatos, id: number, paso: PasoCampana, dato: Partial<Campana>) => PRESENTACION ? demo.pasoCampana(user, d, id, paso, dato) : llamarProcesos<void>('paso_campana', { campana: id, paso, datos: dato });
