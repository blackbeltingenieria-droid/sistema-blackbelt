import type { Registro } from './tablas.js';

export type Tabla = 'seguimiento' | 'acuerdos' | 'no_conformidades' | 'reclamos';
interface Aviso {
  tabla: Tabla;
  fila: Registro;
  tipo: string;
  fecha: string;
  dias: number;
}

export function pendientes(datos: Record<Tabla, Registro[]>, hoy: string) {
  const lista: Aviso[] = [];
  function agregar(tabla: Tabla, fila: Registro, tipo: string, limite = fila.fecha_limite) {
    if (!limite) return;
    const fecha = String(limite);
    const dias = (Date.parse(fecha) - Date.parse(hoy)) / 86400000;
    if (Number.isFinite(dias)) lista.push({ tabla, fila, tipo, fecha, dias });
  }
  for (const fila of datos.seguimiento) {
    if (Number(fila.avance_pct) >= 100) continue;
    const tipo = fila.tipo === 'objetivo' ? 'Objetivo' : fila.tipo === 'accion' ? 'Acción correctiva' : 'Actividad';
    agregar('seguimiento', fila, tipo);
  }
  for (const fila of datos.acuerdos) {
    if (!fila.fecha_cumplido) agregar('acuerdos', fila, 'Acuerdo');
  }
  for (const fila of datos.no_conformidades) {
    if (!fila.fecha_cierre) agregar('no_conformidades', fila, 'No conformidad');
  }
  for (const fila of datos.reclamos) {
    if (fila.fecha_respuesta) continue;
    const limite = new Date(String(fila.fecha));
    limite.setUTCDate(limite.getUTCDate() + Number(fila.plazo_dias ?? 3));
    if (Number.isFinite(limite.getTime())) agregar('reclamos', fila, 'Reclamo', limite.toISOString().slice(0, 10));
  }
  return lista.sort((a, b) => a.dias - b.dias);
}

export function plazo(dias: number) {
  if (dias === 0) return 'Vence hoy';
  if (dias === 1) return 'Vence mañana';
  if (dias === -1) return 'Venció ayer';
  return dias < 0 ? `Venció hace ${-dias} días` : `Vence en ${dias} días`;
}

interface Cuenta { id: number; email: string; active: boolean }

export function resumenes(lista: Aviso[], cuentas: Cuenta[]) {
  const activos = new Map(cuentas.filter((u) => u.active && /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(u.email)).map((u) => [u.id, u]));
  const grupos = new Map<number, { cuenta: Cuenta; avisos: Aviso[] }>();
  for (const aviso of lista) {
    if (aviso.dias > 7) continue;
    const cuenta = activos.get(Number(aviso.fila.responsable_id));
    if (!cuenta) continue;
    const grupo = grupos.get(cuenta.id) ?? { cuenta, avisos: [] };
    grupo.avisos.push(aviso);
    grupos.set(cuenta.id, grupo);
  }
  return Array.from(grupos.values()).map(({ cuenta, avisos }) => ({
    id: cuenta.id,
    destinatario: cuenta.email,
    asunto: `BLACKBELT · ${avisos.length} compromiso${avisos.length === 1 ? '' : 's'} por atender`,
    texto: [
      'Estos son sus compromisos vencidos o con plazo en los próximos siete días.',
      ...avisos.map(({ fila, fecha, dias, tipo }) =>
        `${plazo(dias)} (${fecha.split('-').reverse().join('/')}) · ${tipo} · ${String(fila.titulo ?? fila.descripcion).replace(/[\r\n]+/g, ' ')}`),
      'Revise y actualice sus registros en Procesos y calidad.',
    ].join('\n\n'),
  }));
}
