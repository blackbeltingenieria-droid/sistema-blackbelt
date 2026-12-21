import { SEED_AREAS, SEED_BUSINESS_UNITS, SEED_COST_CATEGORIES } from '../../catalogs/services/seed-data';
import { editarLibroDemo } from '../../movements/services/movement-service';
import type { EnrichedMovement, MovementFormValues, VinculoDemo } from '../../movements/types';
import type { DbMovement } from '../../../types/database';
import { computeControl, isEligible } from '../../movements/domain/movement-rules';
import { asignaciones, grupoDe, type Encargo } from './modelo';

export type Gasto = {id:number}|{concepto:string;importe:string;fecha:string;categoria:number;metodo:string;numero:string;archivo?:File};
type Fila=DbMovement & {procesoDemo?:VinculoDemo};
export const areaDe=(m:DbMovement)=>grupoDe(SEED_AREAS.find(a=>a.id===m.area_id)?.code??'');
export const estado=(m:EnrichedMovement)=>isEligible(m)?'Validado':m.procesoDemo?.observacion?'Observado':m.control==='OK'?'Pendiente de validación':'Revisar clasificación';
export const vinculado=(m:Fila,id:string,semana:string)=>m.procesoDemo?.tarea===id&&m.procesoDemo.semana===semana;
export const disponible=(m:Fila,a:Encargo,semana:string)=>!m.procesoDemo&&m.record_type==='COSTO_RECONOCIDO'&&
  m.movement_date.slice(0,7)===semana.slice(0,7)&&areaDe(m)===grupoDe(a.area)&&
  asignaciones.some(t=>t.persona===a.persona&&SEED_AREAS.find(x=>x.code===t.area)?.id===m.area_id)&&
  (!['henry','johann','teddy','jeferson'].includes(m.responsible?.toLowerCase()??'')||m.responsible?.toLowerCase()===a.persona.toLowerCase());
const normal=(s:string|null)=>s?.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'')??'';
export function repetido(m:DbMovement,v:MovementFormValues){
  return m.record_type==='COSTO_RECONOCIDO'&&(
    (!!normal(v.voucher_number)&&normal(v.voucher_number)===normal(m.voucher_number))||
    (v.amount===m.amount&&v.movement_date===m.movement_date&&normal(v.detail)===normal(m.detail)));
}
export function registrarGastos(a:Encargo,semana:string,gastos:Gasto[],hoy:string){
  const area=SEED_AREAS.find(x=>x.code===a.area)!;
  const unidad=SEED_BUSINESS_UNITS.find(x=>area.business_unit_id?x.id===area.business_unit_id:x.code==='CORP')!;
  editarLibroDemo((filas,crear)=>{
    for(const g of gastos){
      const enlace={tarea:a.id,semana,persona:a.persona};
      if('id' in g){
        const m=filas.find(x=>x.id===g.id);
        if(!m||!disponible(m,a,semana))throw Error('Seleccione un gasto disponible. Cada movimiento solo puede vincularse una vez.');
        m.procesoDemo=enlace;
        continue;
      }
      if(!g.concepto.trim()||!g.fecha.startsWith(semana.slice(0,7))||g.fecha>hoy||!SEED_COST_CATEGORIES.some(c=>c.id===g.categoria))
        throw Error('Revise el concepto, la categoría y la fecha del mes seleccionado.');
      if(g.archivo&&(!['image/jpeg','image/png','application/pdf'].includes(g.archivo.type)||g.archivo.size>5000000))
        throw Error('Adjunte un PDF, JPG o PNG de hasta 5 MB.');
      const valores:MovementFormValues={movement_date:g.fecha,amount:Number(g.importe),area_id:area.id,
        business_unit_id:unidad.id,expense_class:unidad.code==='CORP'?'COMPARTIDO':'DIRECTO',cost_category_id:g.categoria,
        record_type:'COSTO_RECONOCIDO',status:'BORRADOR',detail:g.concepto.trim(),payment_method:g.metodo||null,
        responsible:a.persona,project_id:null,counterparty:null,voucher_number:g.numero.trim()||null,notes:'Procesos · '+a.codigo+' · '+semana};
      if(filas.some(m=>repetido(m,valores)))throw Error('Este comprobante o gasto ya existe. Quite el duplicado y use Vincular existente si corresponde.');
      const nuevo:Fila=crear(valores);
      nuevo.procesoDemo={...enlace,archivo:g.archivo};
    }
  });
}
export function revisar(id:number,observacion=''){
  editarLibroDemo(filas=>{
    const m=filas.find(x=>x.id===id);
    if(!m?.procesoDemo||m.status!=='BORRADOR')throw Error('Este gasto ya no está pendiente.');
    const unidad=SEED_BUSINESS_UNITS.find(x=>x.id===m.business_unit_id);
    if(!observacion&&(!unidad||computeControl(m,unidad.code)!=='OK'))throw Error('Corrija la clasificación en la vista contable.');
    m.procesoDemo={...m.procesoDemo,observacion};
    if(!observacion)m.status='VALIDADO';
  });
}
