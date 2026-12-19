import { DEMO_MODE } from '../../../lib/demo-mode';
// features/procesos/domain/catalogo.ts
// Catálogo de los 36 indicadores del portafolio de procesos (procesos.blackbeltcorp.com, datos.js v0.12).
// origen 'auto': el sistema los calcula con los formatos (domain/indicadores.ts).
// origen 'manual': se registra su valor cada periodo en la pestaña «Registrar avance» (tabla mediciones).
// Si el portafolio cambia, actualizar esta lista con los mismos códigos.

export type Sentido = 'mayor' | 'menor';

export interface DefIndicador {
  cod: string;
  proceso: string;
  nombre: string;
  /** Unidad corta para mostrar el valor. */
  unidad: string;
  frecuencia: string;
  responsable: string;
  formula: string;
  fuente: string;
  /** Sentido por defecto (para precargar la meta); manda el de la meta. */
  sentido: Sentido;
  origen: 'auto' | 'manual';
}

const d = (cod: string, nombre: string, unidad: string, frecuencia: string, responsable: string, formula: string, fuente: string,
  origen: 'auto' | 'manual', sentido: Sentido = 'mayor'): DefIndicador =>
  ({ cod, proceso: cod.slice(0, 4), nombre, unidad, frecuencia, responsable, formula, fuente, sentido, origen });

