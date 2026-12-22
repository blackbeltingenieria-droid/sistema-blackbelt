// La API devuelve como máximo 1000 filas por consulta. Esto las pide todas, por partes, para no perder registros antiguos.
interface Respuesta { data: unknown[] | null; error: { code?: string; message: string } | null; count?: number | null }
const PARTE = 1000;

/** `consulta` debe tener un orden fijo y pedir el conteo: `select('*', { count: 'exact' }).order(...).range(desde, hasta)`. */
export async function todas<T>(consulta: (desde: number, hasta: number) => PromiseLike<Respuesta>): Promise<{ data: T[]; error: Respuesta['error'] }> {
  const filas: T[] = [];
  for (;;) {
    const { data, error, count } = await consulta(filas.length, filas.length + PARTE - 1);
    if (error) return { data: [], error };
    filas.push(...((data ?? []) as T[]));
    if (!data?.length || (count == null ? data.length < PARTE : filas.length >= count)) return { data: filas, error: null };
  }
}
