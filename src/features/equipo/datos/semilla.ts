// features/equipo/datos/semilla.ts — SOLO DEMO. Personas, proyectos y registros ficticios, con fechas relativas a hoy.
// No hay indicadores escritos: todo lo que muestran las pantallas se calcula desde estas filas.

import { addDays, addMonths } from '../../../lib/autofill';
import { empresaEnMarcha } from '../../demo/marcha';
import { ID, type Escenario } from './escenario';
import { inicioMes, lunes } from '../dominio/indicadores';
import { AREA_INVESTIGACION, type Actividad, type Estado, type Evento, type Persona, type Proyecto } from '../dominio/tipos';

export { ID, type Escenario };

export const ESCENARIOS: Record<Escenario, { nombre: string; descripcion: string }> = {
  marcha: { nombre: 'Empresa en marcha', descripcion: 'Solo Henry, Johann, Teddy y Jeferson, con cinco meses de trabajo registrado.' },
  normal: { nombre: 'Operación normal', descripcion: 'Avances mixtos, algunas observaciones y algún proyecto atrasado.' },
  retrasos: { nombre: 'Equipo con retrasos', descripcion: 'Varias entregas vencidas y trabajo acumulado por revisar.' },
  al_dia: { nombre: 'Equipo al día', descripcion: 'Sin entregas vencidas ni observaciones pendientes.' },
};

const persona = (id: number, nombre: string, correo: string, datos: Partial<Persona>, hoy: string): Persona => ({
  id, nombre, correo, telefono: '', cargo: '', funcion: '', perfil: 'investigacion', area: AREA_INVESTIGACION, procesos: ['M.02'],
  supervisorId: ID.teddy, ingreso: addDays(hoy, -200), fin: null, activo: true, excepciones: { conceder: [], quitar: [] },
  actividades: [], guiaVista: true, acceso: { estado: 'activo', sesion: 1 }, version: 1, ...datos,
});

const PLANES: { nombre: string; cliente: string; inicio: number; dias: number; equipo: number[]; prioridad: Proyecto['prioridad']; ingreso: number; atraso?: boolean }[] = [
  { nombre: 'Clima laboral en empresas de servicios', cliente: 'Cliente ficticio A', inicio: -100, dias: 58, equipo: [ID.lucia, ID.diego, ID.renzo], prioridad: 'media', ingreso: 6800 },
  { nombre: 'Gestión de residuos en mercados locales', cliente: 'Cliente ficticio B', inicio: -92, dias: 70, equipo: [ID.camila, ID.renzo, ID.diego], prioridad: 'media', ingreso: 7200 },
  { nombre: 'Calidad de servicio en transporte urbano', cliente: 'Cliente ficticio C', inicio: -84, dias: 74, equipo: [ID.lucia, ID.camila], prioridad: 'baja', ingreso: 6500 },
  { nombre: 'Productividad agrícola en zonas altoandinas', cliente: 'Cliente ficticio D', inicio: -63, dias: 84, equipo: [ID.lucia, ID.diego, ID.camila], prioridad: 'alta', ingreso: 8900 },
  { nombre: 'Hábitos de lectura en estudiantes universitarios', cliente: 'Cliente ficticio E', inicio: -56, dias: 77, equipo: [ID.camila, ID.bruno], prioridad: 'media', ingreso: 5400, atraso: true },
  { nombre: 'Uso de energía solar en pequeñas empresas', cliente: 'Cliente ficticio F', inicio: -49, dias: 91, equipo: [ID.diego, ID.lucia], prioridad: 'alta', ingreso: 9600 },
  { nombre: 'Seguridad alimentaria en comunidades rurales', cliente: 'Cliente ficticio G', inicio: -42, dias: 63, equipo: [ID.andrea, ID.bruno, ID.lucia], prioridad: 'alta', ingreso: 7800, atraso: true },
  { nombre: 'Comercio electrónico en micronegocios', cliente: 'Cliente ficticio H', inicio: -28, dias: 84, equipo: [ID.camila, ID.andrea], prioridad: 'media', ingreso: 6100 },
  { nombre: 'Salud ocupacional en obras de construcción', cliente: 'Cliente ficticio I', inicio: -3, dias: 70, equipo: [ID.valentina, ID.diego, ID.lucia], prioridad: 'media', ingreso: 7000 },
];

