// features/procesos/services/demo-procesos.ts
// Datos de EJEMPLO (ficticios) para `npm run dev:demo`: nunca se guardan en Supabase.

import { demoUsers } from '../../demo/demo-data';
import { CATALOGO } from '../domain/catalogo';
import { EN_PAUSA } from '../domain/investigacion';
import type { NombreTabla, Registro } from '../domain/tablas';

// Umbrales ficticios [verde, amarillo] para ensayar la revisión de diciembre.
const UMBRALES: Record<string, [number, number]> = {
  'E.01.I01': [90, 75], 'E.01.I02': [95, 80], 'E.01.I03': [100, 65],
  'E.02.I01': [80, 60], 'E.02.I02': [95, 80], 'E.02.I03': [90, 70],
  'E.02.I04': [95, 75], 'E.02.I05': [95, 80],
  'E.03.I01': [4, 3], 'E.03.I02': [120, 140], 'E.04.I01': [90, 80],
  'M.01.I01': [60, 40], 'M.01.I02': [3, 5], 'M.01.I03': [100, 80],
  'M.01.I04': [1300, 1100], 'M.01.I05': [3, 10],
  'M.02.I01': [70, 50], 'M.02.I02': [1, 2], 'M.02.I03': [95, 80],
  'M.02.I04': [95, 85], 'M.02.I05': [100, 85], 'M.02.I06': [60, 40],
  'M.03.I01': [90, 75], 'M.05.I01': [3, 2],
  'M.06.I01': [90, 75], 'M.07.I01': [4.5, 4], 'M.07.I02': [80, 60],
  'M.07.I03': [100, 80], 'M.08.I01': [20, 15],
  'S.01.I01': [40, 30], 'S.01.I02': [90, 75], 'S.02.I01': [100, 85],
  'S.03.I01': [90, 70], 'S.04.I01': [100, 90], 'S.05.I01': [0, 2],
};

/** Metas de ejemplo ya aprobadas, ajustadas al volumen del escenario «Empresa en marcha». */
export const metasMarcha = (): Registro[] => CATALOGO.filter(({ cod }) => !(cod in EN_PAUSA)).map(({ cod, sentido }) => {
  const [verde, amarillo] = ({ 'M.02.I06': [20, 15], 'M.01.I04': [1100, 900], 'E.03.I01': [18, 15], 'E.03.I02': [100, 130], 'M.08.I01': [38, 28] } as Record<string, [number, number]>)[cod] ?? UMBRALES[cod];
  return { indicador: cod, sentido, verde, amarillo, estado: 'aprobada' };
});

