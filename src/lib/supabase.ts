import { createClient } from '@supabase/supabase-js';
import type { Database } from '../types/database';
import { DEMO_MODE, EMPTY_MODE } from './demo-mode';

const supabaseUrl = DEMO_MODE ? 'https://placeholder.supabase.co' :
  (import.meta.env.VITE_SUPABASE_URL as string) || 'https://placeholder.supabase.co';
const supabaseAnonKey = DEMO_MODE ? 'placeholder-anon-key' :
  (import.meta.env.VITE_SUPABASE_ANON_KEY as string) || 'placeholder-anon-key';

export const supabase = createClient<Database>(supabaseUrl, supabaseAnonKey, DEMO_MODE ? {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  global: { fetch: async () => { throw new Error('La demo local no admite conexiones a Supabase.'); } },
} : undefined);

/**
 * true cuando hay un proyecto Supabase real configurado (.env / variables de Vercel).
 * Con valores de ejemplo (placeholder) la app usa datos de ejemplo en memoria.
 */
export function isSupabaseConfigured(): boolean {
  if (DEMO_MODE || EMPTY_MODE) return false; // modo demo: siempre en memoria
  return Boolean(
    supabaseUrl && !supabaseUrl.includes('placeholder') && supabaseUrl.startsWith('https://'),
  );
}
