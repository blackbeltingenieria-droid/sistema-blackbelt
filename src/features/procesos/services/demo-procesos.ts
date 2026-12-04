// features/procesos/services/demo-procesos.ts
// Datos de EJEMPLO (ficticios) para `npm run dev:demo`: nunca se guardan en Supabase.

import type { NombreTabla, Registro } from '../domain/tablas';

export function datosDemo(): Record<NombreTabla, Registro[]> {
  const canales = ['facebook', 'whatsapp', 'instagram', 'facebook', 'referido', 'whatsapp', 'facebook', 'instagram', 'facebook', 'whatsapp'];
  const contactos: Registro[] = canales.map((canal, i) => {
    const mes = i < 4 ? '10' : i < 7 ? '11' : '12';
    const d = String(2 + i * 2).padStart(2, '0');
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
      responsable: i % 3 === 1 ? 'Teddy' : 'Henry', requiere_especialista: i === 2, fecha_contrato: contrato,
      fecha_inicio: i === 4 ? `${contrato.slice(0, 8)}01` : contrato, contrato_cotizacion_cronograma: true, anexo_rondas_cambios: i % 2 === 0,
      rondas_acordadas: 2, estado: cerrado ? 'cerrado' : 'activo', fecha_cierre: cerrado ? '2026-12-01' : null, conformidad_registrada: i === 0,
    };
  });
  const partes: Registro[] = []; const entregas: Registro[] = [];
  casos.forEach((c) => {
    for (let n = 1; n <= 3; n++) {
      const base = String(c.fecha_inicio);
      const comp = `2026-${String(Math.min(12, Number(base.slice(5, 7)) + (n > 2 ? 1 : 0))).padStart(2, '0')}-${String(8 + n * 5).padStart(2, '0')}`;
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
  const encuestas: Registro[] = casos.flatMap((c, i) => [
    { id: i * 2 + 1, caso_id: c.id, tipo: 'intermedia', fecha_envio: '2026-11-20', fecha_respuesta: i % 2 ? null : '2026-11-21', puntaje: i % 2 ? null : 4 + (i % 3 === 0 ? 1 : 0) },
    ...(c.estado === 'cerrado' ? [{ id: i * 2 + 2, caso_id: c.id, tipo: 'final', fecha_envio: '2026-12-01', fecha_respuesta: i === 0 ? '2026-12-02' : null, puntaje: i === 0 ? 5 : null }] : []),
  ]);
  return {
    contactos, casos, partes, entregas, encuestas,
    muestreos: [
      { id: 1, fecha: '2026-11-28', caso_id: 1, conforme: true, hallazgos: 'Sin hallazgos' },
      { id: 2, fecha: '2026-11-28', caso_id: 2, conforme: false, hallazgos: 'Reporte de JustDone no archivado en la carpeta' },
    ],
    no_conformidades: [
      { id: 1, fecha: '2026-11-28', proceso: 'M.02', origen: 'muestreo', descripcion: 'Reporte de %IA no archivado', causa: 'No hay carpeta estándar del caso', accion: 'Crear carpeta 04 Reportes SIM e IA en cada caso', responsable: 'Henry', fecha_limite: '2026-12-05', fecha_cierre: '2026-12-04', eficaz: true },
    ],
    reclamos: [{ id: 1, fecha: '2026-11-10', caso_id: 3, descripcion: 'Demora en la entrega de la parte 2', plazo_dias: 3, fecha_respuesta: '2026-11-11', respuesta: 'Se reprogramó con nueva fecha' }],
    lecciones: [{ id: 1, fecha: '2026-12-01', caso_id: 1, proceso: 'M.02', leccion: 'Pedir la guía de la universidad antes de la parte 1 evita rehacer el formato.' }],
    reuniones: [{ id: 1, fecha: '2026-12-02', tipo: 'mensual', asistentes: 'Henry, Johann, Teddy', notas: 'Revisión del primer tablero' }],
    acuerdos: [
      { id: 1, reunion_id: 1, descripcion: 'Registrar todos los contactos desde el lunes', responsable: 'Henry', fecha_limite: '2026-12-07', fecha_cumplido: '2026-12-07' },
      { id: 2, reunion_id: 1, descripcion: 'Agregar el anexo de rondas al contrato', responsable: 'Henry', fecha_limite: '2026-12-15' },
    ],
    metas: [
      { indicador: 'M.01.I05', sentido: 'menor', verde: 3, amarillo: 10 },
      { indicador: 'M.02.I01', sentido: 'mayor', verde: 70, amarillo: 50 },
    ],
  };
}
