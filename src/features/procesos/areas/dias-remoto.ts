// Registro por día en la base. La identidad, la fecha de anotación y la suma de la semana las pone el servidor.
import { useEffect, useState } from 'react';
import { PRESENTACION } from '../../../lib/demo-mode';
import { supabase } from '../../../lib/supabase';
import { preparar, type Gasto } from './gastos';
import type { Dia } from './dias';
import { fijarFuente, type DiaRemoto, type Fuente } from './jornadas';

type Falla = { code?: string; message: string } | null;
export async function llamarProcesos<T>(funcion: string, datos: object): Promise<T> {
  // El esquema procesos no está en los tipos de public.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (supabase as any).schema('procesos').rpc(funcion, datos) as { data: T; error: Falla };
  if (!error) return data;
  if (error.code === '40001') throw Error('El registro cambió. Actualice la página y revise la última versión.');
  if (error.code === 'P4101') throw Error('La operación bancaria ya existe o es inválida. Vincule el gasto original si corresponde.');
  if (error.code === 'P4102') throw Error('El gasto ya existe. Si es distinto, registre su número de operación para que Gerencia lo revise.');
  if (error.code === '23505') throw Error('El gasto o el comprobante ya existe. No se guardó nada: quite el duplicado.');
  if (error.code === 'PGRST202') throw Error('Esta función todavía no está activa en la base. Avise a Gerencia.');
  if (['P4110', '22023', '42501'].includes(error.code ?? '')) throw Error(error.message);
  throw Error('No se pudo guardar o leer. Revise sus datos y su conexión.');
}
export const registrarDia = async (d: Omit<Dia, 'anotado'> & { id: string; version: number }, gastos: Gasto[]) =>
  (await llamarProcesos<{ dia: DiaRemoto }>('registrar_dia', { datos: { ...d, gastos: await preparar(gastos) } })).dia.version;
export const marcarLibreRemoto = (fecha: string, libre: boolean) => llamarProcesos<null>('marcar_libre', { fecha, libre });

/** Lee los días de un periodo antes de mostrarlos. En la demo ya están en el navegador. `ademas` se espera junto con ellos. */
export function useDias(desde: string, hasta: string, ademas?: () => Promise<void>) {
  const clave = desde + hasta; const [estado, poner] = useState({ clave: '', error: '' }); const [vez, otra] = useState(0);
  useEffect(() => {
    if (PRESENTACION) return; let vigente = true;
    Promise.all([llamarProcesos<Fuente>('leer_dias', { desde, hasta }), ademas?.()]).then(([f]) => { if (vigente) { fijarFuente(f); poner({ clave, error: '' }); } })
      .catch((e: Error) => { if (vigente) poner({ clave: '', error: e.message }); });
    return () => { vigente = false; };
    // `ademas` cambia en cada dibujo; el periodo y `vez` deciden cuándo volver a leer.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [desde, hasta, vez]);
  return { listo: PRESENTACION || estado.clave === clave, error: PRESENTACION ? '' : estado.error, recargar: () => otra((n) => n + 1) };
}
