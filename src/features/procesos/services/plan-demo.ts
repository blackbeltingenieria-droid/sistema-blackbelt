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
const ejemplos: [string,string,string,number,number|null][] = [
  ['E.01','Alinear al equipo','Acuerdos revisados',5,4],
  ['E.02','Cerrar observaciones','Acciones verificadas',3,3],
  ['E.04','Ampliar la red','Contactos con aliados',4,null],
  ['E.03','Difundir la marca','Publicaciones realizadas',6,3],
];
if (demoUsers) {
  const hoy = todayIso();
  for (const [proceso,titulo,indicador,meta,valor] of ejemplos) {
    const responsable = cuenta(encargados[proceso]);
    for (const [frecuencia,salto] of [['Semana',0],['Mes',0],['Semana',-1],['Mes',-1]] as const) {
      const fechas = periodo(hoy, frecuencia, salto);
      const factor = frecuencia === 'Mes' ? 4 : 1;
      const cantidad = salto ? meta - (proceso === 'E.03' ? 1 : 0) : valor;
      objetivos.push({ id: objetivos.length+1, proceso, nombre:titulo, indicador, responsable, frecuencia,
        meta: meta*factor, unidad:'unidades', menor:false, ...fechas,
        avances: cantidad === null ? [] : [{ valor:cantidad*(salto ? factor : 1), nota:'Ejemplo de práctica', autor:nombre(responsable), fecha:salto ? fechas.fin : hoy }],
      });
    }
  }
}

export function cierreMensual(mes: string) {
  const lista = objetivos.filter(o => o.frecuencia === 'Mes' && o.inicio.slice(0,7) === mes);
  return { numerador:lista.filter(o => estado(o,todayIso()) === 'En meta').length, denominador:lista.length,
    pendientes:lista.filter(o => !o.avances.length).length };
}
