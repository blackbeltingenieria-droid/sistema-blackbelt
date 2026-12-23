import type { acceso, Perfil } from '../services/perfiles';
import { clavesDe } from './investigacion';
import type { NombreTabla, Registro } from './tablas';

type Acceso = Awaited<ReturnType<typeof acceso>>;
export const formatos: Record<Perfil, NombreTabla[]> = {
  calidad: ['reuniones', 'acuerdos', 'muestreos', 'no_conformidades', 'encuestas', 'reclamos', 'lecciones'],
  investigacion: ['partes', 'entregas'],
  marketing: ['contactos'],
  general: [],
  gerencia: [],
};

export function medicionAsignada(perfil: Perfil, cod: string) {
  if (perfil === 'calidad') return ['E.01.I03', 'E.02.I01', 'E.02.I02', 'S.03.I01'].includes(cod);
  if (perfil === 'investigacion') return cod === 'E.04.I01';
  return perfil === 'marketing' && cod === 'E.03.I02';
}

/** Cada quien lee la meta de sus indicadores clave, aunque no la edite. */
const PERSONA: Partial<Record<Perfil, string>> = { investigacion: 'Teddy', marketing: 'Jeferson' };

export function permite(actor: Acceso, tabla: NombreTabla, fila: Registro, casos: Registro[], escritura = false) {
  if (actor.gerente) return true;
  const propio = fila.responsable_id === actor.id;
  if (tabla === 'seguimiento') return propio;
  if (tabla === 'casos') return !escritura && (actor.perfil === 'calidad' || (actor.perfil === 'investigacion' && propio));
  if (tabla === 'mediciones' || tabla === 'metas') {
    const cod = String(fila.indicador);
    if (tabla === 'metas' && !escritura && clavesDe(PERSONA[actor.perfil] ?? '').includes(cod)) return true;
    return (tabla === 'mediciones' || !escritura) && medicionAsignada(actor.perfil, cod);
  }
  if (tabla === 'partes' || tabla === 'entregas') {
    return actor.perfil === 'investigacion' && casos.some((c) => c.id === fila.caso_id && c.responsable_id === actor.id);
  }
  if (['acuerdos', 'no_conformidades', 'reclamos'].includes(tabla) && propio) return true;
  return formatos[actor.perfil].includes(tabla);
}