export const CATALOGO: DefIndicador[] = [
  d('E.01.I01', 'Cumplimiento de objetivos', '%', 'Mensual', 'Henry', 'Objetivos cumplidos ÷ objetivos planificados × 100', DEMO_MODE ? 'Objetivos mensuales del equipo' : 'Plan mensual y actas de revisión', DEMO_MODE ? 'auto' : 'manual'),
  d('E.01.I02', 'Cumplimiento de acuerdos', '%', 'Mensual', 'Johann', 'Acuerdos cumplidos en la fecha ÷ acuerdos con fecha vencida × 100', 'FO-E01-01 Acta de reunión', 'auto'),
  d('E.01.I03', 'Reuniones de calidad y planeamiento realizadas', '%', 'Mensual', 'Johann', 'Reuniones realizadas ÷ reuniones programadas × 100', 'Actas', 'manual'),
  d('E.02.I01', 'Procesos estandarizados aprobados', '%', 'Mensual', 'Johann', 'Procesos con documentación aprobada por Henry ÷ 17 procesos del mapa × 100', 'Portafolio de procesos', 'manual'),
  d('E.02.I02', 'Aplicación de documentos en piloto', '%', 'Por piloto', 'Johann', 'Registros llenados en los casos piloto ÷ registros exigidos × 100', 'Expedientes de casos piloto', 'manual'),
  d('E.02.I03', 'Acciones correctivas cerradas a tiempo', '%', 'Mensual', 'Johann', 'Acciones cerradas y verificadas en la fecha ÷ acciones con fecha vencida × 100', 'FO-E02-02', 'auto'),
  d('E.02.I04', 'Avances conformes en el muestreo', '%', 'Mensual', 'Johann', 'Avances revisados sin hallazgos ÷ avances revisados × 100', 'FO-E02-01', 'auto'),
  d('E.02.I05', 'Reclamos atendidos en plazo', '%', 'Mensual', 'Johann', 'Reclamos respondidos en el plazo ÷ reclamos recibidos × 100', 'FO-E02-03', 'auto'),
  d('E.03.I01', 'Contactos por canal', 'n.º', 'Mensual', 'Jeferson', 'N.° de contactos nuevos por canal (referido, redes, Facebook Ads)', 'FO-M01-01 Registro de contactos', 'auto'),
  d('E.03.I02', 'Costo de captación por Ads', 'S/', 'Mensual', 'Jeferson y Henry', 'Inversión en Facebook Ads ÷ contratos con origen Ads', 'FO-M01-01 y gasto en Ads', 'manual', 'menor'),
  d('E.04.I01', 'Conformidad de trabajos con aliados', '%', 'Mensual', 'Teddy', 'Trabajos con aliado entregados conformes ÷ trabajos con aliado × 100', 'Evaluación de aliados', 'manual'),
  d('M.01.I01', 'Tasa de conversión', '%', 'Mensual', 'Henry', 'Contratos firmados ÷ reuniones Meet realizadas × 100', 'FO-M01-01 Registro de contactos', 'auto'),
  d('M.01.I02', 'Tiempo de cierre', 'días', 'Mensual', 'Henry', 'Promedio de días entre el primer contacto y la firma del contrato', 'FO-M01-01', 'auto', 'menor'),
  d('M.01.I03', 'Contratos completos', '%', 'Mensual', 'Johann (verificación)', 'Contratos con cotización, cronograma, rondas de corrección y cambios definidos ÷ contratos firmados × 100', 'Contratos en la carpeta del caso', 'auto'),
  d('M.01.I04', 'Precio promedio por caso', 'S/', 'Mensual', 'Henry', 'Suma de precios contratados ÷ contratos firmados', 'FO-M01-01', 'manual'),
  d('M.01.I05', 'Tiempo de primera respuesta', 'min', 'Mensual', 'Henry', 'Promedio de minutos entre la respuesta automática y la primera respuesta de Henry', 'FO-M01-01 (hora de contacto y de respuesta)', 'auto', 'menor'),
  d('M.02.I01', 'Aceptación en primera entrega', '%', 'Mensual', 'Henry', 'Entregas aceptadas sin observaciones ÷ entregas realizadas × 100', 'FO-M02-02 Control de entregas y revisiones', 'auto'),
  d('M.02.I02', 'Rondas de corrección por caso', 'rondas', 'Mensual', 'Henry', 'Total de rondas de corrección ÷ casos cerrados', 'FO-M02-02', 'auto', 'menor'),
  d('M.02.I03', 'Entregas a tiempo', '%', 'Mensual', 'Henry', 'Entregas en la fecha pactada ÷ entregas realizadas × 100', 'FO-M02-01 y FO-M02-02', 'auto'),
  d('M.02.I04', 'Entregables técnicos con revisor competente', '%', 'Mensual', 'Henry', 'Entregables técnicos revisados por especialista competente ÷ entregables técnicos × 100', 'FO-M02-02', 'manual'),
  d('M.02.I05', 'Avances con reporte de %SIM e %IA', '%', 'Mensual', 'Henry', 'Avances entregados con reporte de %SIM e %IA ÷ avances entregados de servicios SV-01 a SV-03 × 100', 'FO-M02-02 Control de entregas y revisiones', 'auto'),
  d('M.02.I06', 'Mezcla de servicios', '%', 'Mensual', 'Henry', 'Casos contratados por servicio (SV-01 a SV-05) ÷ casos contratados × 100', 'FO-M01-01 Registro de contactos', 'manual'),
  d('M.03.I01', 'Proyectos entregados a tiempo', '%', 'Por proyecto', 'Por definir', 'Proyectos entregados en la fecha pactada ÷ proyectos entregados × 100', 'Por definir', 'manual'),
  d('M.04.I01', 'Avance de ZIGO según plan', '%', 'Mensual', 'Por definir', 'Hitos cumplidos ÷ hitos planificados a la fecha × 100', 'Plan de hitos con el tercero', 'manual'),
  d('M.05.I01', 'Proyectos de aliados apoyados', 'n.º', 'Mensual', 'Henry', 'N.° de proyectos de aliados con participación de BLACKBELT en el periodo', 'Registro de proyectos', 'manual'),
  d('M.06.I01', 'Clientes que culminan el acompañamiento', '%', 'Mensual', 'Por definir', 'Clientes que terminan el servicio ÷ clientes que lo iniciaron × 100', 'Por definir', 'manual'),
  d('M.07.I01', 'Satisfacción del cliente', 'pts', 'Mensual', 'Johann', 'Promedio del puntaje de las encuestas (intermedia y final) de los casos del periodo', 'Google Forms', 'auto'),
  d('M.07.I02', 'Tasa de respuesta de encuestas', '%', 'Mensual', 'Johann', 'Encuestas respondidas ÷ encuestas enviadas × 100 (intermedia y final por separado)', 'Google Forms y FO-M02-02', 'auto'),
  d('M.07.I03', 'Casos cerrados con conformidad', '%', 'Mensual', 'Henry', 'Casos con conformidad registrada ÷ casos cerrados × 100', 'FO-M07-01', 'auto'),
  d('M.08.I01', 'Inscritos y satisfacción por programa', 'n.º', 'Por programa', 'Jair', 'N.° de inscritos por programa (valor); promedio de la evaluación del participante (en el comentario)', 'Por definir', 'manual'),
  d('S.01.I01', 'Margen por caso', '%', 'Por caso / mensual', 'Henry', '(Ingreso del caso − costos directos) ÷ ingreso del caso × 100', 'Excel y sistema propio de costos', 'manual'),
  d('S.01.I02', 'Cobranza a tiempo', '%', 'Mensual', 'Henry', 'Hitos cobrados en la fecha pactada ÷ hitos vencidos × 100', 'Sistema propio de costos', 'manual'),
  d('S.02.I01', 'Especialistas con requisitos y revisión registrados', '%', 'Mensual', 'Henry', 'Casos con especialista que tienen requisitos y revisión registrados ÷ casos con especialista × 100', 'Expediente del caso', 'manual'),
  d('S.03.I01', 'Expedientes completos', '%', 'Mensual', 'Johann (verificación)', 'Casos con expediente completo y versionado en Drive ÷ casos activos × 100', 'Google Drive', 'manual'),
  d('S.04.I01', 'Casos con contrato antes de iniciar', '%', 'Mensual', 'Henry', 'Casos iniciados con contrato firmado ÷ casos iniciados × 100', 'Expedientes', 'auto'),
  d('S.05.I01', 'Incidencias que afectan entregas', 'n.º', 'Mensual', 'Por definir', 'N.° de incidencias de herramientas que retrasaron una entrega', 'Registro de incidencias', 'manual', 'menor'),
];

export const CATALOGO_POR_COD = new Map(CATALOGO.map((i) => [i.cod, i]));
export const MANUALES = CATALOGO.filter((i) => i.origen === 'manual');

export const opcionIndicador = (i: DefIndicador) => ({ valor: i.cod, texto: `${i.cod} · ${i.nombre}` });
