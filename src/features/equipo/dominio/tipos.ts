// features/equipo/dominio/tipos.ts
// Colaboradores, permisos y trabajo de investigación. Un dato se registra una sola vez y el resto se calcula.

export type PerfilId =
  | 'gerente_general' | 'admin_calidad' | 'responsable_area' | 'responsable_proceso'
  | 'colaborador' | 'investigacion' | 'temporal' | 'lectura';

export type Accion =
  | 'ver' | 'registrar' | 'editar_propios' | 'editar_equipo' | 'asignar' | 'revisar'
  | 'exportar' | 'administrar' | 'archivar' | 'ver_costos' | 'registrar_gasto'
  | 'programar_reunion' | 'validar_gasto';

/** Excepciones sobre el perfil: acciones que se suman o se quitan a una persona. */
export interface Excepciones { conceder: Accion[]; quitar: Accion[] }

export type EstadoAcceso = 'sin_acceso' | 'clave_temporal' | 'activo' | 'revocado';
export interface Acceso {
  estado: EstadoAcceso;
  /** Resumen PBKDF2 de la clave; la clave nunca se guarda. */
  huella?: string;
  sal?: string;
  /** Vencimiento de la clave temporal (ISO). */
  vence?: string;
  /** Sube al restablecer o revocar: las sesiones anteriores dejan de valer. */
  sesion: number;
}

export interface Persona {
  id: number;
  nombre: string;
  correo: string;
  telefono: string;
  cargo: string;
  funcion: string;
  perfil: PerfilId;
  area: string;
  procesos: string[];
  supervisorId: number | null;
  ingreso: string;
  fin: string | null;
  activo: boolean;
  excepciones: Excepciones;
  /** Tipos de actividad que puede realizar; vacío = cualquiera. */
  actividades: string[];
  guiaVista: boolean;
  acceso: Acceso;
  version: number;
}

/** El costo por hora tiene vigencia: cambiarlo no altera los costos de semanas anteriores. */
export interface CostoHora { personaId: number; desde: string; valor: number }

export type IndicadorMeta = 'entregables' | 'horas' | 'plazo';
/** Una meta rige desde el período en que empieza; los períodos anteriores conservan la suya. */
export interface MetaPersona {
  id: number; personaId: number; indicador: IndicadorMeta; periodo: 'semana' | 'mes'; valor: number; desde: string;
}

export type Prioridad = 'alta' | 'media' | 'baja';
export interface Proyecto {
  id: number; codigo: string; nombre: string; area: string; proceso: string;
  /** Confidencial: solo lo ve quien supervisa el área. */
  cliente: string;
  responsableId: number;
  miembros: number[];
  inicio: string; entrega: string;
  prioridad: Prioridad;
  estado: 'activo' | 'terminado' | 'archivado';
  /** Ingreso contratado atribuible (S/), o null si no se conoce. */
  ingreso: number | null;
  version: number;
}

export type EstadoActividad = 'pendiente' | 'en_proceso' | 'en_revision' | 'observado' | 'corregido' | 'aprobado';
export interface Actividad {
  id: number; proyectoId: number; tipo: string; titulo: string; asignadoId: number;
  entrega: string; horasEstimadas: number; estado: EstadoActividad;
  /** Produce un documento que cuenta como resultado al aprobarse. */
  entregable: boolean;
  version: number;
}

export interface RegistroHoras {
  id: number; actividadId: number; personaId: number; fecha: string; horas: number;
  nota: string; dificultad: string; version: number;
}

export interface Entrega {
  id: number; actividadId: number; ronda: number; autorId: number; fecha: string;
  enlace: string; archivo: string; nota: string;
  estado: 'por_revisar' | 'observada' | 'aprobada';
  revisorId: number | null; revisada: string | null; observacion: string;
}

export interface Reunion {
  id: number; asunto: string; dia: string; hora: string; area: string; proyectoId: number | null;
  organizadorId: number; invitados: number[]; nota: string;
  estado: 'programada' | 'realizada' | 'cancelada'; version: number;
}
export interface Acuerdo {
  id: number; reunionId: number; texto: string; responsableId: number; limite: string; cumplido: string | null;
}

export interface Evento {
  id: number; fecha: string; actorId: number; accion: string;
  entidad: 'persona' | 'proyecto' | 'actividad' | 'entrega' | 'registro' | 'reunion' | 'acuerdo' | 'gasto';
  entidadId: number; detalle: string;
}

export interface Envio {
  clave: string; fecha: string; personaId: number; asunto: string; intentos: number;
  estado: 'simulado' | 'fallido'; error: string;
}

export interface Estado {
  personas: Persona[]; costos: CostoHora[]; metas: MetaPersona[];
  proyectos: Proyecto[]; actividades: Actividad[]; registros: RegistroHoras[]; entregas: Entrega[];
  reuniones: Reunion[]; acuerdos: Acuerdo[]; bitacora: Evento[]; envios: Envio[];
  /** Claves de operaciones ya aplicadas: un doble clic no guarda dos veces. */
  aplicadas: string[];
}

export const ESTADO_VACIO: Estado = {
  personas: [], costos: [], metas: [], proyectos: [], actividades: [], registros: [], entregas: [],
  reuniones: [], acuerdos: [], bitacora: [], envios: [], aplicadas: [],
};

export const AREA_INVESTIGACION = 'U03-MET';

export const TIPOS_ACTIVIDAD = [
  'Búsqueda bibliográfica', 'Revisión de artículos científicos', 'Elaboración de antecedentes', 'Elaboración de matrices',
  'Organización de información', 'Recolección de datos', 'Procesamiento de datos', 'Análisis estadístico',
  'Redacción de documentos', 'Tablas y gráficos', 'Corrección de observaciones', 'Revisión de formato',
  'Apoyo metodológico', 'Preparación de entregables',
];

export const NOMBRE_ESTADO: Record<EstadoActividad, string> = {
  pendiente: 'Pendiente', en_proceso: 'En proceso', en_revision: 'En revisión',
  observado: 'Observado', corregido: 'Corregido, por revisar', aprobado: 'Aprobado',
};
