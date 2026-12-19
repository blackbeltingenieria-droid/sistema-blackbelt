import { todayIso } from '../../../lib/autofill';
import { demoUsers } from '../../demo/demo-data';
import { NOMBRES } from '../domain/mapa';
import { estado, periodo, type Objetivo, type Proceso } from '../domain/objetivos';

export const personas = (demoUsers ?? []).filter(u => /^(henry|johann|teddy|jeferson)@/.test(u.email))
  .map(u => ({ id: u.id, nombre: u.email[0].toUpperCase() + u.email.split('@')[0].slice(1) }));
export const nombre = (id: number) => personas.find(p => p.id === id)?.nombre ?? 'Sin asignar';
const cuenta = (n: string) => personas.find(p => p.nombre === n)?.id ?? 0;
const encargados: Record<string,string> = { 'E.01':'Henry','E.02':'Johann','E.03':'Jeferson','E.04':'Teddy','M.02':'Teddy' };
export const procesos: Proceso[] = Object.entries(NOMBRES).map(([codigo,nombre]) => ({
  codigo, nombre, responsable: cuenta(encargados[codigo]), descripcion: '', archivado: false,
}));
export const objetivos: Objetivo[] = [];
type Medicion = [meta: number, avance: number | null];
type Ejemplo = [proceso: string, objetivo: string, indicador: string, unidad: string, semana: Medicion, mes: Medicion];
const ejemplos: Record<string, Ejemplo[]> = {
  Henry: [
    ['E.01','Alinear al equipo','Acuerdos revisados','acuerdos',[5,4],[20,15]],
    ['M.01','Revisar oportunidades comerciales','Propuestas evaluadas','propuestas',[4,4],[12,12]],
    ['S.01','Supervisar la cobranza','Cuentas revisadas','cuentas',[6,6],[18,18]],
    ['M.05','Coordinar el apoyo a aliados','Proyectos con apoyo confirmado','proyectos',[5,3],[10,10]],
  ],
  Johann: [
    ['E.02','Cerrar observaciones','Acciones verificadas','acciones',[3,3],[12,12]],
    ['E.01','Preparar las fichas del plan semanal','Fichas de planificación completadas','fichas',[5,3],[20,15]],
    ['S.03','Ordenar expedientes','Expedientes completos','expedientes',[8,8],[32,16]],
    ['S.05','Revisar herramientas internas','Herramientas verificadas','herramientas',[2,0],[8,6]],
  ],
  Teddy: [
    ['E.04','Ampliar la red','Contactos con aliados','contactos',[4,null],[15,12]],
    ['M.02','Validar propuestas de investigación','Propuestas aprobadas','propuestas',[2,2],[6,6]],
    ['E.04','Reactivar convenios','Reuniones con aliados','reuniones',[4,2],[8,8]],
    ['M.02','Revisar entregables de investigación','Informes revisados','informes',[10,3],[30,18]],
  ],
  Jeferson: [
    ['E.03','Difundir la marca','Publicaciones realizadas','publicaciones',[6,3],[24,12]],
    ['E.03','Preparar la campaña digital','Piezas aprobadas','piezas',[5,5],[15,15]],
    ['E.03','Atraer clientes potenciales','Consultas calificadas','consultas',[20,16],[80,56]],
    ['E.03','Mejorar la presencia en redes','Videos publicados','videos',[10,7],[30,null]],
  ],
};

if (demoUsers) {
  const hoy = todayIso();
  for (const [autor, planes] of Object.entries(ejemplos)) {
    const responsable = cuenta(autor);
    for (const [proceso, titulo, indicador, unidad, semana, mes] of planes) {
      for (const frecuencia of ['Semana','Mes'] as const) {
        const [meta, actual] = frecuencia === 'Semana' ? semana : mes;
        for (const salto of [0,-1]) {
          const fechas = periodo(hoy, frecuencia, salto);
          const valor = salto === 0 ? actual : (actual === meta ? Math.ceil(meta * 0.6) : meta);
          const fecha = salto === 0 ? hoy : fechas.fin;
          const avances = valor === null ? [] : [{
            valor, fecha, autor, nota: valor === 0 ? 'Pendiente de iniciar.' : indicador + ' según el registro de práctica.',
          }];
          if (valor !== null && valor > 1 && fechas.inicio < fecha) {
            avances.push({ valor: Math.floor(valor / 2), fecha: fechas.inicio, autor, nota:'Primer avance del período.' });
          }
          objetivos.push({
            id: objetivos.length + 1, proceso, responsable, frecuencia, indicador, meta, unidad, menor:false,
            nombre: frecuencia === 'Mes' ? titulo.replace('plan semanal','plan mensual') : titulo,
            ...fechas, avances,
          });
        }
      }
    }
  }
}

export function cierreMensual(mes: string) {
  const lista = objetivos.filter(o => o.frecuencia === 'Mes' && o.inicio.slice(0,7) === mes);
  return { numerador:lista.filter(o => estado(o,todayIso()) === 'En meta').length, denominador:lista.length,
    pendientes:lista.filter(o => !o.avances.length).length };
}