const PASOS: { tipo: string; titulo: string; horas: number; entregable: boolean }[] = [
  { tipo: 'Búsqueda bibliográfica', titulo: 'Reunir 30 fuentes recientes', horas: 12, entregable: true },
  { tipo: 'Elaboración de antecedentes', titulo: 'Redactar los antecedentes', horas: 14, entregable: true },
  { tipo: 'Elaboración de matrices', titulo: 'Armar la matriz de consistencia', horas: 8, entregable: true },
  { tipo: 'Recolección de datos', titulo: 'Aplicar y ordenar las encuestas', horas: 16, entregable: false },
  { tipo: 'Análisis estadístico', titulo: 'Procesar y analizar los datos', horas: 14, entregable: true },
  { tipo: 'Tablas y gráficos', titulo: 'Preparar tablas y gráficos', horas: 8, entregable: true },
  { tipo: 'Redacción de documentos', titulo: 'Redactar resultados y conclusiones', horas: 16, entregable: true },
  { tipo: 'Preparación de entregables', titulo: 'Revisar el formato y armar el informe final', horas: 6, entregable: true },
];

export interface GastoSemilla { proyectoId: number | null; personaId: number; concepto: string; importe: number; fecha: string; categoria: number; situacion: 'validado' | 'pendiente' | 'observado'; vinculado: boolean; operacion: string; observacion?: string }

