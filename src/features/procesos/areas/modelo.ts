import { PRESENTACION } from '../../../lib/demo-mode';
import type { DbBudget } from '../../../types/database';
import type { EnrichedMovement } from '../../movements/types';
import { isEligible } from '../../movements/domain/movement-rules';
import { periodo } from '../domain/objetivos';

export const tarifas = { Henry:40, Johann:30, Teddy:35, Jeferson:25 };
export type Persona=keyof typeof tarifas;
export const equipo=Object.keys(tarifas) as Persona[];
export const esPersona=(s:string):s is Persona=>Object.prototype.hasOwnProperty.call(tarifas,s);

// Correspondencias de trabajo provisionales. Un proceso transversal puede operar en varias áreas.
export const mapa:Record<string,string[]>={
  DIR:['E.01','E.04'], MKT:['E.03','M.01'], ADM:['S.03','S.04','S.05'],
  FIN:['S.01'], RRHH:['S.02'], CAL:['E.02','M.07'],
  'U01-OPS':['M.03'], 'U01-MEJ':['M.06'], 'U01-CAL':['E.02'],
  'U02-DEV':['M.03'], 'U02-DAT':['M.02'], 'U02-IMP':['M.03'],
  'U03-MET':['M.02','M.05'], 'U03-TEC':['M.03'], 'U03-REV':['E.02'],
  'U04-CAM':['M.03'], 'U04-INT':['M.02'], 'U05-INN':['M.05'],
  'U05-CON':['M.06'], 'U05-CAP':['M.08'], 'U05-MER':['E.03'],
};
// La presentación agrupa el catálogo financiero sin modificar sus códigos de origen.
export const estructura=[
  {code:'DIR',name:'Dirección y alianzas',codigos:['DIR']},
  {code:'MKT',name:'Marketing y ventas',codigos:['MKT','U05-MER']},
  {code:'U03-MET',name:'Investigación y proyectos',codigos:['U01-OPS','U01-MEJ','U02-DEV','U02-DAT','U02-IMP','U03-MET','U03-TEC','U04-CAM','U04-INT','U05-INN','U05-CON','U05-CAP']},
  {code:'CAL',name:'Administración y calidad',codigos:['ADM','FIN','RRHH','CAL','U01-CAL','U03-REV']},
];
export const grupoDe=(codigo:string)=>estructura.find(g=>g.codigos.includes(codigo))?.code??codigo;
type Definicion=[Persona,string,string,number,string[]];
const fichas:Record<string,Definicion>={
  'E.01':['Henry','Acuerdos cumplidos','acuerdo',10,['Definir objetivos','Revisar acuerdos','Coordinar el equipo']],
  'E.02':['Johann','Observaciones cerradas','observación',12,['Verificar evidencias','Auditar procesos','Cerrar observaciones']],
  'E.03':['Jeferson','Publicaciones realizadas','publicación',24,['Diseñar publicaciones','Gestionar campañas','Editar videos']],
  'E.04':['Teddy','Convenios firmados','convenio',4,['Contactar aliados','Coordinar reuniones','Formalizar convenios']],
  'M.01':['Jeferson','Ventas cerradas','venta',12,['Atender consultas','Preparar propuestas','Cerrar ventas']],
  'M.02':['Teddy','Informes entregados','informe',15,['Revisar fuentes','Analizar datos','Validar informes']],
  'M.03':['Henry','Entregas completadas','entrega',8,['Planear entregas','Verificar requisitos','Entregar resultados']],
  'M.05':['Teddy','Asesorías realizadas','asesoría',10,['Preparar material','Asesorar a aliados']],
  'M.06':['Henry','Sesiones realizadas','sesión',16,['Coordinar con clientes','Realizar sesiones','Revisar avances']],
  'M.07':['Johann','Encuestas recibidas','encuesta',20,['Enviar encuestas','Revisar respuestas']],
  'M.08':['Henry','Inscripciones confirmadas','inscripción',40,['Programar cursos','Confirmar inscripciones']],
  'S.01':['Henry','Cobros completados','cobro',30,['Revisar cuentas','Gestionar cobros','Conciliar pagos']],
  'S.02':['Johann','Especialistas evaluados','especialista',8,['Verificar requisitos','Evaluar desempeño']],
  'S.03':['Johann','Expedientes completos','expediente',32,['Ordenar documentos','Revisar expedientes']],
  'S.04':['Johann','Contratos firmados','contrato',12,['Preparar contratos','Confirmar firmas']],
  'S.05':['Johann','Solicitudes resueltas','solicitud',16,['Revisar licencias','Atender incidencias']],
};
export const asignaciones=Object.entries(mapa).flatMap(([area,codigos])=>codigos.map(codigo=>{
  const [persona,resultado,unidad,meta,actividades]=fichas[codigo];
  return {tarifa:tarifas[persona] as number|null,id:area+'/'+codigo,area,codigo,persona,resultado,unidad,meta,actividades};
}));
export type Encargo=typeof asignaciones[number];
export type Registro={version?:number;id:string;semana:string;horas:number;cantidad:number;gasto:number;actividades:string[];nota:string;fecha:string;/** Costo de personal ya calculado; reemplaza horas × tarifa. */costo?:number};
export function semanas(mes:string){
  const {inicio,fin}=periodo(mes+'-01','Mes');
  const lista:string[]=[];
  for(let d=periodo(inicio,'Semana').inicio;d<=fin;d=periodo(d,'Semana',1).inicio) if(d>=inicio) lista.push(d);
  return lista;
}
// En la presentación hay una meta y una ficha semanal por proceso y responsable.
export const procesosUnicos=asignaciones.filter((a,i)=>asignaciones.findIndex(b=>
  b.codigo===a.codigo && b.persona===a.persona)===i);

