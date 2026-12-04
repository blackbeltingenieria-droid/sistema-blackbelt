// features/procesos/domain/tablas.ts
// Definición de cada formato del portafolio de procesos (procesos.blackbeltcorp.com) como tabla de
// procesos.* en Supabase. La misma definición arma el formulario, la tabla y la validación.

export type TipoCampo = 'texto' | 'textoLargo' | 'fecha' | 'fechaHora' | 'numero' | 'si_no' | 'opcion' | 'caso' | 'reunion';

export interface Campo {
  key: string;
  label: string;
  tipo: TipoCampo;
  requerido?: boolean;
  opciones?: { valor: string; texto: string }[];
  ayuda?: string;
  enLista?: boolean;      // se muestra como columna en la tabla
  min?: number;
  max?: number;
}

export type NombreTabla =
  | 'contactos' | 'casos' | 'partes' | 'entregas' | 'encuestas' | 'muestreos'
  | 'no_conformidades' | 'reclamos' | 'lecciones' | 'reuniones' | 'acuerdos' | 'metas';

export interface DefTabla {
  tabla: NombreTabla;
  formato: string;        // código del formato en el portafolio
  titulo: string;
  proceso: string;        // proceso del mapa
  descripcion: string;
  campos: Campo[];
  orden: { key: string; asc: boolean };
  clave?: string;         // clave primaria si no es id (metas)
}

export type Registro = Record<string, unknown> & { id?: number };

const SERVICIOS = [
  { valor: 'SV-01', texto: 'SV-01 Tesis' }, { valor: 'SV-02', texto: 'SV-02 Plan de tesis' },
  { valor: 'SV-03', texto: 'SV-03 Artículo' }, { valor: 'SV-04', texto: 'SV-04 Levantamiento de observaciones' },
  { valor: 'SV-05', texto: 'SV-05 Asesoramiento por horas' },
];
const PROCESOS = ['E.01', 'E.02', 'E.03', 'E.04', 'M.01', 'M.02', 'M.07', 'S.01', 'S.02', 'S.03', 'S.04', 'S.05']
  .map((c) => ({ valor: c, texto: c }));