export function sembrar(hoy: string, escenario: Escenario = 'normal'): Estado {
  const d = (n: number) => addDays(hoy, n);
  const personas: Persona[] = [
    persona(ID.henry, 'Henry Torres Rivera', 'henry@demo.blackbelt.local', { perfil: 'gerente_general', cargo: 'Gerente general', funcion: 'Dirige la organización, aprueba gastos y decide prioridades.', area: 'DIR', procesos: ['E.01', 'M.03', 'M.06', 'M.08', 'S.01'], supervisorId: null, ingreso: d(-900) }, hoy),
    persona(ID.johann, 'Johann Herrera Ramos', 'johann@demo.blackbelt.local', { perfil: 'admin_calidad', cargo: 'Administración y calidad', funcion: 'Administra el sistema, cuida la calidad y mejora los procesos.', area: 'CAL', procesos: ['E.02', 'M.07', 'S.02', 'S.03', 'S.04', 'S.05'], supervisorId: ID.henry, ingreso: d(-400) }, hoy),
    persona(ID.teddy, 'Teddy García Murrieta', 'teddy@demo.blackbelt.local', { perfil: 'responsable_area', cargo: 'Alianzas e investigación', funcion: 'Dirige los proyectos de investigación y gestiona las alianzas.', procesos: ['E.04', 'M.02', 'M.05'], supervisorId: ID.henry, ingreso: d(-400) }, hoy),
    persona(ID.jeferson, 'Jeferson Rodríguez Mallqui', 'jeferson@demo.blackbelt.local', { perfil: 'responsable_proceso', cargo: 'Marca y marketing', funcion: 'Cuida la marca, publica contenido y atiende consultas comerciales.', area: 'MKT', procesos: ['E.03', 'M.01'], supervisorId: ID.henry, ingreso: d(-380) }, hoy),
    persona(ID.lucia, 'Lucía Paredes Soto', 'lucia.paredes@example.com', { cargo: 'Asistente de investigación', funcion: 'Redacta antecedentes, resultados e informes.', excepciones: { conceder: ['registrar_gasto'], quitar: [] } }, hoy),
    persona(ID.diego, 'Diego Salas Quiroz', 'diego.salas@example.com', { cargo: 'Analista de datos', funcion: 'Procesa y analiza los datos de los proyectos.' }, hoy),
    persona(ID.camila, 'Camila Rivas León', 'camila.rivas@example.com', { cargo: 'Asistente de investigación', funcion: 'Busca fuentes y elabora matrices.', excepciones: { conceder: ['registrar_gasto'], quitar: [] } }, hoy),
    persona(ID.bruno, 'Bruno Tello Arce', 'bruno.tello@example.com', { perfil: 'temporal', cargo: 'Encuestador', funcion: 'Aplica encuestas y ordena los datos de campo.', ingreso: d(-60), fin: d(60) }, hoy),
    persona(ID.andrea, 'Andrea Núñez Pinto', 'andrea.nunez@example.com', { cargo: 'Asistente de investigación', funcion: 'Apoya en la recolección y el orden de la información.', ingreso: d(-50) }, hoy),
    persona(ID.valentina, 'Valentina Cruz Mejía', 'valentina.cruz@example.com', { cargo: 'Practicante de investigación', funcion: 'Apoya en la búsqueda de fuentes y la redacción.', ingreso: d(-3), guiaVista: false }, hoy),
    persona(ID.renzo, 'Renzo Aguilar Vidal', 'renzo.aguilar@example.com', { cargo: 'Asistente de investigación', funcion: 'Apoyó en la redacción de informes.', fin: d(-28), activo: false, acceso: { estado: 'revocado', sesion: 2 } }, hoy),
  ];
  if (escenario === 'marcha') return { ...empresaEnMarcha(hoy).equipo, personas: personas.slice(0, 4) };
  const tarifas: [number, number][] = [[ID.henry, 40], [ID.johann, 30], [ID.teddy, 35], [ID.jeferson, 25], [ID.lucia, 18], [ID.diego, 20], [ID.camila, 16], [ID.bruno, 14], [ID.andrea, 15], [ID.valentina, 12], [ID.renzo, 16]];
  const desde = d(-900);
  const e: Estado = {
    personas, costos: tarifas.map(([personaId, valor]) => ({ personaId, valor, desde })), metas: [], proyectos: [], actividades: [], registros: [], entregas: [],
    reuniones: [], acuerdos: [], bitacora: [], envios: [], aplicadas: [],
  };
  // Un cambio de costo con vigencia: las horas anteriores conservan el valor previo.
  e.costos.push({ personaId: ID.lucia, valor: 20, desde: inicioMes(hoy) });

  const inicioMetas = addMonths(inicioMes(hoy), -5);
  const lunesMetas = lunes(addDays(inicioMetas, 6));
  for (const [personaId, horas, mes] of [[ID.lucia, 24, 3], [ID.diego, 20, 2], [ID.camila, 20, 3], [ID.bruno, 16, 1], [ID.andrea, 16, 2], [ID.valentina, 12, 1]]) {
    const n = e.metas.length;
    e.metas.push({ id: n + 1, personaId, indicador: 'horas', periodo: 'semana', valor: horas, desde: lunesMetas },
      { id: n + 2, personaId, indicador: 'entregables', periodo: 'mes', valor: mes, desde: inicioMetas },
      { id: n + 3, personaId, indicador: 'plazo', periodo: 'mes', valor: 85, desde: inicioMetas });
  }

  const evento = (fecha: string, actorId: number, accion: string, entidad: Evento['entidad'], entidadId: number, detalle = '') =>
    e.bitacora.push({ id: e.bitacora.length + 1, fecha: `${fecha}T10:00:00`, actorId, accion, entidad, entidadId, detalle });

  // Cada persona trabaja como máximo 8 h por día hábil: las horas se ubican en el siguiente día libre.
  const ocupado = new Map<string, number>();
  const trabajar = (a: Actividad, quien: number, total: number, desdeDia: string, hastaDia: string) => {
    let faltan = total; let dia = desdeDia;
    while (faltan > 0 && dia <= hastaDia) {
      const clave = quien + dia; const libre = 8 - (ocupado.get(clave) ?? 0); const semana = new Date(dia).getUTCDay();
      if (semana % 6 !== 0 && libre >= 2) {
        const horas = Math.min(faltan, libre, 4);
        ocupado.set(clave, (ocupado.get(clave) ?? 0) + horas);
        e.registros.push({ id: e.registros.length + 1, actividadId: a.id, personaId: quien, fecha: dia, horas, nota: '', dificultad: '', version: 1 });
        faltan -= horas;
      }
      dia = addDays(dia, 1);
    }
    return total - faltan;
  };

  PLANES.forEach((plan, pi) => {
    const id = pi + 1; const inicio = d(plan.inicio); const entrega = addDays(inicio, plan.dias);
    const actividades: Actividad[] = [];
    PASOS.forEach((paso, i) => {
      const quien = plan.equipo[i % plan.equipo.length];
      let vence = addDays(inicio, Math.round((plan.dias * (i + 1)) / PASOS.length));
      while (new Date(vence).getUTCDay() % 6 === 0) vence = addDays(vence, -1);
      const a: Actividad = { id: e.actividades.length + 1, proyectoId: id, tipo: paso.tipo, titulo: paso.titulo, asignadoId: quien, entrega: vence, horasEstimadas: paso.horas, estado: 'pendiente', entregable: paso.entregable, version: 1 };
      e.actividades.push(a); actividades.push(a);
      const previa = i ? actividades[i - 1].entrega : inicio;
      const margen = Math.round((Date.parse(vence) - Date.parse(hoy)) / 86_400_000);
      const caso = pi * 3 + i;
      const real = Math.max(2, paso.horas + [0, 2, -2, 0, 4, 0, -2][caso % 7]);
      const entregar = (ronda: number, fecha: string, estado: 'por_revisar' | 'observada' | 'aprobada') => {
        const revisada = estado === 'por_revisar' ? null : addDays(fecha, 2) > hoy ? hoy : addDays(fecha, 2);
        e.entregas.push({ id: e.entregas.length + 1, actividadId: a.id, ronda, autorId: quien, fecha, enlace: `https://example.com/entregas/${id}-${i + 1}-v${ronda}`, archivo: '', nota: ronda > 1 ? 'Se corrigió lo observado.' : '', estado, revisorId: revisada ? ID.teddy : null, revisada, observacion: estado === 'observada' ? ['Falta citar tres fuentes en el texto.', 'Revise el formato de las tablas.', 'Amplíe la explicación de los resultados.'][caso % 3] : '' });
        evento(fecha, quien, ronda > 1 ? 'Envió la corrección' : 'Envió a revisión', 'entrega', e.entregas.length, `${a.titulo}, ronda ${ronda}`);
        if (revisada) evento(revisada, ID.teddy, estado === 'aprobada' ? 'Aprobó la entrega' : 'Observó la entrega', 'entrega', e.entregas.length);
      };
      const tarde = escenario !== 'al_dia' && caso % 6 === 5 ? 3 : 0;
      const atrasada = escenario === 'retrasos' ? margen < 0 && margen > -24 && pi > 2 : escenario === 'normal' && !!plan.atraso && margen < 0 && margen > -10;
      const listo = addDays(vence, tarde - 1);
      if (margen < 0 && !atrasada && addDays(listo, 2) <= hoy) {
        trabajar(a, quien, real, previa, listo);
        if (caso % 4 === 1) { entregar(1, listo, 'observada'); const segunda = addDays(listo, 3) > hoy ? hoy : addDays(listo, 3); trabajar(a, quien, 2, addDays(listo, 2), segunda); entregar(2, segunda, 'aprobada'); } else entregar(1, listo, 'aprobada');
        a.estado = 'aprobado';
      } else if (plan.inicio === -3) {
        a.estado = 'pendiente';
      } else if (atrasada) {
        if (caso % 2) { trabajar(a, quien, real, previa, listo); entregar(1, addDays(vence, -1), 'observada'); a.estado = 'observado'; } else { trabajar(a, quien, Math.ceil(real / 2), previa, d(-7)); a.estado = 'en_proceso'; }
      } else if (margen < 3) {
        trabajar(a, quien, real, previa, d(-1)); entregar(1, d(-1), 'por_revisar'); a.estado = 'en_revision';
      } else if (margen <= 14) {
        const usadas = trabajar(a, quien, Math.ceil(real / 2), d(-9), quien === ID.andrea ? d(-7) : hoy);
        if (escenario === 'normal' && usadas && pi % 2 === 1) { entregar(1, d(-4), 'observada'); a.estado = 'observado'; } else if (usadas) a.estado = 'en_proceso';
      }
    });
    const cerrado = actividades.every((a) => a.estado === 'aprobado');
    e.proyectos.push({ id, codigo: `INV-${inicio.slice(0, 4)}-${String(id).padStart(3, '0')}`, nombre: plan.nombre, area: AREA_INVESTIGACION, proceso: 'M.02', cliente: plan.cliente, responsableId: ID.teddy, miembros: plan.equipo, inicio, entrega, prioridad: plan.prioridad, estado: cerrado ? 'terminado' : 'activo', ingreso: plan.ingreso, version: 1 });
    evento(inicio, ID.teddy, 'Creó el proyecto', 'proyecto', id, plan.nombre);
  });
  // El correlativo del código empieza en 001 cada año.
  const porAnio = new Map<string, number>();
  e.proyectos.forEach((p) => { const y = p.inicio.slice(0, 4); porAnio.set(y, (porAnio.get(y) ?? 0) + 1); p.codigo = `INV-${y}-${String(porAnio.get(y)).padStart(3, '0')}`; });

  evento(d(-28), ID.henry, 'Desactivó la cuenta', 'persona', ID.renzo, 'Sin actividades pendientes');
  evento(d(-3), ID.henry, 'Creó al colaborador', 'persona', ID.valentina, 'Colaborador de investigación, a cargo de Teddy García Murrieta');

  const reunion = (id: number, asunto: string, dia: number, hora: string, area: string, organizadorId: number, invitados: number[], nota: string, estado: 'programada' | 'realizada', proyectoId: number | null = null) =>
    e.reuniones.push({ id, asunto, dia: d(dia), hora, area, proyectoId, organizadorId, invitados, nota, estado, version: 1 });
  reunion(1, 'Revisión semanal de objetivos', 2, '09:00', 'DIR', ID.henry, [ID.henry, ID.johann, ID.teddy, ID.jeferson], 'Avances, gastos por aprobar y compromisos.', 'programada');
  reunion(2, 'Avance de proyectos de investigación', 1, '15:00', AREA_INVESTIGACION, ID.teddy, [ID.teddy, ID.lucia, ID.diego, ID.camila, ID.andrea], 'Traer el avance de sus actividades.', 'programada', 4);
  reunion(3, 'Plan de campañas del próximo mes', 3, '11:00', 'MKT', ID.johann, [ID.johann, ID.jeferson], '', 'programada');
  reunion(4, 'Cierre semanal', -5, '17:00', 'DIR', ID.henry, [ID.henry, ID.johann, ID.teddy, ID.jeferson], 'Se revisaron los proyectos atrasados.', 'realizada');
  reunion(5, 'Metodología del estudio altoandino', -12, '10:00', AREA_INVESTIGACION, ID.teddy, [ID.teddy, ID.lucia, ID.diego], '', 'realizada', 4);
  reunion(6, 'Revisión mensual de calidad', -20, '09:00', 'CAL', ID.johann, [ID.henry, ID.johann, ID.teddy], '', 'realizada');
  const alDia = escenario === 'al_dia';
  ([[4, 'Presentar un plan para los proyectos atrasados', ID.teddy, -1, alDia ? -1 : null], [4, 'Enviar el presupuesto de publicidad', ID.jeferson, 2, null], [4, 'Actualizar el tablero de calidad', ID.johann, 4, null],
    [5, 'Compartir la base de datos depurada', ID.diego, 1, null], [5, 'Definir la muestra final', ID.lucia, -8, -9], [6, 'Cerrar las observaciones de noviembre', ID.johann, -10, -10], [6, 'Revisar los contratos por vencer', ID.henry, 5, null], [6, 'Proponer dos convenios nuevos', ID.teddy, 8, null]] as [number, string, number, number, number | null][])
    .forEach(([reunionId, texto, responsableId, limite, hecho], i) => e.acuerdos.push({ id: i + 1, reunionId, texto, responsableId, limite: d(limite), cumplido: hecho === null ? null : d(hecho) }));

  if (escenario === 'retrasos') e.registros = e.registros.filter((r) => r.fecha < d(-6) || r.personaId === ID.lucia);
  e.bitacora.sort((a, b) => a.fecha.localeCompare(b.fecha)).forEach((b, i) => { b.id = i + 1; });
  return e;
}

