import type { Registro } from './tablas';

export const cantidades: Record<string, [string, string]> = {
  'E.01.I01': ['Objetivos cumplidos', 'Objetivos planificados'],
  'E.01.I03': ['Reuniones realizadas', 'Reuniones programadas'],
  'E.02.I01': ['Procesos aprobados', 'Procesos del mapa'],
  'E.02.I02': ['Registros completados', 'Registros exigidos'],
  'S.03.I01': ['Expedientes completos', 'Casos activos'],
  'E.04.I01': ['Trabajos conformes', 'Total de trabajos con aliados'],
  'M.01.I04': ['Importe contratado (S/)', 'Contratos firmados'],
  'M.02.I04': ['Entregables revisados por especialista', 'Total de entregables técnicos'],
  'M.02.I06': ['Casos del servicio elegido', 'Total de casos contratados'],
  'S.01.I01': ['Ingreso menos costos directos (S/)', 'Ingreso del caso (S/)'],
  'S.01.I02': ['Hitos cobrados a tiempo', 'Hitos vencidos'],
  'S.02.I01': ['Casos con requisitos y revisión', 'Casos con especialista'],
};

export function resultado(fila: Registro) {
  const { indicador, numerador: a, denominador: b } = fila;
  if (!cantidades[String(indicador)] || a == null || a === '' || Number(b) <= 0 || !Number.isFinite(Number(b))) return '';
  return Math.round((Number(a) / Number(b)) * (indicador === 'M.01.I04' ? 100 : 10000)) / 100;
}

export function siguienteParte(partes: Registro[], caso: unknown) {
  return 1 + Math.max(0, ...partes.filter(p => p.caso_id === caso).map(p => Number(p.numero)));
}

export const efecto: Record<string, string> = {
  casos: 'La cuenta asignada verá el caso activo en Investigación y podrá planificar las entregas.',
  partes: 'La fecha comprometida permite medir la puntualidad cuando registre el primer envío.',
  entregas: 'La primera entrega con plazo alimenta Entregas a tiempo. Actualice aquí la respuesta del cliente.',
  contactos: 'Cada consulta suma un contacto en su canal. Cuando reciba respuesta, actualice esta misma ficha.',
  acuerdos: 'El acuerdo cuenta en el mes del vencimiento. La fecha real de cumplimiento determina si se terminó a tiempo.',
  reuniones: 'Ahora añada un acuerdo por compromiso y asigne una fecha y una cuenta responsable.',
  seguimiento: 'El avance aparece en Pendientes hasta llegar al 100 %. La medición del indicador se registra por separado.',
  mediciones: 'El resultado queda en el mes elegido. Puede revisarlo y corregirlo sin crear otro registro.',
  metas: 'El sistema comparará los resultados con estos límites. Una meta provisional aún requiere revisión.',
};