export function avanceArea(tareas:Encargo[],lista:Registro[],semana:string){
  const todas=tareas.map(t=>{
    const {cantidad,registros}=resumen(lista,[t]);
    return {t,registrado:registros.length>0,aporte:t.meta>0?Math.min(1,cantidad/t.meta):0,faltan:Math.max(0,t.meta-cantidad),
      sinSemana:!!semana&&!(PRESENTACION&&t.codigo==='M.02')&&!registros.some(r=>r.semana===semana)};
  });
  // Sin meta no hay avance que medir, pero la semana se registra igual.
  const metas=todas.filter(m=>m.t.meta>0);
  // Lo no registrado no es cero: se cuenta aparte y no baja el promedio.
  const conDatos=metas.filter(m=>m.registrado);
  const promedio=conDatos.length?100*conDatos.reduce((s,m)=>s+m.aporte,0)/conDatos.length:null;
  const personas=[...new Set(todas.map(m=>m.t.persona))].map(persona=>{
    const propias=todas.filter(m=>m.t.persona===persona);
    return {persona,sinMeta:propias.filter(m=>!m.t.meta),pendientes:propias.filter(m=>m.faltan),sinSemana:propias.filter(m=>m.sinSemana)};
  });
  return {promedio,sinDatos:metas.length-conDatos.length,personas,cumplidas:metas.filter(m=>!m.faltan).length,total:metas.length};
}

export function demoRegistros(mes:string,hoy:string,presentacion=false){
  const lista:Registro[]=[];
  const actual=periodo(hoy,'Semana').inicio;
  for(const s of semanas(mes)){
    if(s>actual) continue;
    asignaciones.forEach((a,i)=>{
      const n=i+Number(s.slice(-2));
      if(presentacion){
        const proceso=procesosUnicos.find(t=>t.codigo===a.codigo&&t.persona===a.persona)!;
        const pendiente=s===actual && ['E.03','E.04','S.03','E.01'].includes(a.codigo);
        // Los centros de costo secundarios solo aportan horas y gastos simulados.
        // Si la semana está pendiente, se simulan en la última semana con registro.
        if(proceso.id!==a.id){
          const previa=lista.filter(r=>r.id===proceso.id).at(-1);
          if(previa){
            previa.horas+=3+n%6;
            previa.gasto+=n%3===0?25+n:0;
          }
          return;
        }
        if(pendiente)return;
        const actividades=a.actividades.filter((_,k)=>(n+k)%3!==0);
        const cantidad=a.id==='MKT/E.03'?10:Math.ceil(a.meta*(2+n%4)/10);
        lista.push({id:a.id,semana:s,fecha:s,horas:3+n%6,cantidad,
          gasto:n%3===0?25+n:0,actividades,nota:actividades.join(' y ')+'. '+a.resultado+' · '+cantidad});
        return;
      }
      if(s===actual && (i%3!==0 || a.area==='MKT'))return;
      lista.push({id:a.id,semana:s,fecha:s,horas:4+n%12,cantidad:Math.floor(a.meta*(1+n%4)/10),
        gasto:n%4===0?25+n:0,actividades:[a.actividades[n%a.actividades.length]],nota:'Ejemplo semanal'});
    });
  }
  return lista;
}