/** Gastos ficticios de los proyectos. Viven en el libro de Finanzas, no en este módulo. */
export function gastosSemilla(hoy: string, escenario: Escenario = 'normal'): GastoSemilla[] {
  const d = (n: number) => addDays(hoy, n);
  const g = (proyectoId: number | null, personaId: number, concepto: string, importe: number, dia: number, categoria: number, situacion: GastoSemilla['situacion'], vinculado = false, observacion?: string): GastoSemilla =>
    ({ proyectoId, personaId, concepto, importe, fecha: d(dia), categoria, situacion, vinculado, operacion: `DEMO-OP-${7000 + dia}-${importe * 100}`, observacion });
  if (escenario === 'marcha') return [
    g(1, ID.teddy, 'Impresión de encuestas', 85, -75, 5, 'validado'), g(4, ID.teddy, 'Movilidad para entrevistas', 60, -44, 7, 'validado'), g(9, ID.teddy, 'Base de datos académica', 120, -26, 3, 'validado', true),
    g(14, ID.teddy, 'Licencia de análisis estadístico', 160, -9, 3, 'validado'), g(17, ID.teddy, 'Impresión de cuestionarios', 48.5, -3, 5, 'pendiente'), g(18, ID.teddy, 'Movilidad para encuestas', 72, -1, 7, 'pendiente'),
    g(16, ID.teddy, 'Fotocopias de instrumentos', 35, -5, 5, 'observado', false, 'El comprobante no se lee. Adjunte una imagen más clara.'),
  ];
  return [
    g(1, ID.lucia, 'Impresión de encuestas', 85, -80, 5, 'validado'), g(2, ID.camila, 'Movilidad a mercados', 60, -60, 7, 'validado'),
    g(3, ID.lucia, 'Suscripción a base de datos', 120, -45, 3, 'validado', true), g(4, ID.lucia, 'Movilidad a comunidades', 150, -20, 7, 'validado'),
    g(5, ID.camila, 'Incentivos para encuestados', 90, -14, 5, 'validado'), g(6, ID.teddy, 'Licencia de análisis estadístico', 210, -9, 3, 'validado', true),
    g(4, ID.lucia, 'Impresión de cuestionarios', 48.5, -4, 5, 'pendiente'), g(7, ID.lucia, 'Movilidad para encuestas', 72, -2, 7, 'pendiente'),
    g(8, ID.camila, 'Fotocopias de instrumentos', 35, -5, 5, 'observado', false, 'El comprobante no se lee. Adjunte una imagen más clara.'),
  ];
}
