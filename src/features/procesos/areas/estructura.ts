// Catálogo de áreas, procesos y responsables. Sin dependencias: lo usan las pantallas y el servidor de correos.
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
// En la presentación hay una meta y una ficha semanal por proceso y responsable.
export const procesosUnicos=asignaciones.filter((a,i)=>asignaciones.findIndex(b=>
  b.codigo===a.codigo && b.persona===a.persona)===i);
/** Líneas sin trabajo hoy: no se pide su semana ni cuentan como faltantes. Se quitan de aquí cuando empiecen. */
export const PROCESOS_EN_PAUSA:ReadonlySet<string>=new Set(['M.03','M.05','M.06','M.08']);
export const procesosActivos=procesosUnicos.filter(t=>!PROCESOS_EN_PAUSA.has(t.codigo));
