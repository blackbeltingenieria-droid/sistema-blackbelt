// features/demo/marcha.ts — SOLO DEMO. «Empresa en marcha»: cinco meses de trabajo de Henry, Johann, Teddy y Jeferson, todo ficticio.
// Una sola cadena alimenta todos los módulos: contacto → contrato → cobro → proyecto → entrega → encuesta → indicador.
// Los clientes son anónimos. Los conceptos se parecen a los que usa la empresa; los importes son inventados.
import { addDays, addMonths } from '../../lib/autofill';
import type { DbBudget, DbInvestment, DbLaborContract, DbMovement, DbTask, ExpenseClass, RecordType, TaskStatus } from '../../types/database';
import { ID } from '../equipo/datos/escenario';
import { entregablesAprobados, lunes } from '../equipo/dominio/indicadores';
import { AREA_INVESTIGACION, type Actividad, type Estado } from '../equipo/dominio/tipos';
import { investmentNote } from '../investments/domain/performance';
import { withLaborTag } from '../labor/domain/labor';
import { pairNote } from '../movements/domain/quick-entry';
import { procesosUnicos, semanas, tarifas, type Persona, type Registro as Semana } from '../procesos/areas/modelo';
import { periodo, type Objetivo } from '../procesos/domain/objetivos';
import type { NombreTabla, Registro } from '../procesos/domain/tablas';
import { makeRng } from './constants';
import type { DemoDataset } from './index';

export const MESES_MARCHA = 5;
const CUENTA: Record<Persona, number> = { Henry: ID.henry, Johann: ID.johann, Teddy: ID.teddy, Jeferson: ID.jeferson };
const COMPLETO: Record<Persona, string> = { Henry: 'Henry Torres Rivera', Johann: 'Johann Herrera Ramos', Teddy: 'Teddy García Murrieta', Jeferson: 'Jeferson Rodríguez Mallqui' };
const NOMBRE = Object.fromEntries(Object.entries(CUENTA).map(([n, id]) => [id, n])) as Record<number, Persona>;

const TEMAS = ['Clima laboral en empresas de servicios', 'Residuos en mercados locales', 'Calidad del transporte urbano', 'Productividad agrícola altoandina', 'Hábitos de lectura universitaria', 'Energía solar en pequeñas empresas',
  'Seguridad alimentaria rural', 'Comercio electrónico en micronegocios', 'Seguridad en obras de construcción', 'Gestión de inventarios', 'Calidad del agua en comunidades', 'Educación financiera en jóvenes', 'Tiempos de atención en salud', 'Mantenimiento de maquinaria', 'Turismo sostenible', 'Compras públicas locales',
  'Reciclaje en centros educativos', 'Hábitos alimentarios en escolares', 'Riego tecnificado en laderas', 'Trato al usuario en salud', 'Logística de última milla', 'Marca personal de emprendedores', 'Consumo eléctrico en viviendas', 'Ausentismo en plantas industriales', 'Lectura crítica en secundaria', 'Ventas por redes sociales', 'Accesibilidad en espacios públicos', 'Costos de producción de café', 'Seguridad vial en avenidas', 'Pavimentos con material reciclado', 'Rotación de personal en tiendas', 'Control de calidad en panaderías', 'Uso de datos en municipios', 'Estrés laboral en docentes', 'Drenaje urbano en época de lluvia', 'Cooperativas de cacao', 'Aprendizaje con tecnología', 'Cadena de frío en alimentos', 'Satisfacción en hoteles', 'Ruido en zonas comerciales', 'Reforestación con especies nativas', 'Cultura tributaria en mercados', 'Diseño de puestos de trabajo', 'Ahorro familiar en zonas rurales', 'Bibliotecas digitales', 'Tratamiento de aguas grises', 'Liderazgo en equipos pequeños', 'Prevención de riesgos en talleres'];
const CICLO = ['SV-04', 'SV-01', 'SV-05', 'SV-03', 'SV-04', 'SV-01', 'SV-02', 'SV-05'] as const;
const SERVICIO: Record<typeof CICLO[number], { nombre: string; precios: number[]; partes: string[]; cada: number }> = {
  'SV-01': { nombre: 'Tesis', precios: [2400, 3000, 2000], partes: ['Planteamiento y objetivos', 'Marco teórico', 'Resultados', 'Informe final'], cada: 13 },
  'SV-02': { nombre: 'Plan de tesis', precios: [1200], partes: ['Planteamiento y objetivos', 'Plan completo'], cada: 12 },
  'SV-03': { nombre: 'Artículo', precios: [1500], partes: ['Estructura y fuentes', 'Resultados', 'Artículo final'], cada: 11 },
  'SV-04': { nombre: 'Levantamiento de observaciones', precios: [700, 800, 400], partes: ['Primeras correcciones', 'Documento corregido'], cada: 8 },
  'SV-05': { nombre: 'Asesoramiento', precios: [200, 300], partes: ['Sesión y resumen'], cada: 5 },
};
// Un valor por mes, del más antiguo al actual: la empresa empieza con tropiezos y va mejorando.
const VENTAS = [6, 8, 10, 12, 13]; const SIN_CONTRATO = [9, 10, 11, 11, 10]; const MEETS_PERDIDOS = [6, 6, 5, 5, 4];
const A_TIEMPO = [0.68, 0.78, 0.9, 0.96, 0.98]; const OBSERVADAS = [0.45, 0.38, 0.3, 0.24, 0.2]; const ESPERA = [8, 6, 5, 3, 2]; const RESPUESTA = [16, 11, 7, 3, 2];
const RESPONDEN = [0.6, 0.7, 0.82, 0.92, 0.95]; const RITMO = [0.8, 0.9, 1, 1.1, 1.15];
/** Procesos sin formato propio: parte de la meta mensual que se logra. */
const LOGRO: Record<string, number[]> = {
  'E.03': [0.55, 0.75, 1, 1.05, 1.4], 'E.04': [0.25, 0.5, 1, 1, 1.5], 'M.05': [0.5, 0.7, 1, 1, 1.4], 'M.06': [0.6, 1, 1, 1, 1.4],
  'M.08': [0.45, 0.6, 0.8, 1, 1.4], 'S.02': [0.5, 1, 1, 1, 1.4], 'S.03': [0.5, 0.62, 0.85, 1, 1.2], 'S.05': [1, 1, 1, 1, 1.4],
};
const HORAS: Record<string, number> = { 'E.01': 7, 'M.03': 8, 'M.06': 8, 'M.08': 4, 'S.01': 6, 'E.02': 8, 'M.07': 3, 'S.02': 3, 'S.03': 6, 'S.04': 3, 'S.05': 3, 'E.03': 20, 'M.01': 13, 'E.04': 7, 'M.05': 6 };
const OBJETIVO: Record<string, string> = {
  'E.01': 'Cumplir los acuerdos del equipo', 'E.02': 'Cerrar las observaciones', 'E.03': 'Difundir la marca', 'E.04': 'Firmar nuevos convenios', 'M.01': 'Cerrar más ventas', 'M.02': 'Entregar informes aprobados', 'M.03': 'Completar entregas a clientes', 'M.05': 'Asesorar a los aliados',
  'M.06': 'Acompañar a los clientes', 'M.07': 'Escuchar a los clientes', 'M.08': 'Llenar los cursos', 'S.01': 'Cobrar a tiempo', 'S.02': 'Evaluar especialistas', 'S.03': 'Tener expedientes completos', 'S.04': 'Firmar los contratos', 'S.05': 'Resolver solicitudes internas',
};
const centimos = (n: number) => Math.round(n * 100) / 100;
const habil = (f: string) => { const d = new Date(f).getUTCDay(); return d === 0 ? addDays(f, 1) : d === 6 ? addDays(f, 2) : f; };

