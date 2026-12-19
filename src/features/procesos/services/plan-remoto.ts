import { isSupabaseConfigured, supabase } from '../../../lib/supabase';
import type { Objetivo, Proceso } from '../domain/objetivos';
import type { Mensaje } from './seguimiento-demo';

export type PlanRemoto = {
  objetivos: Objetivo[];
  personas: {id:number; nombre:string}[];
  procesos: Proceso[];
  mensajes: Mensaje[];
};

// El esquema procesos no está incluido en los tipos generados de public.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const esquema = () => (supabase as any).schema('procesos');
export async function leerPlan():Promise<PlanRemoto> {
  const {data,error} = await esquema().rpc('leer_plan');
  if (error || !data) throw Error('No se pudieron cargar los objetivos. Actualice la página para volver a intentarlo.');
  return data;
}

export async function persistir(accion:'proceso'|'objetivo'|'avance'|'mensaje'|'leido',datos:object) {
  if (!isSupabaseConfigured()) return null;
  const {data,error} = await esquema().rpc('cambiar_plan',{accion,datos});
  if (error?.code==='23505') throw Error('Ya existe ese registro. Actualice la página y revise el plan.');
  if (error || !data) throw Error('No se pudo guardar. Revise sus permisos y actualice la página para consultar los últimos cambios.');
  return Number(data);
}