export const TABLAS: Record<NombreTabla, DefTabla> = {
  contactos: {
    tabla: 'contactos', formato: 'FO-M01-01 · FO-M01-02', titulo: 'Contactos y diagnóstico', proceso: 'M.01',
    descripcion: 'Cada persona que escribe: canal, primera respuesta, Meet, viabilidad y resultado.',
    orden: { key: 'fecha_contacto', asc: false },
    campos: [
      { key: 'fecha_contacto', label: 'Escribió', tipo: 'fechaHora', requerido: true, enLista: true },
      { key: 'fecha_respuesta', label: 'Primera respuesta de Henry', tipo: 'fechaHora', ayuda: 'Hora en que Henry respondió (no el mensaje automático).' },
      { key: 'canal', label: 'Canal', tipo: 'opcion', requerido: true, enLista: true, opciones: [
        { valor: 'facebook', texto: 'Facebook' }, { valor: 'whatsapp', texto: 'WhatsApp' }, { valor: 'instagram', texto: 'Instagram' },
        { valor: 'referido', texto: 'Referido' }, { valor: 'otro', texto: 'Otro' }] },
      { key: 'nombre', label: 'Nombre', tipo: 'texto', requerido: true, enLista: true },
      { key: 'carrera', label: 'Carrera', tipo: 'texto' },
      { key: 'universidad', label: 'Universidad', tipo: 'texto', enLista: true },
      { key: 'nivel', label: 'Nivel', tipo: 'opcion', opciones: [{ valor: 'pregrado', texto: 'Pregrado' }, { valor: 'posgrado', texto: 'Posgrado' }] },
      { key: 'investigacion', label: 'Investigación', tipo: 'textoLargo' },
      { key: 'meet_realizado', label: '¿Se hizo el Meet?', tipo: 'si_no', enLista: true },
      { key: 'fecha_meet', label: 'Fecha del Meet', tipo: 'fecha' },
      { key: 'problematica', label: 'Problemática (diagnóstico)', tipo: 'textoLargo' },
      { key: 'viabilidad', label: 'Viabilidad', tipo: 'opcion', opciones: [
        { valor: 'viable', texto: 'Se puede cumplir' }, { valor: 'alternativa', texto: 'Alcance alternativo' }, { valor: 'no_verificada', texto: 'No verificada' }] },
      { key: 'servicio', label: 'Servicio propuesto', tipo: 'opcion', opciones: SERVICIOS },
      { key: 'resultado', label: 'Resultado', tipo: 'opcion', requerido: true, enLista: true, opciones: [
        { valor: 'en_seguimiento', texto: 'En seguimiento' }, { valor: 'contratado', texto: 'Contratado' }, { valor: 'no_cerrado', texto: 'No cerrado' }] },
      { key: 'motivo_no_cierre', label: 'Motivo de no cierre', tipo: 'texto' },
    ],
  },
  casos: {
    tabla: 'casos', formato: 'CT-S04-01 · FO-M01-03', titulo: 'Casos', proceso: 'M.01 · M.02 · M.07',
    descripcion: 'Un registro por contrato: servicio, responsable, contrato completo, estado y conformidad.',
    orden: { key: 'id', asc: false },
    campos: [
      { key: 'codigo', label: 'Código', tipo: 'texto', requerido: true, enLista: true, ayuda: 'Por ejemplo INV-2026-001' },
      { key: 'cliente', label: 'Cliente', tipo: 'texto', requerido: true, enLista: true },
      { key: 'servicio', label: 'Servicio', tipo: 'opcion', requerido: true, enLista: true, opciones: SERVICIOS },
      { key: 'responsable', label: 'Responsable', tipo: 'opcion', requerido: true, enLista: true, opciones: [
        { valor: 'Henry', texto: 'Henry (ingeniería)' }, { valor: 'Teddy', texto: 'Teddy (química, biología)' }] },
      { key: 'requiere_especialista', label: '¿Requiere especialista?', tipo: 'si_no' },
      { key: 'fecha_contrato', label: 'Firma del contrato', tipo: 'fecha', enLista: true },
      { key: 'fecha_inicio', label: 'Inicio del trabajo', tipo: 'fecha' },
      { key: 'contrato_cotizacion_cronograma', label: 'Contrato con cotización y cronograma', tipo: 'si_no' },
      { key: 'anexo_rondas_cambios', label: 'Anexo de rondas y cambios', tipo: 'si_no' },
      { key: 'rondas_acordadas', label: 'Rondas de corrección acordadas', tipo: 'numero', min: 0, max: 20 },
      { key: 'estado', label: 'Estado', tipo: 'opcion', requerido: true, enLista: true, opciones: [
        { valor: 'activo', texto: 'Activo' }, { valor: 'cerrado', texto: 'Cerrado' }, { valor: 'cancelado', texto: 'Cancelado' }] },
      { key: 'fecha_cierre', label: 'Fecha de cierre', tipo: 'fecha' },
      { key: 'conformidad_registrada', label: 'Conformidad registrada', tipo: 'si_no' },
    ],
  },
  partes: {
    tabla: 'partes', formato: 'FO-M02-01', titulo: 'Plan del caso (partes)', proceso: 'M.02',
    descripcion: 'Partes o avances de cada caso con su fecha comprometida.',
    orden: { key: 'id', asc: false },
    campos: [
      { key: 'caso_id', label: 'Caso', tipo: 'caso', requerido: true, enLista: true },
      { key: 'numero', label: 'N.º de parte', tipo: 'numero', requerido: true, enLista: true, min: 1, max: 20 },
      { key: 'nombre', label: 'Parte', tipo: 'texto', requerido: true, enLista: true, ayuda: 'Por ejemplo: Marco teórico' },
      { key: 'fecha_comprometida', label: 'Fecha comprometida', tipo: 'fecha', enLista: true },
    ],
  },
  entregas: {
    tabla: 'entregas', formato: 'FO-M02-02', titulo: 'Control de entregas y revisiones', proceso: 'M.02 · M.07',
    descripcion: 'Cada envío al cliente: parte, ronda, reportes de Turnitin y JustDone, y resultado.',
    orden: { key: 'fecha_envio', asc: false },
    campos: [
      { key: 'caso_id', label: 'Caso', tipo: 'caso', requerido: true, enLista: true },
      { key: 'parte_numero', label: 'Parte', tipo: 'numero', enLista: true, min: 1, max: 20 },
      { key: 'ronda', label: 'Ronda', tipo: 'numero', requerido: true, enLista: true, min: 1, max: 30, ayuda: '1 = primera entrega de esa parte' },
      { key: 'fecha_envio', label: 'Enviada', tipo: 'fecha', requerido: true, enLista: true },
      { key: 'fecha_comprometida', label: 'Fecha comprometida', tipo: 'fecha' },
      { key: 'revision_tecnica', label: 'Revisión técnica hecha', tipo: 'si_no' },
      { key: 'sim_pct', label: '% SIM (Turnitin)', tipo: 'numero', enLista: true, min: 0, max: 100 },
      { key: 'ia_pct', label: '% IA (JustDone)', tipo: 'numero', enLista: true, min: 0, max: 100 },
      { key: 'reportes_archivados', label: 'Reportes archivados en la carpeta', tipo: 'si_no' },
      { key: 'resultado', label: 'Respuesta del cliente', tipo: 'opcion', requerido: true, enLista: true, opciones: [
        { valor: 'pendiente', texto: 'Pendiente' }, { valor: 'aceptada', texto: 'Aceptada' }, { valor: 'con_observaciones', texto: 'Con observaciones' }] },
      { key: 'observaciones', label: 'Observaciones', tipo: 'textoLargo' },
    ],
  },
  encuestas: {
    tabla: 'encuestas', formato: 'FO-M07-02 · FO-M07-03', titulo: 'Encuestas de satisfacción', proceso: 'M.07',
    descripcion: 'Encuesta intermedia (parte 4) y final; puntaje de 1 a 5.',
    orden: { key: 'fecha_envio', asc: false },
    campos: [
      { key: 'caso_id', label: 'Caso', tipo: 'caso', requerido: true, enLista: true },
      { key: 'tipo', label: 'Tipo', tipo: 'opcion', requerido: true, enLista: true, opciones: [{ valor: 'intermedia', texto: 'Intermedia' }, { valor: 'final', texto: 'Final' }] },
      { key: 'fecha_envio', label: 'Enviada', tipo: 'fecha', requerido: true, enLista: true },
      { key: 'fecha_respuesta', label: 'Respondida', tipo: 'fecha', enLista: true },
      { key: 'puntaje', label: 'Puntaje (1 a 5)', tipo: 'numero', enLista: true, min: 1, max: 5 },
      { key: 'comentario', label: 'Comentario', tipo: 'textoLargo' },
      { key: 'accion_tomada', label: 'Acción si el puntaje fue 3 o menos', tipo: 'textoLargo' },
    ],
  },
  muestreos: {
    tabla: 'muestreos', formato: 'FO-E02-01', titulo: 'Muestreo de avances', proceso: 'E.02',
    descripcion: 'Verificación mensual de avances liberados con la lista de verificación.',
    orden: { key: 'fecha', asc: false },
    campos: [
      { key: 'fecha', label: 'Fecha', tipo: 'fecha', requerido: true, enLista: true },
      { key: 'caso_id', label: 'Caso', tipo: 'caso', enLista: true },
      { key: 'conforme', label: '¿Conforme?', tipo: 'si_no', requerido: true, enLista: true },
      { key: 'hallazgos', label: 'Hallazgos', tipo: 'textoLargo', enLista: true },
    ],
  },
  no_conformidades: {
    tabla: 'no_conformidades', formato: 'FO-E02-02', titulo: 'No conformidades y acciones', proceso: 'E.02',
    descripcion: 'Falla, causa, acción, responsable, fecha y verificación de eficacia.',
    orden: { key: 'fecha', asc: false },
    campos: [
      { key: 'fecha', label: 'Fecha', tipo: 'fecha', requerido: true, enLista: true },
      { key: 'proceso', label: 'Proceso', tipo: 'opcion', requerido: true, enLista: true, opciones: PROCESOS },
      { key: 'origen', label: 'Origen', tipo: 'opcion', requerido: true, opciones: [
        { valor: 'muestreo', texto: 'Muestreo' }, { valor: 'reclamo', texto: 'Reclamo' }, { valor: 'indicador', texto: 'Indicador en rojo' }, { valor: 'otro', texto: 'Otro' }] },
      { key: 'descripcion', label: 'Descripción', tipo: 'textoLargo', requerido: true, enLista: true },
      { key: 'causa', label: 'Causa (5 porqués)', tipo: 'textoLargo' },
      { key: 'accion', label: 'Acción correctiva', tipo: 'textoLargo' },
      { key: 'responsable', label: 'Responsable', tipo: 'texto', enLista: true },
      { key: 'fecha_limite', label: 'Fecha límite', tipo: 'fecha', enLista: true },
      { key: 'fecha_cierre', label: 'Cerrada el', tipo: 'fecha', enLista: true },
      { key: 'eficaz', label: '¿Fue eficaz?', tipo: 'si_no' },
    ],
  },
  reclamos: {
    tabla: 'reclamos', formato: 'FO-E02-03', titulo: 'Reclamos', proceso: 'E.02',
    descripcion: 'Quejas del cliente y su respuesta dentro del plazo.',
    orden: { key: 'fecha', asc: false },
    campos: [
      { key: 'fecha', label: 'Fecha', tipo: 'fecha', requerido: true, enLista: true },
      { key: 'caso_id', label: 'Caso', tipo: 'caso', enLista: true },
      { key: 'descripcion', label: 'Reclamo', tipo: 'textoLargo', requerido: true, enLista: true },
      { key: 'plazo_dias', label: 'Plazo de respuesta (días)', tipo: 'numero', requerido: true, min: 1, max: 30 },
      { key: 'fecha_respuesta', label: 'Respondido el', tipo: 'fecha', enLista: true },
      { key: 'respuesta', label: 'Respuesta', tipo: 'textoLargo' },
    ],
  },
  lecciones: {
    tabla: 'lecciones', formato: 'FO-E02-04', titulo: 'Lecciones aprendidas', proceso: 'E.02',
    descripcion: 'Qué aprendimos al cerrar cada caso.',
    orden: { key: 'fecha', asc: false },
    campos: [
      { key: 'fecha', label: 'Fecha', tipo: 'fecha', requerido: true, enLista: true },
      { key: 'caso_id', label: 'Caso', tipo: 'caso', enLista: true },
      { key: 'proceso', label: 'Proceso', tipo: 'opcion', opciones: PROCESOS, enLista: true },
      { key: 'leccion', label: 'Lección', tipo: 'textoLargo', requerido: true, enLista: true },
    ],
  },
  reuniones: {
    tabla: 'reuniones', formato: 'FO-E01-01', titulo: 'Reuniones de calidad y planeamiento', proceso: 'E.01',
    descripcion: 'Reunión mensual y seguimiento quincenal.',
    orden: { key: 'fecha', asc: false },
    campos: [
      { key: 'fecha', label: 'Fecha', tipo: 'fecha', requerido: true, enLista: true },
      { key: 'tipo', label: 'Tipo', tipo: 'opcion', requerido: true, enLista: true, opciones: [{ valor: 'mensual', texto: 'Mensual' }, { valor: 'quincenal', texto: 'Quincenal' }] },
      { key: 'asistentes', label: 'Asistentes', tipo: 'texto', enLista: true },
      { key: 'notas', label: 'Temas tratados', tipo: 'textoLargo' },
    ],
  },
  acuerdos: {
    tabla: 'acuerdos', formato: 'FO-E01-01', titulo: 'Acuerdos', proceso: 'E.01',
    descripcion: 'Acuerdos de cada reunión con responsable y fecha.',
    orden: { key: 'fecha_limite', asc: true },
    campos: [
      { key: 'reunion_id', label: 'Reunión', tipo: 'reunion', requerido: true, enLista: true },
      { key: 'descripcion', label: 'Acuerdo', tipo: 'textoLargo', requerido: true, enLista: true },
      { key: 'responsable', label: 'Responsable', tipo: 'texto', requerido: true, enLista: true },
      { key: 'fecha_limite', label: 'Fecha límite', tipo: 'fecha', requerido: true, enLista: true },
      { key: 'fecha_cumplido', label: 'Cumplido el', tipo: 'fecha', enLista: true },
    ],
  },
  metas: {
    tabla: 'metas', formato: 'IN', titulo: 'Metas de los indicadores', proceso: 'E.01', clave: 'indicador',
    descripcion: 'Las fija Henry después de la línea base. Sin meta, el indicador se muestra sin semáforo.',
    orden: { key: 'indicador', asc: true },
    campos: [
      { key: 'indicador', label: 'Indicador', tipo: 'texto', requerido: true, enLista: true, ayuda: 'Código del portafolio, p. ej. M.01.I01' },
      { key: 'sentido', label: 'Es mejor', tipo: 'opcion', requerido: true, enLista: true, opciones: [{ valor: 'mayor', texto: 'Más alto' }, { valor: 'menor', texto: 'Más bajo' }] },
      { key: 'verde', label: 'Verde desde', tipo: 'numero', requerido: true, enLista: true },
      { key: 'amarillo', label: 'Amarillo desde', tipo: 'numero', requerido: true, enLista: true, ayuda: 'Peor que esto es rojo' },
    ],
  },
};

/** Devuelve el primer error de validación del registro, o null si está bien. */
export function validar(def: DefTabla, r: Registro): string | null {
  for (const c of def.campos) {
    const v = r[c.key];
    const vacio = v === undefined || v === null || v === '';
    if (c.requerido && vacio && c.tipo !== 'si_no') return `Falta: ${c.label}`;
    if (!vacio && c.tipo === 'numero') {
      const n = Number(v);
      if (Number.isNaN(n)) return `${c.label} debe ser un número`;
      if (c.min !== undefined && n < c.min) return `${c.label} debe ser al menos ${c.min}`;
      if (c.max !== undefined && n > c.max) return `${c.label} debe ser como máximo ${c.max}`;
    }
    if (!vacio && c.tipo === 'opcion' && c.opciones && !c.opciones.some((o) => o.valor === v)) return `${c.label}: opción no válida`;
  }
  if (def.tabla === 'contactos' && r.resultado === 'no_cerrado' && !r.motivo_no_cierre) return 'Registra el motivo de no cierre';
  return null;
}