export interface Marcha { dataset: Omit<DemoDataset, 'users'>; capital: { inversiones: DbInvestment[]; contratos: DbLaborContract[] }; equipo: Omit<Estado, 'personas'>; formatos: Omit<Record<NombreTabla, Registro[]>, 'metas'>; semanas: Record<string, Semana[]>; objetivos: Objetivo[] }

export function empresaEnMarcha(hoy: string): Marcha {
  const rng = makeRng(814); const ini = addMonths(`${hoy.slice(0, 7)}-01`, 1 - MESES_MARCHA);
  const meses = Array.from({ length: MESES_MARCHA }, (_, i) => addMonths(ini, i).slice(0, 7));
  const indice = (f: string) => Math.max(0, meses.indexOf(f.slice(0, 7))); const toca = (p: number) => rng() < p;

  // ─── Reuniones y acuerdos
  const reuniones: Estado['reuniones'] = []; const acuerdos: Estado['acuerdos'] = [];
  const todos = Object.values(CUENTA);
  const reunion = (asunto: string, dia: string, hora: string, area: string, organizadorId: number, invitados: number[], nota: string, proyectoId: number | null = null) => {
    const r = { id: reuniones.length + 1, asunto, dia: habil(dia), hora, area, proyectoId, organizadorId, invitados, nota, estado: habil(dia) < hoy ? 'realizada' as const : 'programada' as const, version: 1 }; reuniones.push(r); return r;
  };
  const TEXTOS: [string, Persona][] = [['Confirmar las prioridades del mes', 'Henry'], ['Publicar el calendario de contenidos', 'Jeferson'], ['Enviar los avances a los clientes', 'Teddy'], ['Ordenar los expedientes abiertos', 'Johann'],
    ['Cobrar las cuotas pendientes', 'Henry'], ['Responder las consultas nuevas', 'Jeferson'], ['Contactar a dos universidades', 'Teddy'], ['Revisar los contratos por vencer', 'Johann'], ['Preparar la propuesta del curso', 'Henry'], ['Medir el resultado de la campaña', 'Jeferson'], ['Corregir los informes observados', 'Teddy'], ['Actualizar los indicadores', 'Johann']];
  const planeamiento: { r: Estado['reuniones'][number]; mensual: boolean }[] = [];
  meses.concat(addMonths(ini, MESES_MARCHA).slice(0, 7)).forEach((mes, m) => {
    planeamiento.push({ mensual: true, r: reunion('Reunión mensual de resultados', `${mes}-02`, '09:00', 'DIR', ID.henry, todos, 'Resultados del mes anterior y metas del nuevo mes.') });
    for (const [dia, n] of [['11', 1], ['23', 2]] as const) planeamiento.push({ mensual: false, r: reunion('Seguimiento de acuerdos', `${mes}-${dia}`, '09:00', 'DIR', n === 1 ? ID.henry : ID.johann, todos, 'Avances, pendientes y compromisos.') });
    if (m === MESES_MARCHA) return;
    for (const dia of ['05', '12', '19', '26']) reunion('Avance de proyectos', `${mes}-${dia}`, '15:00', AREA_INVESTIGACION, ID.teddy, [ID.teddy, ID.henry, ID.johann], 'Entregas de la semana y observaciones.');
    for (const dia of ['08', '22']) reunion('Contenidos y campañas', `${mes}-${dia}`, '11:00', 'MKT', ID.jeferson, [ID.jeferson, ID.henry], 'Publicaciones, consultas y ventas.');
    reunion('Reunión con aliados', `${mes}-16`, '16:00', 'DIR', ID.teddy, [ID.teddy, ID.henry], 'Convenios en conversación.'); reunion('Revisión de calidad', `${mes}-28`, '10:00', 'CAL', ID.johann, [ID.johann, ID.teddy], 'Muestreo, reclamos y mejoras.');
  });
  planeamiento.filter((x) => x.r.estado === 'realizada').forEach(({ r }, k) => {
    for (let j = 0; j < 4; j += 1) {
      const [texto, quien] = TEXTOS[(k * 4 + j) % TEXTOS.length]; const limite = habil(addDays(r.dia, [5, 8, 12, 16][j])); const m = indice(limite);
      const dia = addDays(limite, toca(A_TIEMPO[m]) ? -1 : 3); const hecho = dia <= hoy ? dia : null;
      acuerdos.push({ id: acuerdos.length + 1, reunionId: r.id, texto, responsableId: CUENTA[quien], limite, cumplido: hecho });
    }
  });

  // ─── Contactos y contratos
  interface Caso { id: number; servicio: typeof CICLO[number]; precio: number; cliente: number; tema: string; contrato: string; canal: string; partes: { n: number; nombre: string; limite: string; enviada: string | null; observada: boolean; corregida: string | null; aceptada: string | null }[]; cierre: string | null }
  const contactos: Registro[] = []; const casos: Caso[] = []; const CANALES = ['facebook', 'whatsapp', 'referido', 'facebook', 'instagram', 'facebook', 'otro'];
  const CARRERAS = ['Ingeniería Industrial', 'Administración', 'Educación', 'Agronomía', 'Enfermería', 'Ingeniería Civil'];
  const contacto = (mes: number, dia: string, nombre: string, meet: string | null, resultado: string, servicio: string | null) => {
    const n = contactos.length; const hora = 14 + (n % 7); const min = 5 + ((n * 7) % 30);
    contactos.push({ id: n + 1, fecha_contacto: `${dia}T${hora}:${String(min).padStart(2, '0')}:00Z`, fecha_respuesta: `${dia}T${hora}:${String(min + Math.max(1, RESPUESTA[mes] + (n % 3) - 1)).padStart(2, '0')}:00Z`, canal: CANALES[n % CANALES.length], nombre,
      carrera: CARRERAS[n % CARRERAS.length], universidad: 'Universidad de ejemplo', nivel: n % 3 ? 'pregrado' : 'posgrado', meet_realizado: !!meet, fecha_meet: meet, viabilidad: meet ? 'viable' : null, servicio, resultado, motivo_no_cierre: resultado === 'no_cerrado' ? 'Fuera de su presupuesto' : null });
    return contactos[n];
  };
  let clientes = 0;
  meses.forEach((mes, m) => {
    for (let k = 0; k < VENTAS[m]; k += 1) {
      const contrato = habil(`${mes}-${String(3 + Math.floor((k * 24) / VENTAS[m])).padStart(2, '0')}`); if (contrato > hoy) continue;
      const i = casos.length; const servicio = CICLO[i % CICLO.length]; const def = SERVICIO[servicio];
      const cliente = i % 6 === 5 ? Math.max(1, clientes - 4) : (clientes += 1); const previo = addDays(contrato, -Math.max(1, ESPERA[m] - (k % 2)));
      const c = contacto(m, previo < ini ? ini : previo, `Cliente ${String(cliente).padStart(2, '0')}`, contrato, 'contratado', servicio);
      const caso: Caso = { id: i + 1, servicio, precio: def.precios[Math.floor(i / 2) % def.precios.length], cliente, tema: TEMAS[(i * 5) % TEMAS.length], contrato, canal: String(c.canal), partes: [], cierre: null };
      def.partes.forEach((nombre, p) => {
        const limite = habil(addDays(contrato, def.cada * (p + 1))); const mm = indice(limite > hoy ? hoy : limite);
        const envio = addDays(limite, toca(A_TIEMPO[mm]) ? 0 : 2); const enviada = envio <= hoy ? envio : null; const obs = toca(OBSERVADAS[mm]); const observada = !!enviada && obs;
        const correccion = observada ? habil(addDays(enviada!, 4)) : null; const corregida = correccion && correccion <= hoy ? correccion : null;
        const respuesta = observada ? corregida : enviada && addDays(enviada, 1) <= hoy ? enviada : null;
        caso.partes.push({ n: p + 1, nombre, limite, enviada, observada, corregida, aceptada: respuesta });
      });
      if (caso.partes.every((p) => p.aceptada)) { const f = addDays(caso.partes.map((p) => p.aceptada!).sort().at(-1)!, 1); caso.cierre = f <= hoy ? f : null; }
      casos.push(caso);
    }
    for (let k = 0; k < SIN_CONTRATO[m]; k += 1) {
      const dia = habil(`${mes}-${String(2 + Math.floor((k * 25) / SIN_CONTRATO[m])).padStart(2, '0')}`); if (dia > hoy) continue;
      const conMeet = k % 2 === 0 && k / 2 < MEETS_PERDIDOS[m]; contacto(m, dia, `Interesado ${contactos.length + 1}`, conMeet ? dia : null, conMeet ? 'no_cerrado' : 'en_seguimiento', null);
    }
  });
  const codigoCaso = (c: Caso) => `INV-${c.contrato.slice(0, 4)}-${String(casos.filter((x) => x.contrato.slice(0, 4) === c.contrato.slice(0, 4) && x.id <= c.id).length).padStart(3, '0')}`;
  const nombreCliente = (n: number) => `Cliente ${String(n).padStart(2, '0')}`; const deTeddy = (c: Caso) => c.id % 3 !== 0;

  // ─── Formatos de Procesos y calidad
  const partes: Registro[] = []; const entregas: Registro[] = []; const encuestas: Registro[] = [];
  for (const c of casos) for (const p of c.partes) {
    partes.push({ id: partes.length + 1, caso_id: c.id, numero: p.n, nombre: p.nombre, fecha_comprometida: p.limite });
    if (!p.enviada) continue; const m = indice(p.enviada); const base = { caso_id: c.id, parte_numero: p.n, fecha_comprometida: p.limite, revision_tecnica: true };
    entregas.push({ ...base, id: entregas.length + 1, ronda: 1, fecha_envio: p.enviada, sim_pct: 6 + ((c.id + p.n) % 9), ia_pct: 3 + (c.id % 5), reportes_archivados: m > 1 || toca(0.7 + m * 0.15), resultado: p.observada ? 'con_observaciones' : p.aceptada ? 'aceptada' : 'pendiente', observaciones: p.observada ? 'Ajustar citas y formato.' : null });
    if (p.corregida) entregas.push({ ...base, id: entregas.length + 1, ronda: 2, fecha_envio: p.corregida, sim_pct: 5, ia_pct: 2, reportes_archivados: true, resultado: 'aceptada' });
    if (p.aceptada) { const r = addDays(p.aceptada, 1); const contesta = toca(RESPONDEN[m]) && r <= hoy; encuestas.push({ id: encuestas.length + 1, caso_id: c.id, tipo: p.n === c.partes.length ? 'final' : 'intermedia', fecha_envio: p.aceptada, fecha_respuesta: contesta ? r : null, puntaje: contesta ? (toca(0.35 + m * 0.14) ? 5 : m ? 4 : 3) : null }); }
  }
  const muestreos: Registro[] = []; const no_conformidades: Registro[] = []; const reclamos: Registro[] = []; const lecciones: Registro[] = [];
  const FALLAS = [['Reporte sin archivar', 'Faltaba una carpeta fija', 'Usar la misma carpeta en todos los casos'], ['Entrega sin segunda revisión', 'No había turno de revisión', 'Definir quién revisa cada entrega'], ['Citas incompletas', 'No se usó la lista de control', 'Revisar con la lista antes de enviar'], ['Respuesta tardía al cliente', 'Mensajes en varios canales', 'Un solo canal por cliente']];
  meses.forEach((mes, m) => {
    for (let k = 0; k < 4 + m; k += 1) { const fecha = habil(`${mes}-${String(4 + k * 2).padStart(2, '0')}`); const caso = casos.filter((c) => c.contrato <= fecha).at(-1 - (k % 3)); if (fecha <= hoy && caso) { const conforme = k >= [2, 1, 1, 0, 0][m]; muestreos.push({ id: muestreos.length + 1, fecha, caso_id: caso.id, conforme, hallazgos: conforme ? 'Sin hallazgos' : FALLAS[k % 4][0] }); } }
    for (let k = 0; k < 5; k += 1) { const fecha = `${mes}-${String(2 + k * 4).padStart(2, '0')}`; if (fecha > hoy) continue; const [descripcion, causa, accion] = FALLAS[(k + m) % 4]; const limite = addDays(fecha, 7); const cierre = addDays(limite, k < [2, 1, 0, 0, 0][m] ? 4 : -1);
      no_conformidades.push({ id: no_conformidades.length + 1, fecha, proceso: ['M.02', 'E.02', 'M.01', 'S.03'][k % 4], origen: k % 2 ? 'indicador' : 'muestreo', descripcion, causa, accion, responsable: ['Teddy', 'Johann', 'Jeferson', 'Johann'][k % 4], fecha_limite: limite, fecha_cierre: cierre <= hoy ? cierre : null, eficaz: cierre <= hoy ? true : null }); }
    for (let k = 0; k < [3, 2, 2, 1, 1][m]; k += 1) { const fecha = `${mes}-${String(6 + k * 7).padStart(2, '0')}`; if (fecha > hoy) continue; const r = addDays(fecha, k < [2, 1, 0, 0, 0][m] ? 5 : 1);
      reclamos.push({ id: reclamos.length + 1, fecha, caso_id: casos.find((c) => c.contrato <= fecha)?.id ?? 1, descripcion: 'Pidió conocer antes el estado de su avance', responsable: 'Johann', plazo_dias: 3, fecha_respuesta: r <= hoy ? r : null, respuesta: r <= hoy ? 'Se envió el estado y la nueva fecha' : null }); }
  });
  casos.filter((c) => c.cierre).forEach((c, i) => { if (i % 4 === 0) lecciones.push({ id: lecciones.length + 1, fecha: c.cierre, caso_id: c.id, proceso: 'M.02', leccion: ['Pedir la guía de la universidad antes de empezar.', 'Acordar las rondas de corrección en el contrato.', 'Enviar un resumen junto con cada avance.'][(i / 4) % 3] }); });

  // ─── Finanzas: cada ingreso tiene su cobro y cada gasto su pago
  const movements: DbMovement[] = [];
  const mover = (fecha: string, tipo: RecordType, monto: number, detalle: string, area: number, categoria: number, unidad: number, clase: ExpenseClass, tercero: string, x: Partial<DbMovement> = {}) => {
    const n = movements.length + 1; const fila: DbMovement = { id: 9000 + n, movement_code: `DEMO-${String(n).padStart(4, '0')}`, movement_date: fecha, record_type: tipo, amount: centimos(monto), business_unit_id: unidad, area_id: area, responsible: 'EQUIPO', cost_category_id: categoria, expense_class: clase, project_id: null,
      counterparty: tercero, detail: detalle, payment_method: 'BBVA', voucher_number: null, status: 'VALIDADO', notes: null, ...x }; movements.push(fila); return fila;
  };
  const ingreso = (fecha: string, monto: number, detalle: string, area: number, unidad: number, cliente: string, proyecto: number | null, cobro: string | null) => {
    const f = mover(fecha, 'INGRESO_RECONOCIDO', monto, detalle, area, 17, unidad, 'NO_APLICA', cliente, { project_id: proyecto });
    if (cobro) mover(cobro, 'COBRO', monto, detalle, 4, 14, unidad, 'NO_APLICA', cliente, { project_id: proyecto, notes: pairNote(f.movement_code) });
  };
  const gasto = (fecha: string, monto: number, detalle: string, area: number, categoria: number, unidad: number, tercero: string, proyecto: number | null = null, contrato: string | null = null) => {
    if (fecha > hoy) return; const clase: ExpenseClass = unidad === 6 ? 'COMPARTIDO' : proyecto ? 'DIRECTO' : 'ATRIBUIBLE';
    const f = mover(fecha, 'COSTO_RECONOCIDO', monto, detalle, area, categoria, unidad, clase, tercero, { project_id: proyecto, notes: withLaborTag(null, contrato) });
    mover(fecha, 'PAGO', monto, detalle, 4, 15, unidad, 'NO_APLICA', tercero, { project_id: proyecto, notes: pairNote(f.movement_code) });
  };
  const anio = hoy.slice(0, 4); const aporte = `INV-${ini.slice(0, 4)}-001`;
  mover(`${meses[0]}-01`, 'APORTE_SOCIO', 5000, 'Aporte inicial', 4, 16, 6, 'NO_APLICA', 'Socio fundador', { notes: investmentNote(aporte) });
  const payments: DemoDataset['payments'] = []; const pagar = (c: Caso, monto: number, fecha: string) => payments.push({ id: 9001 + payments.length, project_id: 9000 + c.id, amount: monto, payment_date: fecha, payment_method: 'BBVA' });
  for (const c of casos) {
    const nombre = `${SERVICIO[c.servicio].nombre}: ${c.tema}`; const quien = nombreCliente(c.cliente); const unico = c.servicio === 'SV-05';
    ingreso(c.contrato, unico ? c.precio : c.precio / 2, nombre, 13, 3, quien, 9000 + c.id, c.contrato); pagar(c, unico ? c.precio : c.precio / 2, c.contrato);
    if (!unico && c.cierre) { const f = addDays(c.cierre, c.id % 4 === 0 ? 9 : 1); const cobro = f <= hoy ? f : null; ingreso(c.cierre, c.precio / 2, nombre, 13, 3, quien, 9000 + c.id, cobro); if (cobro) pagar(c, c.precio / 2, cobro); }
    if (c.precio >= 700) gasto(habil(addDays(c.contrato, 6)), c.precio * 0.14, 'Asesoría de investigación', 13, 1, 3, COMPLETO.Teddy, 9000 + c.id, `CMO-${anio}-002`);
    if (c.servicio === 'SV-01') gasto(habil(addDays(c.contrato, 20)), c.precio * 0.16, 'Especialista externo', 13, 8, 3, 'Especialista externo', 9000 + c.id);
  }
  const inscritos = meses.map((_, m) => Math.round(40 * LOGRO['M.08'][m])); const publicidad = RITMO.map((r) => centimos(360 * r));
  meses.forEach((mes, m) => {
    const d = (n: number) => `${mes}-${String(n).padStart(2, '0')}`; const r = RITMO[m];
    [6, 13, 20, 27].forEach((dia, k) => { const n = Math.floor((inscritos[m] * (k + 1)) / 4) - Math.floor((inscritos[m] * k) / 4); if (d(dia) <= hoy) ingreso(d(dia), n * 45, `Inscripciones al aula virtual (${n})`, 20, 5, 'Participantes', null, d(dia)); });
    if (m > 0 && d(14) <= hoy) ingreso(d(14), 900, 'Página web para negocio', 10, 2, `Negocio ${String(m).padStart(2, '0')}`, null, d(14));
    if (m > 0) gasto(d(17), 280, 'Dominio y alojamiento del cliente', 10, 3, 2, 'Proveedor web');
    gasto(d(8), 45 * r, 'Movilidad a reuniones con aliados', 1, 7, 6, 'Transporte'); gasto(d(16), 90 * r, 'Reunión con aliados', 1, 17, 6, 'Restaurante'); gasto(d(18), m % 2 ? 320 : 140, m % 2 ? 'Presentación en universidad' : 'Trámites de convenio', 1, 9, 6, 'Varios');
    gasto(d(4), publicidad[m] / 2, 'Publicidad en Facebook', 2, 2, 6, 'Facebook'); gasto(d(15), publicidad[m] / 2, 'Publicidad en Facebook', 2, 2, 6, 'Facebook'); gasto(d(10), 70 * r, 'Publicidad en TikTok', 2, 2, 6, 'TikTok');
    gasto(d(3), 45, 'Canva', 2, 3, 6, 'Canva'); gasto(d(9), 55, 'IA para videos', 2, 3, 6, 'Video IA'); gasto(d(19), 620 * r, 'Marca y contenidos', 2, 1, 6, COMPLETO.Jeferson, null, `CMO-${anio}-003`);
    gasto(d(5), 40, 'Telefonía e internet', 3, 4, 6, 'Bitel'); gasto(d(12), 430, 'Servicio de contabilidad', 3, 8, 6, 'Estudio contable'); gasto(d(11), 60 * r, 'Útiles de oficina', 3, 5, 6, 'Librería'); gasto(d(20), 26, 'Comisiones del banco', 4, 11, 6, 'BBVA');
    gasto(d(19), 650 * r, 'Administración y calidad', 5, 1, 6, COMPLETO.Johann, null, `CMO-${anio}-001`);
    ([['Claude', 80, 2], ['ChatGPT', 80, 3], ['Google One y Meet', 45, 5], ['Turnitin', 90, 6], ['JustDone', 105, 9], ['Quillbot', 70, 12]] as [string, number, number][]).forEach(([x, monto, dia]) => gasto(d(dia), monto, x, 13, 3, 3, x));
    gasto(d(7), 40, 'Plataforma del aula virtual', 20, 3, 5, 'Bunny'); gasto(d(13), 160 * r, 'Material de los cursos', 20, 10, 5, 'Varios');
  });
  movements.sort((a, b) => a.movement_date.localeCompare(b.movement_date) || a.id - b.id);

  const grupos = new Map<string, DbBudget>();
  for (const x of movements) {
    const costo = x.record_type === 'COSTO_RECONOCIDO'; if (!costo && x.record_type !== 'INGRESO_RECONOCIDO') continue;
    const month = x.movement_date.slice(0, 7); const k = [month, x.business_unit_id, x.area_id, x.cost_category_id].join('|');
    const g = grupos.get(k) ?? { id: 9001 + grupos.size, month, business_unit_id: x.business_unit_id, area_id: x.area_id, cost_category_id: x.cost_category_id, income_target: 0, cost_target: 0, comment: null };
    if (costo) g.cost_target += x.amount; else g.income_target += x.amount; grupos.set(k, g);
  }
  const holgura = (g: DbBudget) => (g.month === hoy.slice(0, 7) ? 1.22 : [0.88, 0.96, 1.04, 1.08, 1.1][indice(g.month)]);
  const budgets = [...grupos.values()].map((g) => ({ ...g, cost_target: Math.round((g.cost_target * holgura(g)) / 10) * 10, income_target: Math.round(g.income_target / 10) * 10 }));
  const allocation = meses.flatMap((month) => ([[2, 10], [3, 70], [5, 20], [1, 0], [4, 0]]).map(([business_unit_id, pct]) => ({ month, business_unit_id, pct }))).map((x, i) => ({ ...x, id: 9001 + i, note: null }));

  // ─── Proyectos de investigación: dos actividades por cada parte del contrato
  const e: Omit<Estado, 'personas'> = { costos: (Object.keys(tarifas) as Persona[]).map((p) => ({ personaId: CUENTA[p], valor: tarifas[p], desde: addDays(ini, -400) })), metas: [], proyectos: [], actividades: [], registros: [], entregas: [], reuniones, acuerdos, bitacora: [], envios: [], aplicadas: [] };
  e.metas.push({ id: 1, personaId: ID.teddy, indicador: 'entregables', periodo: 'mes', valor: 8, desde: ini }, { id: 2, personaId: ID.teddy, indicador: 'plazo', periodo: 'mes', valor: 85, desde: ini });
  const evento = (fecha: string, actorId: number, accion: string, entidad: Estado['bitacora'][number]['entidad'], entidadId: number, detalle = '') => e.bitacora.push({ id: 0, fecha: `${fecha}T10:00:00`, actorId, accion, entidad, entidadId, detalle });
  const usado = new Map<string, number>(); const projects: DemoDataset['projects'] = [];
  const trabajar = (a: Actividad, horas: number, desde: string, hasta: string) => {
    let faltan = horas;
    for (let dia = desde; faltan > 0 && dia <= hasta; dia = addDays(dia, 1)) {
      const k = a.asignadoId + dia; const h = Math.min(faltan, 3, 6 - (usado.get(k) ?? 0)); if (new Date(dia).getUTCDay() % 6 === 0 || h < 1) continue;
      usado.set(k, (usado.get(k) ?? 0) + h); faltan -= h; e.registros.push({ id: e.registros.length + 1, actividadId: a.id, personaId: a.asignadoId, fecha: dia, horas: h, nota: '', dificultad: '', version: 1 });
    }
  };
  const TIPO: Record<string, [string, string]> = { 'Planteamiento y objetivos': ['Búsqueda bibliográfica', 'Redacción de documentos'], 'Marco teórico': ['Revisión de artículos científicos', 'Elaboración de antecedentes'], Resultados: ['Procesamiento de datos', 'Análisis estadístico'], 'Informe final': ['Tablas y gráficos', 'Preparación de entregables'], 'Plan completo': ['Elaboración de matrices', 'Redacción de documentos'], 'Estructura y fuentes': ['Búsqueda bibliográfica', 'Organización de información'], 'Artículo final': ['Revisión de formato', 'Preparación de entregables'] };
  const APOYO = [ID.johann, ID.teddy, ID.jeferson, ID.henry]; const AUTOR = [ID.teddy, ID.teddy, ID.johann, ID.teddy, ID.henry];
  for (const c of casos) {
    const fin = c.partes.at(-1)!.limite; const servicio = SERVICIO[c.servicio];
    projects.push({ id: 9000 + c.id, code: codigoCaso(c).replace('INV', 'PRY'), client_id: 9000 + c.cliente, business_unit_id: 3, area_id: 13, name: `${servicio.nombre}: ${c.tema}`, service: servicio.nombre.toUpperCase(), manager: COMPLETO[deTeddy(c) ? 'Teddy' : 'Henry'].toUpperCase(), start_date: c.contrato, end_date: fin, contracted_amount: c.precio, status: c.cierre ? 'finalizado' : 'activo', notes: null });
    if (!['SV-01', 'SV-02', 'SV-03'].includes(c.servicio)) continue;
    const id = e.proyectos.length + 1; const miembros = new Set<number>([ID.teddy]);
    c.partes.forEach((p, j) => {
      const previa = j ? c.partes[j - 1].limite : c.contrato; const [apoyo, principal] = TIPO[p.nombre]; const [quienApoya, autor] = [APOYO[(id + j) % 4], AUTOR[(id * 2 + j) % 5]]; miembros.add(quienApoya).add(autor);
      const medio = habil(addDays(previa, Math.round(servicio.cada / 2))); const vence = p.limite; const revisor = autor === ID.teddy ? ID.henry : ID.teddy;
      const crear = (tipo: string, titulo: string, asignadoId: number, entrega: string, horasEstimadas: number, entregable: boolean): Actividad => { const a: Actividad = { id: e.actividades.length + 1, proyectoId: id, tipo, titulo, asignadoId, entrega, horasEstimadas, estado: 'pendiente', entregable, version: 1 }; e.actividades.push(a); return a; };
      const uno = crear(apoyo, `Preparar: ${p.nombre.toLowerCase()}`, quienApoya, medio, 5, false); const dos = crear(principal, p.nombre, autor, vence, 9, true);
      if (previa > hoy) return;
      const entregar = (ronda: number, fecha: string, estado: 'por_revisar' | 'observada' | 'aprobada', revisada: string | null) => { e.entregas.push({ id: e.entregas.length + 1, actividadId: dos.id, ronda, autorId: autor, fecha, enlace: `https://example.com/entregas/${id}-${p.n}-v${ronda}`, archivo: '', nota: '', estado, revisorId: revisada ? revisor : null, revisada, observacion: estado === 'observada' ? 'Complete las citas y el formato.' : '' });
        evento(fecha, autor, ronda > 1 ? 'Envió la corrección' : 'Envió a revisión', 'entrega', e.entregas.length, `${p.nombre}, ronda ${ronda}`); if (revisada) evento(revisada, revisor, estado === 'aprobada' ? 'Aprobó la entrega' : 'Observó la entrega', 'entrega', e.entregas.length); };
      trabajar(uno, 5, previa, medio < hoy ? medio : hoy);
      if (medio <= hoy) e.entregas.push({ id: e.entregas.length + 1, actividadId: uno.id, ronda: 1, autorId: quienApoya, fecha: medio, enlace: `https://example.com/entregas/${id}-${p.n}-apoyo`, archivo: '', nota: '', estado: 'aprobada', revisorId: quienApoya === ID.teddy ? ID.henry : ID.teddy, revisada: medio, observacion: '' });
      if (p.enviada) {
        uno.estado = 'aprobado'; dos.estado = 'aprobado'; trabajar(dos, 9 + (id + j) % 3 - 1, addDays(previa, 2), p.enviada);
        if (p.observada) { entregar(1, addDays(p.enviada, -3), 'observada', addDays(p.enviada, -2)); entregar(2, addDays(p.enviada, -1), 'aprobada', p.enviada); } else entregar(1, addDays(p.enviada, -1), 'aprobada', p.enviada);
      } else {
        uno.estado = medio <= hoy ? 'aprobado' : 'en_proceso'; const dias = Math.round((Date.parse(vence) - Date.parse(hoy)) / 86_400_000);
        if (medio <= hoy || dias < 6) { trabajar(dos, dias < 8 ? 9 : 4, addDays(previa, 2), addDays(hoy, -1)); dos.estado = 'en_proceso';
          if (dias < 8 && id % 3 !== 0) { entregar(1, addDays(hoy, -1), 'por_revisar', null); dos.estado = 'en_revision'; } else if (dias < 12 && id % 3 === 0) { entregar(1, addDays(hoy, -2), 'observada', addDays(hoy, -1)); dos.estado = 'observado'; } }
      }
    });
    e.proyectos.push({ id, codigo: codigoCaso(c), nombre: c.tema, area: AREA_INVESTIGACION, proceso: 'M.02', cliente: nombreCliente(c.cliente), responsableId: ID.teddy, miembros: [...miembros], inicio: c.contrato, entrega: fin, prioridad: (['media', 'alta', 'baja'] as const)[id % 3], estado: c.partes.every((p) => p.enviada) ? 'terminado' : 'activo', ingreso: c.precio, version: 1 });
    evento(c.contrato, ID.teddy, 'Creó el proyecto', 'proyecto', id, c.tema);
  }
  e.bitacora.sort((a, b) => a.fecha.localeCompare(b.fecha)).forEach((b, i) => { b.id = i + 1; });
  const conEquipo = { ...e, personas: [] } as Estado;

  // ─── Semana de cada proceso: lo que tiene formato se cuenta desde sus registros
  const contar = (fechas: (string | null | undefined | unknown)[]) => (s: string) => fechas.filter((f) => typeof f === 'string' && f >= s && f <= addDays(s, 6)).length;
  const cuenta: Record<string, (s: string) => number> = {
    'M.01': contar(casos.map((c) => c.contrato)), 'S.04': contar(casos.map((c) => c.contrato)), 'M.03': contar(casos.map((c) => c.cierre)), 'M.07': contar(encuestas.map((x) => x.fecha_respuesta)), 'E.01': contar(acuerdos.map((a) => a.cumplido)),
    'S.01': contar(movements.filter((x) => x.record_type === 'COBRO').map((x) => x.movement_date)), 'E.02': contar([...entregas.filter((x) => x.ronda === 2).map((x) => x.fecha_envio), ...no_conformidades.map((x) => x.fecha_cierre)]),
    'M.02': (s) => entregablesAprobados(conEquipo, { inicio: s, fin: addDays(s, 6) }).length,
  };
  const porMes: Record<string, Semana[]> = {}; const objetivos: Objetivo[] = [];
  meses.forEach((mes, m) => {
    const todas = semanas(mes); const lista = todas.filter((s) => s <= hoy); porMes[mes] = [];
    for (const t of procesosUnicos) {
      const total = Math.round(t.meta * (LOGRO[t.codigo]?.[m] ?? 0)); const modelo = { proceso: t.codigo, responsable: CUENTA[t.persona], indicador: t.resultado, unidad: t.resultado.split(' ')[0].toLowerCase(), nombre: OBJETIVO[t.codigo], menor: false };
      objetivos.push({ ...modelo, ...periodo(`${mes}-01`, 'Mes'), id: objetivos.length + 1, frecuencia: 'Mes', meta: t.meta, avances: [] });
      lista.forEach((s, k) => {
        const cantidad = cuenta[t.codigo]?.(s) ?? Math.floor((total * (k + 1)) / todas.length) - Math.floor((total * k) / todas.length); const fin = addDays(s, 6); const fecha = fin < hoy ? fin : hoy;
        objetivos.push({ ...modelo, ...periodo(s, 'Semana'), id: objetivos.length + 1, frecuencia: 'Semana', meta: Math.max(1, Math.ceil(t.meta / todas.length)), avances: [{ valor: cantidad, fecha, autor: t.persona, nota: 'Registrado en Mi semana.' }] });
        if (t.codigo === 'M.02') return;
        const parcial = s === lunes(hoy) ? Math.min(1, (new Date(hoy).getUTCDay() || 5) / 5) : 1; const hechas = t.actividades.filter((_, a) => (a + k + m) % 3 !== 2);
        porMes[mes].push({ id: t.id, semana: s, fecha, horas: Math.max(1, Math.round(HORAS[t.codigo] * parcial * (0.85 + rng() * 0.3))), cantidad, gasto: 0, actividades: hechas.length ? hechas : t.actividades.slice(0, 1), nota: `${t.resultado}: ${cantidad}` });
      });
    }
  });

  // ─── Indicadores que se registran a mano: se calculan cuando la demo tiene el dato
  const medir = (cod: string, valores: (number | null)[], comentario: string | null = null) => meses.flatMap((mes, m) => (valores[m] === null ? [] : [{ indicador: cod, periodo: mes, valor: valores[m], comentario }]));
  const casosDe = (mes: string) => casos.filter((c) => c.contrato.startsWith(mes)); const parte = (n: number, d: number) => (d ? Math.round((1000 * n) / d) / 10 : null);
  const suma = (mes: string, tipo: RecordType) => movements.filter((x) => x.movement_date.startsWith(mes) && x.record_type === tipo && x.business_unit_id === 3).reduce((s, x) => s + x.amount, 0);
  const mediciones: Registro[] = [
    ...medir('E.01.I03', [67, 100, 100, 100, 100]), ...medir('E.02.I01', [31, 50, 69, 81, 94]), ...medir('E.02.I02', [58, 76, 90, 96, 97]), ...medir('E.04.I01', [70, 82, 90, 94, 96]),
    ...medir('E.03.I02', meses.map((mes, m) => { const n = casosDe(mes).filter((c) => c.canal === 'facebook').length; return n ? centimos(publicidad[m] / n) : null; })), ...medir('M.01.I04', meses.map((mes) => { const l = casosDe(mes); return l.length ? Math.round(l.reduce((s, c) => s + c.precio, 0) / l.length) : null; })),
    ...medir('M.02.I04', [78, 88, 95, 100, 100]), ...medir('M.02.I06', meses.map((mes) => parte(casosDe(mes).filter((c) => c.servicio === 'SV-01').length, casosDe(mes).length)), 'Parte de las ventas que son tesis.'),
    ...medir('M.03.I01', [70, 80, 91, 95, 96]), ...medir('M.05.I01', [1, 2, 3, 4, 4]), ...medir('M.06.I01', [68, 78, 90, 93, 95]), ...medir('M.08.I01', inscritos.map((n, m) => Math.floor((n * [6, 13, 20, 27].filter((d) => `${meses[m]}-${String(d).padStart(2, '0')}` <= hoy).length) / 4)), 'Satisfacción de 4,6 sobre 5.'),
    ...medir('S.01.I01', meses.map((mes) => { const i = suma(mes, 'INGRESO_RECONOCIDO'); return i ? parte(i - suma(mes, 'COSTO_RECONOCIDO'), i) : null; })), ...medir('S.01.I02', [64, 76, 88, 93, 95]), ...medir('S.02.I01', [60, 80, 92, 100, 100]), ...medir('S.03.I01', [52, 68, 84, 92, 95]), ...medir('S.05.I01', [4, 3, 1, 0, 0]),
  ].map((x, i) => ({ ...x, id: i + 1 }));
  const planeadas = planeamiento.filter((x) => x.r.estado === 'realizada');
  const seguimiento: Registro[] = ([['Preparar el informe del mes', 'E.01.I01', 'Henry', -8, 6, 70], ['Completar los expedientes del mes', 'S.03.I01', 'Johann', -10, 4, 85], ['Archivar los reportes de cada entrega', 'M.02.I05', 'Teddy', -6, 5, 60], ['Comparar la publicidad con las ventas', 'E.03.I02', 'Jeferson', -7, 3, 75], ['Actualizar las fichas de procesos', 'E.02.I01', 'Johann', -40, -12, 100], ['Definir el revisor de cada entrega', 'M.02.I04', 'Teddy', -60, -35, 100]] as [string, string, Persona, number, number, number][])
    .map(([titulo, indicador, responsable, desde, hasta, avance_pct], i) => ({ id: i + 1, tipo: 'actividad', titulo, indicador, responsable, responsable_id: CUENTA[responsable], inicio: addDays(hoy, desde), fecha_limite: addDays(hoy, hasta), avance_pct }));
  const formatos: Marcha['formatos'] = {
    contactos, partes, entregas, encuestas, muestreos, no_conformidades, reclamos, lecciones, mediciones, seguimiento,
    casos: casos.map((c) => ({ id: c.id, codigo: codigoCaso(c), contacto_id: contactos.find((x) => x.nombre === nombreCliente(c.cliente) && x.fecha_meet === c.contrato)?.id, cliente: nombreCliente(c.cliente), servicio: c.servicio, responsable: deTeddy(c) ? 'Teddy' : 'Henry', responsable_id: deTeddy(c) ? ID.teddy : ID.henry, requiere_especialista: c.servicio === 'SV-01', fecha_contrato: c.contrato, fecha_inicio: indice(c.contrato) === 0 && c.id % 4 === 0 ? addDays(c.contrato, -1) : c.contrato,
      contrato_cotizacion_cronograma: true, anexo_rondas_cambios: c.id % 10 >= [4, 2, 1, 0, 0][indice(c.contrato)], rondas_acordadas: 2, estado: c.cierre ? 'cerrado' : 'activo', fecha_cierre: c.cierre, conformidad_registrada: !!c.cierre && (indice(c.cierre) > 1 || c.id % 3 !== 0) })),
    reuniones: planeadas.map(({ r, mensual }) => ({ id: r.id, fecha: r.dia, tipo: mensual ? 'mensual' : 'quincenal', asistentes: 'Henry, Johann, Teddy, Jeferson', notas: r.nota })),
    acuerdos: acuerdos.map((a) => ({ id: a.id, reunion_id: a.reunionId, descripcion: a.texto, responsable: NOMBRE[a.responsableId], responsable_id: a.responsableId, fecha_limite: a.limite, fecha_cumplido: a.cumplido })),
  };

  // ─── Clientes, tablero de tareas y horas: salen de los mismos contratos
  const clients = Array.from({ length: clientes }, (_, i) => ({ id: 9001 + i, name: nombreCliente(i + 1), client_type: 'Persona', doc_number: null, phone: null, email: `cliente${i + 1}@example.com`, location: ['Huánuco', 'Lima', 'Tingo María', 'Cerro de Pasco'][i % 4], notes: null, created_at: `${casos.find((c) => c.cliente === i + 1)?.contrato ?? ini}T00:00:00Z` }));
  const abiertos = casos.filter((c) => !c.cierre); const sprints: DemoDataset['sprints'] = abiertos.map((c, i) => ({ id: 9001 + i, project_id: 9000 + c.id, name: 'Entregas en curso', goal: null, start_date: c.contrato, end_date: c.partes.at(-1)!.limite, status: 'activo' }));
  const tasks: DbTask[] = abiertos.flatMap((c, i) => { const sigue = c.partes.findIndex((p) => !p.enviada); return c.partes.map((p, j) => {
    const status: TaskStatus = p.aceptada ? 'hecho' : p.enviada ? 'en_revision' : j === sigue ? 'en_curso' : j === sigue + 1 ? 'por_hacer' : 'backlog';
    return { id: 0, project_id: 9000 + c.id, sprint_id: status === 'backlog' ? null : 9001 + i, title: p.nombre, description: null, status, assignee_id: todos[(c.id + j) % 4], due_date: p.limite };
  }); }).map((t, i) => ({ ...t, id: 9001 + i }));
  const proyectoDe = new Map(e.actividades.map((a) => [a.id, projects.find((p) => p.code === e.proyectos[a.proyectoId - 1].codigo.replace('INV', 'PRY'))!.id]));
  const workHours = e.registros.map((r) => ({ id: 9000 + r.id, specialist_id: r.personaId, project_id: proyectoDe.get(r.actividadId)!, task_id: null, work_date: r.fecha, hours: r.horas, description: e.actividades[r.actividadId - 1].titulo }));
  const specialists = (Object.keys(CUENTA) as Persona[]).map((p) => ({ id: CUENTA[p], full_name: COMPLETO[p], email: `${p.toLowerCase()}@demo.blackbelt.local`, specialty: { Henry: 'Gerencia general', Johann: 'Administración y calidad', Teddy: 'Alianzas e investigación', Jeferson: 'Marca y marketing' }[p], active: true }));
  const pagado = (codigo: string) => movements.filter((x) => x.record_type === 'COSTO_RECONOCIDO' && x.notes?.includes(codigo)).reduce((s, x) => s + x.amount, 0);
  const contratos = (['Johann', 'Teddy', 'Jeferson'] as const).map((p, i): DbLaborContract => { const code = `CMO-${anio}-00${i + 1}`; return { id: i + 1, code, specialist_id: CUENTA[p], worker_name: COMPLETO[p].toUpperCase(), worker_doc: null, business_unit_id: p === 'Teddy' ? 3 : 6, area_id: { Johann: 5, Teddy: 13, Jeferson: 2 }[p], project_id: null, client_label: null,
    service: { Johann: 'Administración y calidad', Teddy: 'Asesoría de investigación', Jeferson: 'Marca y contenidos' }[p], description: null, contract_type: 'MENSUAL', start_date: ini, end_date: addDays(hoy, 40 + i * 12), agreed_amount: Math.ceil((pagado(code) * 1.15) / 50) * 50, active: true, notes: null }; });
  return {
    dataset: { clients, projects, payments, specialists, sprints, tasks, workHours, movements, budgets, allocation }, equipo: e, formatos, semanas: porMes, objetivos,
    capital: { contratos, inversiones: [{ id: 1, code: aporte, kind: 'patrimonio', investor_name: 'Socio fundador', investor_doc: null, amount: 5000, investment_date: `${meses[0]}-01`, payment_method: 'BBVA', description: null, interest_rate: 0, term_months: null }] },
  };
}
