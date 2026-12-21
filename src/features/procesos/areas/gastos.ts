import { supabase } from '../../../lib/supabase';
import { isSupabaseConfigured } from '../../../lib/supabase';
import type { DatosBanco,EnrichedMovement,VinculoGasto } from '../../movements/types';
import { mapa,type Encargo } from './modelo';

export type Gasto = {id:number}|{concepto:string;importe:string;fecha:string;categoria:number;metodo:string;numero:string;operacion?:string;archivo?:File};
export type GastoPanel=Pick<EnrichedMovement,'id'|'movement_code'|'movement_date'|'detail'|'status'|'amount'|'vinculo'|'operacion'|'control'>&{area:string};
export const estado=(m:Pick<GastoPanel,'status'|'control'|'vinculo'>)=>m.control!=='OK'?'Revisar clasificación':m.status==='VALIDADO'?'Validado':m.vinculo?.observacion?'Observado':'Pendiente de validación';
export const vinculado=(m:GastoPanel,id:string,semana:string)=>m.vinculo?.tarea===id&&m.vinculo.semana===semana;
export const disponible=(m:GastoPanel,a:Encargo,semana:string)=>!m.vinculo&&m.movement_date.slice(0,7)===semana.slice(0,7)&&mapa[m.area]?.includes(a.codigo);
export async function preparar(gastos:Gasto[]){
  if(gastos.length>15)throw Error('Guarde hasta 15 gastos por vez.');
  return Promise.all(gastos.map(async g=>{
    if('id' in g)return g;
    const {archivo,...resto}=g;
    if(!archivo)return resto;
    if(archivo.size>5000000||!['application/pdf','image/jpeg','image/png'].includes(archivo.type))throw Error('El comprobante debe ser JPG, PNG o PDF de hasta 5 MB.');
    const contenido=await new Promise<string>((resolve,reject)=>{
      const reader=new FileReader();
      reader.onload=()=>resolve(String(reader.result).split(',')[1]);
      reader.onerror=()=>reject(Error('No se pudo leer el comprobante.'));
      reader.readAsDataURL(archivo);
    });
    return {...resto,contenido,nombre:archivo.name.slice(-180)};
  }));
}
async function consultar<T>(accion:string,datos:object){
  if(!isSupabaseConfigured())throw Error('Finanzas requiere conexión.');
  // El esquema procesos es independiente del esquema público generado.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const {data,error}=await (supabase as any).schema('procesos').rpc('panel_finanzas',{mes_consulta:'',accion,datos});
  if(error?.code==='P4101')throw Error('Número bancario inválido o ya registrado. Verifique el movimiento original.');
  if(error?.code==='P4102'||error?.code==='P4103')throw Error('Solo Henry puede justificar este gasto con una operación distinta y un motivo de al menos 10 caracteres.');
  if(error?.code==='23505')throw Error('Existe otro gasto con el mismo comprobante o con igual fecha, concepto e importe.');
  if(error||!data)throw Error('Revise el estado y la clasificación del movimiento. Actualice la página antes de volver a intentar.');
  return data as T;
}
export const enlaces=()=>consultar<Record<number,VinculoGasto>>('bandeja',{});
export const revisar=(m:EnrichedMovement,motivo:string)=>consultar('revision',{id:m.id,importe:m.amount,actualizado:m.updated_at,motivo});
export async function descargar(id:number){
  const {contenido,nombre}=await consultar<{contenido:string;nombre:string}>('archivo',{id});
  const bytes=Uint8Array.from(atob(contenido),c=>c.charCodeAt(0));
  const link=document.createElement('a');
  link.href=URL.createObjectURL(new Blob([bytes],{type:'application/octet-stream'}));
  link.download=nombre.replace(/[^a-zA-Z0-9_-]/g,'_')+(bytes[0]===37?'.pdf':bytes[0]===137?'.png':'.jpg');
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),30000);
}

export const operaciones=()=>consultar<Record<number,DatosBanco>>('operaciones',{});
export const justificar=(m:EnrichedMovement,operacion:string,motivo:string)=>consultar('justificar',{
  id:m.id,importe:m.amount,actualizado:m.updated_at,fecha:m.movement_date,concepto:m.detail,operacion,motivo
});
