import { demoUsers } from '../../demo/demo-data';
import type { AuthUser } from '../../auth/types';
import { isSupabaseConfigured, supabase } from '../../../lib/supabase';


export const areas = {
  gerencia: 'Gerencia',
  calidad: 'Procesos y calidad',
  investigacion: 'Gestión de alianzas e investigación',
  marketing: 'Marca y marketing',
  general: 'Solo asignaciones',
};
export type Perfil = keyof typeof areas;
export type Perfiles = Record<number, Perfil>;

const ejemplos: Perfiles = {};
const rolesDemo: Record<string, Perfil> = { henry:'gerencia', johann:'gerencia', teddy:'investigacion', jeferson:'marketing' };
for (const persona of demoUsers ?? []) {
  ejemplos[persona.id] = rolesDemo[persona.email.split('@')[0]] ?? 'general';
}

// El esquema procesos todavía no figura en los tipos generados de Supabase.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const esquema = () => (supabase as any).schema('procesos');
const tabla = () => esquema().from('perfiles');

export async function consultarPerfiles(user: AuthUser): Promise<Perfiles> {
  if (!isSupabaseConfigured()) return ejemplos[user.id] === 'gerencia'
    ? { ...ejemplos } : { [user.id]: ejemplos[user.id] ?? 'general' };
  const { data, error } = await tabla().select('usuario_id,perfil');
  if (error) throw new Error('No se pudieron consultar los perfiles de procesos.');
  const perfiles: Perfiles = {};
  for (const fila of data) perfiles[fila.usuario_id] = fila.perfil;
  if (user.role === 'admin') {
    const { data: gerente, error: fallo } = await esquema().rpc('es_gerente');
    if (fallo) throw new Error('No se pudo verificar la cuenta de gerencia.');
    if (gerente) perfiles[user.id] = 'gerencia';
  }
  return perfiles;
}

export async function asignarPerfil(actor: AuthUser, usuario: number, perfil: Perfil) {
  if (!(await acceso(actor)).gerente || actor.id === usuario || perfil === 'gerencia') throw new Error('Asignación no autorizada.');
  if (!isSupabaseConfigured()) {
    if (ejemplos[usuario] === 'gerencia') throw new Error('La cuenta de gerencia conserva su perfil.');
    ejemplos[usuario] = perfil;
    return;
  }
  const { error } = await tabla().upsert({ usuario_id: usuario, perfil }).select('usuario_id').single();
  if (error) throw new Error('No se pudo guardar el perfil.');
}

export async function acceso(user: AuthUser) {
  const perfiles = await consultarPerfiles(user);
  const perfil = perfiles[user.id] ?? 'general';
  return { id: user.id, perfil, gerente: user.role === 'admin' && perfil === 'gerencia' };
}
