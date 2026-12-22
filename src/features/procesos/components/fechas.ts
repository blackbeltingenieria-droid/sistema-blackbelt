const formato = new Intl.DateTimeFormat('es-PE', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const leer = (s: string) => formato.format(new Date(`${s}T00:00:00Z`)).replace('.', '');
/** «15 – 21 dic»; si cambia el mes, «30 nov – 6 dic». */
export const rangoCorto = ({ inicio, fin }: { inicio: string; fin: string }) => `${inicio.slice(0, 7) === fin.slice(0, 7) ? Number(inicio.slice(8)) : leer(inicio)} – ${leer(fin)}`;
