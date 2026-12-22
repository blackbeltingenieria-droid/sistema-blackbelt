import { PRESENTACION } from '../../../lib/demo-mode';
import { conservar, leerDemo } from '../../equipo/datos/almacen';
import { isSupabaseConfigured } from '../../../lib/supabase';
import { leerPlan } from './plan-remoto';
import { leerMensajes, publicar, type Mensaje } from './seguimiento-demo';
import { todayIso } from '../../../lib/autofill';
import { demoUsers } from '../../demo/demo-data';
import { marcha } from '../../demo/marcha-actual';
import { procesosUnicos } from '../areas/estructura';
import { NOMBRES } from '../domain/mapa';
import { periodo, type Objetivo, type Proceso } from '../domain/objetivos';

export const personas = (demoUsers ?? []).filter(u => /^(henry|johann|teddy|jeferson)@/.test(u.email))
  .map(u => ({ id: u.id, nombre: u.email[0].toUpperCase() + u.email.split('@')[0].slice(1) }));
export const nombre = (id: number) => personas.find(p => p.id === id)?.nombre ?? 'Sin asignar';
const cuenta = (n: string) => personas.find(p => p.nombre === n)?.id ?? 0;
const encargados: Record<string,string> = { 'E.01':'Henry','E.02':'Johann','E.03':'Jeferson','E.04':'Teddy','M.02':'Teddy' };
const base = {...NOMBRES};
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

// Lo que se cambió en la demo se conserva al recargar; si no hay nada guardado se crean los ejemplos.
const previo = leerDemo<{ objetivos: Objetivo[]; procesos: Proceso[]; nombres: Record<string, string>; mensajes: Mensaje[] }>('plan');
if (previo) {
  objetivos.push(...previo.objetivos);
  procesos.splice(0, procesos.length, ...previo.procesos);
  Object.assign(NOMBRES, previo.nombres);
  publicar(previo.mensajes);
} else if (marcha) {
  objetivos.push(...marcha.objetivos);
  for (const p of procesos) p.responsable = cuenta(procesosUnicos.find(t => t.codigo === p.codigo)?.persona ?? '') || p.responsable;
} else if (demoUsers) {
  const hoy = todayIso();
  for (const [autor, planes] of Object.entries(ejemplos)) {
    const responsable = cuenta(autor);
    for (const [proceso, titulo, indicador, unidad, semana, mes] of planes) {
      const modelo = { proceso, responsable, indicador, unidad, menor:false };
      const lunes = periodo(hoy,'Semana').inicio;
      // Distribuir el ejemplo mensual entre semanas reales sin duplicar el acumulado.
      for (const salto of [0,-1]) {
        const fechas = periodo(hoy,'Mes',salto);
        const inicios: string[] = [];
        for (let dia = periodo(fechas.inicio,'Semana').inicio; dia <= fechas.fin && dia <= hoy;
          dia = periodo(dia,'Semana',1).inicio) {
          if (dia >= fechas.inicio) inicios.push(dia);
        }
        const anteriores = inicios.filter(d => d !== lunes);
        const total = salto ? (mes[1] === mes[0] ? Math.ceil(mes[0]*0.6) : mes[0]) : mes[1] ?? 0;
        const resto = Math.max(0,total - (inicios.includes(lunes) ? semana[1] ?? 0 : 0));
        objetivos.push({ ...modelo, ...fechas, id:objetivos.length+1, frecuencia:'Mes', meta:mes[0],
          nombre:titulo.replace('plan semanal','plan mensual'), avances:[] });
        for (const [i,inicio] of inicios.entries()) {
          const fechasSemana = periodo(inicio,'Semana');
          const valor = inicio === lunes ? semana[1] : !salto && mes[1] === null ? null :
            Math.floor(resto*(i+1)/anteriores.length) - Math.floor(resto*i/anteriores.length);
          const fecha = inicio === lunes ? hoy : fechasSemana.fin;
          const avances = valor === null ? [] : [{
            valor, fecha, autor, nota: valor === 0 ? 'Pendiente de iniciar.' : indicador + ' según el registro de práctica.',
          }];
          if (valor !== null && valor > 1 && inicio < fecha) {
            avances.push({ valor: Math.floor(valor / 2), fecha:inicio, autor, nota:'Primer avance del período.' });
          }
          objetivos.push({ ...modelo, ...fechasSemana, id:objetivos.length+1, frecuencia:'Semana',
            meta:semana[0], nombre:titulo, avances });
        }
      }
    }
  }
}

if (PRESENTACION) conservar('plan', () => ({ objetivos, procesos, nombres: NOMBRES, mensajes: leerMensajes() }));
if(PRESENTACION&&!previo){
  const hoy=todayIso();
  const actual=periodo(hoy,'Semana');
  const textos:Record<string,string>={
    'Alinear al equipo':'Confirme los acuerdos de la reunión de planeamiento.',
    'Preparar las fichas del plan semanal':'Adjunte las dos fichas pendientes del plan.',
    'Ampliar la red':'Registre los contactos con aliados y las siguientes reuniones.',
    'Firmar nuevos convenios':'Confirme la fecha de firma del próximo convenio.',
    'Difundir la marca':'Revise el calendario editorial y confirme las publicaciones de la semana.',
  };
  publicar(objetivos.filter(o=>o.frecuencia==='Semana'&&o.inicio===actual.inicio&&textos[o.nombre]).map((o,i)=>({
    id:i+1,objetivo:o.id,destinatario:o.responsable,autor:o.responsable===cuenta('Henry')?'Johann':'Henry',
    tipo:'Solicitar actualización',texto:textos[o.nombre],fecha:hoy,plazo:actual.fin,
  })));
}

let carga = 0;
export async function cargarPlan(usuario:number) {
  if (!isSupabaseConfigured()) return;
  const turno = ++carga;
  const plan = await leerPlan();
  if (turno !== carga) throw new DOMException('Solicitud reemplazada','AbortError');
  if (!plan.personas.some(p=>p.id===usuario)) throw Error('La sesión cambió. Vuelva a iniciar sesión.');
  personas.splice(0,personas.length,...plan.personas);
  objetivos.splice(0,objetivos.length,...plan.objetivos);
  for (const codigo of Object.keys(NOMBRES)) delete NOMBRES[codigo];
  Object.assign(NOMBRES,base);
  const mapa = new Map<string,Proceso>(Object.entries(base).map(([codigo,nombre])=>[
    codigo,{codigo,nombre,responsable:0,descripcion:'',archivado:false},
  ]));
  for (const p of plan.procesos) {
    mapa.set(p.codigo,p);
    NOMBRES[p.codigo]=p.nombre;
  }
  procesos.splice(0,procesos.length,...mapa.values());
  publicar(plan.mensajes);
}
