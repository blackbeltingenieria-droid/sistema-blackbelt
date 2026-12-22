import { isSupabaseConfigured, supabase } from '../../../lib/supabase';
import type { DatosBanco,EnrichedMovement,VinculoGasto } from '../../movements/types';
import { mapa,type Encargo } from './modelo';

export type Gasto = {id:number}|{concepto:string;importe:string;fecha:string;categoria:number;metodo:string;numero:string;operacion?:string;archivo?:File};
export type GastoPanel=Pick<EnrichedMovement,'id'|'movement_code'|'movement_date'|'detail'|'status'|'amount'|'vinculo'|'operacion'|'control'>&{area:string};
export const estado=(m:Pick<GastoPanel,'status'|'control'|'vinculo'>)=>m.control!=='OK'?'Revisar clasificación':m.status==='VALIDADO'?'Validado':m.vinculo?.observacion?'Observado':'Pendiente de validación';
export const vinculado=(m:GastoPanel,id:string,semana:string)=>m.vinculo?.tarea===id&&m.vinculo.semana===semana;
export const disponible=(m:GastoPanel,a:Encargo,semana:string)=>!m.vinculo&&m.movement_date.slice(0,7)===semana.slice(0,7)&&mapa[m.area]?.includes(a.codigo);
async function adjuntar(archivo:File){
  if(archivo.size>5000000||!['application/pdf','image/jpeg','image/png'].includes(archivo.type))throw Error('El comprobante debe ser JPG, PNG o PDF de hasta 5 MB.');
  const contenido=await new Promise<string>((resolve,reject)=>{
    const reader=new FileReader();
    reader.onload=()=>resolve(String(reader.result).split(',')[1]);
    reader.onerror=()=>reject(Error('No se pudo leer el comprobante.'));
    reader.readAsDataURL(archivo);
  });
  return {contenido,nombre:archivo.name.slice(-180)};
}
export async function preparar(gastos:Gasto[]){
  if(gastos.length>15)throw Error('Guarde hasta 15 gastos por vez.');
  return Promise.all(gastos.map(async g=>{
    if('id' in g)return g;
    const {archivo,...resto}=g;
    if(!archivo)return resto;
    return {...resto,...await adjuntar(archivo)};
  }));
}
type Falla={code?:string}|null;
// El esquema procesos es independiente del esquema público generado.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const llamar=(funcion:string,datos:object):Promise<{data:any;error:Falla}>=>(supabase as any).schema('procesos').rpc(funcion,datos);
/** La función todavía no existe en la base: falta aplicar su migración. */
const falta=(e:Falla)=>e?.code==='PGRST202';
function explicar(error:Falla){
  if(error?.code==='P4101')throw Error('Número bancario inválido o ya registrado. Verifique el movimiento original.');
  if(error?.code==='P4102')throw Error('Este gasto coincide con otro. Si es distinto, indique su número de operación.');
  if(error?.code==='P4103')throw Error('Solo Gerencia puede justificar este gasto con una operación distinta y un motivo de al menos 10 caracteres.');
  if(error?.code==='P4104')throw Error('Movimiento vinculado a Procesos.');
  if(error?.code==='P4105')throw Error('Este gasto tiene una justificación de Gerencia y no se elimina.');
  if(error?.code==='23505')throw Error('Existe otro gasto con el mismo comprobante o con igual fecha, concepto e importe.');
  if(error?.code==='40001')throw Error('El registro cambió. Actualice la página y revise la última versión.');
  if(error?.code==='22023')throw Error('Revise el monto, la fecha, la categoría y el comprobante.');
  if(error)throw Error('No se pudo completar. Actualice la página y vuelva a intentarlo.');
}
async function consultar<T>(accion:string,datos:object){
  if(!isSupabaseConfigured())throw Error('Finanzas requiere conexión.');
  const {data,error}=await llamar('panel_finanzas',{mes_consulta:'',accion,datos});
  explicar(error);
  if(!data)throw Error('Revise el estado y la clasificación del movimiento. Actualice la página antes de volver a intentar.');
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

/** Operaciones bancarias con el nombre de quien justificó cada coincidencia. */
export async function operaciones():Promise<Record<number,DatosBanco>>{
  const {data,error}=await llamar('operaciones_banco',{});
  if(falta(error))return consultar('operaciones',{});
  explicar(error);
  return data??{};
}
export async function justificar(m:EnrichedMovement,operacion:string,motivo:string){
  const datos={id:m.id,importe:m.amount,actualizado:m.updated_at,fecha:m.movement_date,concepto:m.detail,operacion,motivo};
  const {error}=await llamar('justificar_gasto',{datos});
  if(falta(error)){await consultar('justificar',datos);return}
  explicar(error);
}
/** Elimina un ingreso o gasto junto con su cobro o pago. Falso si la base todavía no tiene la función. */
export async function eliminarEvento(ids:number[]){
  const {error}=await llamar('eliminar_evento',{ids});
  if(falta(error))return false;
  explicar(error);
  return true;
}
/** Gasto propio que aún no se valida, con todo lo necesario para corregirlo. */
export type GastoPropio={id:number;concepto:string;importe:number;fecha:string;categoria:number;metodo:string|null;numero:string|null;operacion:string|null;observacion:string|null;nombre:string|null;mes:string};
export async function misGastos():Promise<GastoPropio[]>{
  const {data,error}=await llamar('mis_gastos',{});
  if(falta(error))return [];
  explicar(error);
  return data??[];
}
export async function corregir(antes:GastoPropio,g:{concepto:string;importe:string;fecha:string;categoria:number;metodo:string;numero:string;operacion?:string},archivo?:File){
  const {error}=await llamar('corregir_gasto',{gasto:antes.id,antes:{importe:antes.importe,fecha:antes.fecha,concepto:antes.concepto},
    datos:{concepto:g.concepto,importe:g.importe,fecha:g.fecha,categoria:g.categoria,metodo:g.metodo,numero:g.numero,operacion:g.operacion??'',...(archivo?await adjuntar(archivo):{})}});
  explicar(error);
}