export function guardarSemana(lista:Registro[],r:Registro,actor:string,hoy:string){
  const a=asignaciones.find(x=>x.id===r.id);
  if(!a||actor!==a.persona)throw Error('Solo puede registrar su propio trabajo.');
  if(!/^\d{4}-\d{2}-\d{2}$/.test(r.semana)||r.semana>hoy||periodo(r.semana,'Semana').inicio!==r.semana)
    throw Error('Seleccione una semana que ya comenzó.');
  if(!Number.isFinite(r.horas)||r.horas<0||r.horas>168||!Number.isSafeInteger(r.cantidad)||r.cantidad<0||
    !Number.isFinite(r.gasto)||r.gasto<0||r.actividades.some(t=>!a.actividades.includes(t))) throw Error('Revise las cantidades y las actividades.');
  const otros=lista.filter(x=>x.id!==r.id||x.semana!==r.semana);
  const ids=new Set(asignaciones.filter(x=>x.persona===actor).map(x=>x.id));
  if(otros.reduce((n,x)=>n+(x.semana===r.semana&&ids.has(x.id)?x.horas:0),r.horas)>168)
    throw Error('La suma de horas de su semana supera las 168 horas.');
  return [{...r,fecha:hoy},...otros];
}
/** Avance esperado a hoy en un mes abierto, según sus semanas ya terminadas. Null si el mes cerró o no hay semanas terminadas. */
export function ritmoEsperado(mes:string,hoy:string){
  if(!hoy.startsWith(mes))return null;
  const lista=semanas(mes);const cerradas=lista.filter(s=>periodo(s,'Semana').fin<hoy).length;
  return cerradas?{pct:100*cerradas/lista.length,cerradas,total:lista.length}:null;
}
export function resumen(lista:Registro[],tareas:Encargo[]){
  const registros=lista.filter(r=>tareas.some(a=>a.id===r.id));
  const horas=registros.reduce((s,r)=>s+r.horas,0);
  const gastos=registros.reduce((s,r)=>s+r.gasto,0);
  const personal=registros.reduce((s,r)=>s+(r.costo??r.horas*(tareas.find(a=>a.id===r.id)?.tarifa??0)),0);
  const cantidad=registros.reduce((s,r)=>s+r.cantidad,0);
  return {horas,gastos,personal,estimado:personal+gastos,cantidad,registros};
}
export function finanzas(mes:string,ids:number[],movs:EnrichedMovement[],presupuestos:DbBudget[]){
  const filas=movs.filter(m=>m.mes===mes&&ids.includes(m.area_id)&&m.record_type==='COSTO_RECONOCIDO'&&isEligible(m));
  const costo=Math.round(filas.reduce((s,r)=>s+r.amount,0)*100)/100;
  const presupuesto=presupuestos.filter(b=>b.month===mes&&ids.includes(b.area_id)).reduce((s,r)=>s+r.cost_target,0);
  return {filas,costo,presupuesto,uso:presupuesto?100*costo/presupuesto:null};
}
export const numero=(n:number)=>n.toLocaleString('es-PE',{maximumFractionDigits:2});
export const soles=(n:number)=>'S/ '+n.toLocaleString('es-PE',{minimumFractionDigits:2,maximumFractionDigits:2});
export const fecha=(s:string)=>s.split('-').reverse().join('/');