export function datosDemo(): Record<NombreTabla, Registro[]> {
  const canales = ['facebook', 'whatsapp', 'instagram', 'facebook', 'referido', 'whatsapp', 'facebook', 'instagram', 'facebook', 'whatsapp'];
  const contactos: Registro[] = canales.map((canal, i) => {
    const mes = i < 4 ? '10' : i < 7 ? '11' : '12';
    const d = String(2 + i % 4 * 2).padStart(2, '0');
    const meet = i % 3 !== 2;
    return {
      id: i + 1, fecha_contacto: `2026-${mes}-${d}T15:${String(i).padStart(2, '0')}:00Z`, fecha_respuesta: `2026-${mes}-${d}T15:${String(i + 2 + (i % 2)).padStart(2, '0')}:00Z`,
      canal, nombre: `Cliente demo ${i + 1}`, carrera: i % 2 ? 'Ingeniería Industrial' : 'Educación', universidad: 'Universidad de ejemplo',
      nivel: i % 4 === 0 ? 'posgrado' : 'pregrado', meet_realizado: meet, fecha_meet: meet ? `2026-${mes}-${d}` : null,
      viabilidad: meet ? 'viable' : null, servicio: meet ? (i % 2 ? 'SV-01' : 'SV-04') : null,
      resultado: !meet ? 'en_seguimiento' : i % 4 === 3 ? 'no_cerrado' : 'contratado',
      motivo_no_cierre: i % 4 === 3 && meet ? 'Precio fuera de su presupuesto' : null,
    };
  });
  const contratados = contactos.filter((c) => c.resultado === 'contratado');
  const casos: Registro[] = contratados.map((c, i) => {
    const f = String(c.fecha_meet);
    const contrato = `${f.slice(0, 8)}${String(Math.min(28, Number(f.slice(8, 10)) + 2)).padStart(2, '0')}`;
    const cerrado = i < 2;
    return {
      id: i + 1, codigo: `INV-DEMO-${String(i + 1).padStart(3, '0')}`, contacto_id: c.id, cliente: c.nombre, servicio: c.servicio,
      responsable: i % 3 === 1 ? 'Teddy' : 'Henry', requiere_especialista: i >= 2, fecha_contrato: contrato,
      fecha_inicio: contrato, contrato_cotizacion_cronograma: true, anexo_rondas_cambios: i % 2 === 0,
      rondas_acordadas: 2, estado: cerrado ? 'cerrado' : 'activo', fecha_cierre: cerrado ? '2026-12-01' : null, conformidad_registrada: i === 0,
    };
  });
  const partes: Registro[] = []; const entregas: Registro[] = [];
  casos.forEach((c) => {
    for (let n = 1; n <= 3; n++) {
      const base = String(c.fecha_inicio);
      const mes = n === 3 && base.startsWith('2026-11') ? '2026-12' : base.slice(0, 7);
      const dia = mes === '2026-12' ? (n === 3 && mes !== base.slice(0, 7) ? 3 : 7 + n) : 8 + n * 5;
      const comp = `${mes}-${String(dia).padStart(2, '0')}`;
      partes.push({ id: partes.length + 1, caso_id: c.id, numero: n, nombre: ['Planteamiento del problema', 'Objetivos y matrices', 'Marco teórico'][n - 1], fecha_comprometida: comp });
      const tarde = (Number(c.id) + n) % 4 === 0;
      const envio = tarde ? `${comp.slice(0, 8)}${String(Number(comp.slice(8)) + 2).padStart(2, '0')}` : comp;
      const obs = (Number(c.id) + n) % 3 === 0;
      entregas.push({ id: entregas.length + 1, caso_id: c.id, parte_numero: n, ronda: 1, fecha_envio: envio, fecha_comprometida: comp, revision_tecnica: true,
        sim_pct: 8 + n * 3, ia_pct: 4 + n, reportes_archivados: n !== 3, resultado: obs ? 'con_observaciones' : 'aceptada', observaciones: obs ? 'Ajustar citas del marco teórico' : null });
      if (obs) entregas.push({ id: entregas.length + 1, caso_id: c.id, parte_numero: n, ronda: 2, fecha_envio: `${envio.slice(0, 8)}${String(Number(envio.slice(8)) + 3).padStart(2, '0')}`,
        revision_tecnica: true, sim_pct: 7, ia_pct: 3, reportes_archivados: true, resultado: 'aceptada' });
    }
  });
  const encuestas: Registro[] = casos.filter((c) => String(c.fecha_inicio) < '2026-12').flatMap((c, i) => [
    { id: i * 2 + 1, caso_id: c.id, tipo: 'intermedia', fecha_envio: '2026-11-20', fecha_respuesta: i % 2 ? null : '2026-11-21', puntaje: i % 2 ? null : 4 + (i % 3 === 0 ? 1 : 0) },
    ...(c.estado === 'cerrado' ? [{ id: i * 2 + 2, caso_id: c.id, tipo: 'final', fecha_envio: '2026-12-01', fecha_respuesta: i === 0 ? '2026-12-02' : null, puntaje: i === 0 ? 5 : null }] : []),
  ]);
  const comentarios: Record<string, string> = {
    'M.02.I06': 'Se muestra solo la participación del servicio SV-01.',
    'M.08.I01': 'Programa piloto de calidad. Satisfacción de 4,6 sobre 5.',
    'E.02.I02': 'Piloto de revisión de expedientes.',
  };
  const cuenta = (nombre: string) => demoUsers?.find((u) => u.email === nombre + '@demo.blackbelt.local')?.id;
  for (const caso of casos) caso.responsable_id = cuenta(String(caso.responsable).toLowerCase());
  const datos: Record<NombreTabla, Registro[]> = {
    contactos, casos, partes, entregas, encuestas,
    seguimiento: [
      { id: 3, tipo: 'actividad', titulo: 'Verificar los expedientes de diciembre', indicador: 'S.03.I01',
        responsable: 'Johann', responsable_id: cuenta('johann'), inicio: '2026-12-10', fecha_limite: '2026-12-14', avance_pct: 60 },
      { id: 4, tipo: 'actividad', titulo: 'Revisar los reportes de las entregas', indicador: 'M.02.I05',
        responsable: 'Teddy', responsable_id: cuenta('teddy'), inicio: '2026-12-10', fecha_limite: '2026-12-16', avance_pct: 30 },
      { id: 5, tipo: 'actividad', titulo: 'Conciliar inversión y contratos de campañas', indicador: 'E.03.I02',
        responsable: 'Jeferson', responsable_id: cuenta('jeferson'), inicio: '2026-12-10', fecha_limite: '2026-12-13', avance_pct: 50 },
      { id: 1, tipo: 'objetivo', titulo: 'Revisar el plan mensual', responsable_id: cuenta('henry'), indicador: 'E.01.I01', responsable: 'Henry',
        inicio: '2026-12-01', fecha_limite: '2026-12-31', avance_pct: 80, notas: 'Validar los objetivos con cada responsable.' },
      { id: 2, tipo: 'actividad', titulo: 'Distribuir el acta de diciembre', indicador: 'E.01.I02', responsable: 'Johann',
        inicio: '2026-12-02', fecha_limite: '2026-12-05', avance_pct: 100, evidencia: 'Acta de demostración 12' },
    ],
    muestreos: [
      { id: 3, fecha: '2026-12-08', caso_id: 3, conforme: false, hallazgos: 'Falta archivar el reporte de la tercera entrega' },
      { id: 4, fecha: '2026-12-09', caso_id: 4, conforme: true, hallazgos: 'Sin hallazgos' },
      { id: 1, fecha: '2026-11-28', caso_id: 1, conforme: true, hallazgos: 'Sin hallazgos' },
      { id: 2, fecha: '2026-11-28', caso_id: 2, conforme: false, hallazgos: 'Reporte de JustDone no archivado en la carpeta' },
    ],
    no_conformidades: [
      { id: 1, fecha: '2026-11-28', proceso: 'M.02', origen: 'muestreo', descripcion: 'Reporte de %IA no archivado', causa: 'No hay carpeta estándar del caso', accion: 'Crear carpeta 04 Reportes SIM e IA en cada caso', responsable: 'Henry', fecha_limite: '2026-12-05', fecha_cierre: '2026-12-04', eficaz: true },
    ],
    reclamos: [
      { id: 2, fecha: '2026-12-02', caso_id: 4, descripcion: 'Demora en la revisión', plazo_dias: 3, fecha_respuesta: '2026-12-07', respuesta: 'Se entregó la revisión' },
      { id: 1, fecha: '2026-11-10', caso_id: 3, descripcion: 'Demora en la entrega de la parte 2', plazo_dias: 3, fecha_respuesta: '2026-11-11', respuesta: 'Se reprogramó con nueva fecha' }],
    lecciones: [{ id: 1, fecha: '2026-12-01', caso_id: 1, proceso: 'M.02', leccion: 'Pedir la guía de la universidad antes de la parte 1 evita rehacer el formato.' }],
    reuniones: [
      { id: 2, fecha: '2026-10-02', tipo: 'mensual', asistentes: 'Henry, Johann', notas: 'Plan del mes' },
      { id: 3, fecha: '2026-11-02', tipo: 'mensual', asistentes: 'Henry, Johann', notas: 'Seguimiento de objetivos' },
      { id: 1, fecha: '2026-12-02', tipo: 'mensual', asistentes: 'Henry, Johann, Teddy', notas: 'Revisión del primer tablero' }],
    acuerdos: [
      { id: 1, reunion_id: 1, descripcion: 'Registrar todos los contactos desde el lunes', responsable: 'Henry', fecha_limite: '2026-12-07', fecha_cumplido: '2026-12-07' },
      { id: 2, reunion_id: 1, descripcion: 'Agregar el anexo de rondas al contrato', responsable: 'Henry', responsable_id: demoUsers?.find((u) => u.email === 'henry@demo.blackbelt.local')?.id, fecha_limite: '2026-12-15' },
    ],
    // Metas de EJEMPLO para ver los colores en la demo; no son metas reales de la empresa.
    metas: CATALOGO.map(({ cod, sentido }) => {
      const [verde, amarillo] = UMBRALES[cod];
      return { indicador: cod, sentido, verde, amarillo, estado: 'provisional' };
    }),
    mediciones: ([
      ['E.01.I01', { '09': 60 }], ['E.01.I03', { '12': 100 }],
      ['E.02.I02', { '11': 70, '12': 90 }], ['E.04.I01', { '06': 80 }],
      ['M.02.I06', { '10': 50, '11': 50, '12': 100 }],
      ['M.03.I01', { '11': 80, '12': 100 }],
      ['M.05.I01', { '12': 2 }], ['M.06.I01', { '12': 80 }],
      ['M.08.I01', { '12': 24 }], ['S.02.I01', { '11': 50, '12': 100 }],
      ['S.01.I02', { '10': 70, '11': 78, '12': 85 }], ['M.01.I04', { '10': 1200, '11': 1350, '12': 1280 }],
      ['S.01.I01', { '10': 42, '11': 38, '12': 45 }], ['E.03.I02', { '10': 95, '11': 110 }],
      ['S.03.I01', { '11': 60, '12': 72 }], ['M.02.I04', { '10': 100, '11': 100, '12': 100 }],
      ['E.02.I01', { '10': 0, '11': 6, '12': 12 }], ['S.05.I01', { '11': 1, '12': 3 }],
    ] as [string, Record<string, number>][]).flatMap(([indicador, valores]) =>
      Object.entries(valores).map(([mes, valor]) => ({ indicador, periodo: `2026-${mes}`, valor, comentario: comentarios[indicador] ?? null }))),
  };
  datos.mediciones.forEach((m, i) => { m.id = i + 1; });
  return datos;
}
