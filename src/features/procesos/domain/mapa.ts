export const NOMBRES: Record<string, string> = {
  'E.01': 'Planeamiento y acuerdos', 'E.02': 'Gestión de calidad', 'E.03': 'Marketing', 'E.04': 'Alianzas',
  'M.01': 'Comercial', 'M.02': 'Investigación', 'M.03': 'Entrega de proyectos',
  'M.05': 'Apoyo a aliados', 'M.06': 'Acompañamiento', 'M.07': 'Satisfacción del cliente', 'M.08': 'Programas de formación',
  'S.01': 'Finanzas y cobranza', 'S.02': 'Especialistas', 'S.03': 'Expedientes', 'S.04': 'Contratos', 'S.05': 'Herramientas',
};
/** Procesos del portafolio, fijados antes de sumar los creados por Gerencia. Estos no se archivan. */
export const ORIGINALES: ReadonlySet<string> = new Set(Object.keys(NOMBRES));
