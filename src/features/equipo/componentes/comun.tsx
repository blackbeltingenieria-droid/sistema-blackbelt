// features/equipo/componentes/comun.tsx — piezas pequeñas que comparten las pantallas del equipo.
import { useRef, useState, type ReactNode } from 'react';
import { AlertTriangle, CheckCircle2, Circle, CircleDot, Eye, PencilLine } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import { Dibujo, dibujoDe } from '../../../components/ui/Dibujo';
import { useAvisos } from '../../../components/ui/kit';
import { useAuth } from '../../auth/hooks/useAuth';
import { operar, useEquipo, useFicha, useHoy } from '../datos/servicio';
import type { Operacion } from '../dominio/operaciones';
import { NOMBRE_SITUACION, type Situacion } from '../dominio/indicadores';
import { NOMBRE_ESTADO, type Actividad, type Estado, type EstadoActividad, type Persona } from '../dominio/tipos';
import '../equipo.css';

/* eslint-disable react-refresh/only-export-components -- utilidades y piezas del mismo módulo */
const formato = new Intl.DateTimeFormat('es-PE', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
export const dia = (s: string) => formato.format(new Date(`${s.slice(0, 10)}T00:00:00Z`)).replace(/\./g, '').replace(',', '');
export const diasHasta = (s: string, hoy: string) => Math.round((Date.parse(s) - Date.parse(hoy)) / 86_400_000);
export function plazo(s: string, hoy: string): string {
  const n = diasHasta(s, hoy);
  if (n === 0) return 'vence hoy'; if (n === 1) return 'vence mañana'; if (n === -1) return 'venció ayer';
  if (n > 21) return `faltan ${Math.round(n / 7)} semanas`;
  return n < 0 ? `venció hace ${-n} días` : `vence en ${n} días`;
}
export const pct = (n: number | null) => (n === null ? 'Sin datos' : `${Math.round(n)} %`);
export const horas = (n: number) => `${n.toLocaleString('es-PE', { maximumFractionDigits: 2 })} h`;
export const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;
export const nombreDe = (e: Estado, id: number | null) => e.personas.find((p) => p.id === id)?.nombre ?? 'Otra persona';
export const puedeTrabajar = (a: Actividad) => ['pendiente', 'en_proceso', 'observado'].includes(a.estado);
export const primerNombre = (s: string) => s.split(' ')[0];

/** Sesión, ficha y datos autorizados de quien usa la pantalla. */
export function useYo(): { yo: Persona; e: Estado; hoy: string } {
  const { user } = useAuth(); const yo = useFicha(user?.id); const e = useEquipo(user?.id); const hoy = useHoy();
  if (!yo) throw new Error('Pantalla abierta sin sesión.');
  return { yo, e, hoy };
}

/** Guarda una operación: evita el doble envío, avisa el resultado y conserva el formulario si algo falla. */
export function useGuardar() {
  const { user } = useAuth(); const avisos = useAvisos();
  const [ocupado, bloquear] = useState(false); const [error, avisar] = useState(''); const enCurso = useRef(false);
  async function guardar(op: Operacion | Operacion[], exito: string): Promise<boolean> {
    if (enCurso.current) return false;
    enCurso.current = true; bloquear(true); avisar('');
    try { for (const una of Array.isArray(op) ? op : [op]) await operar(user!.id, una); avisos.ok(exito); return true; }
    catch (err) { avisar((err as Error).message); return false; }
    finally { enCurso.current = false; bloquear(false); }
  }
  return { guardar, ocupado, error, avisar };
}
export const ErrorForm = ({ children }: { children: string }) => (children ? <p role="alert" className="eq-error">{children}</p> : null);

export function Pagina({ titulo, bajada, acciones, children }: { titulo: string; bajada?: ReactNode; acciones?: ReactNode; children: ReactNode }) {
  const dibujo = dibujoDe(useLocation().pathname);
  return <div className="eq eq-pagina"><header className="eq-cab eq-portada">{dibujo && <Dibujo de={dibujo} tam={76} />}<div><h1>{titulo}</h1>{bajada && <p className="eq-suave">{bajada}</p>}</div>{acciones && <div className="eq-acciones">{acciones}</div>}</header>{children}</div>;
}
export function Panel({ titulo, accion, children, id }: { titulo: string; accion?: ReactNode; children: ReactNode; id?: string }) {
  return <section className="eq-panel" id={id} aria-label={titulo}><div className="eq-cab"><h2>{titulo}</h2>{accion}</div>{children}</section>;
}
export const Dato = ({ nombre, children, texto, icono: I, tono = 'gris' }: { nombre: string; children: ReactNode; texto?: boolean; icono?: typeof Circle; tono?: string }) => <div><dt>{I && <span className={`ic kpi-${tono}`}><I size={20} aria-hidden /></span>}{nombre}</dt><dd className={texto ? 'txt' : ''}>{children}</dd></div>;
export const Barra = ({ valor, nombre }: { valor: number | null; nombre: string }) => (
  <span className="eq-barra" role="progressbar" aria-label={nombre} aria-valuenow={Math.round(valor ?? 0)} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${Math.min(100, Math.max(0, valor ?? 0))}%` }} /></span>
);
export const Hecho = ({ children }: { children: ReactNode }) => <p className="eq-hecho"><CheckCircle2 size={20} aria-hidden /> {children}</p>;

type Tono = '' | 'ok' | 'alerta' | 'peligro';
export const Chip = ({ tono = '', children, icono: I = tono === 'ok' ? CheckCircle2 : tono ? AlertTriangle : Circle }: { tono?: Tono; children: ReactNode; icono?: typeof Circle }) => (
  <span className={`eq-chip ${tono}`}><I size={16} aria-hidden />{children}</span>
);
const DE_ESTADO: Record<EstadoActividad, [Tono, typeof Circle]> = { pendiente: ['', Circle], en_proceso: ['', CircleDot], en_revision: ['', Eye], corregido: ['', Eye], observado: ['alerta', PencilLine], aprobado: ['ok', CheckCircle2] };
export function ChipActividad({ a, hoy }: { a: Actividad; hoy: string }) {
  if (a.entrega < hoy && ['pendiente', 'en_proceso'].includes(a.estado)) return <Chip tono="peligro">Atrasada</Chip>;
  const [tono, icono] = DE_ESTADO[a.estado]; return <Chip tono={tono} icono={icono}>{NOMBRE_ESTADO[a.estado]}</Chip>;
}
const DE_SITUACION: Record<Situacion, Tono> = { terminado: 'ok', archivado: '', por_iniciar: '', atrasado: 'peligro', en_riesgo: 'alerta', en_plazo: 'ok' };
export const ChipSituacion = ({ s }: { s: Situacion }) => <Chip tono={DE_SITUACION[s]}>{NOMBRE_SITUACION[s]}</Chip>;
