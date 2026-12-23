import type { GastoPanel } from './gastos';
import { supabase } from '../../../lib/supabase';
import type { Persona, Registro } from './modelo';

export const cuentas:Record<Persona,number>={Henry:1,Johann:2,Teddy:3,Jeferson:4};
export const identificar=(id:number)=>Object.keys(cuentas).find(k=>cuentas[k as Persona]===id) as Persona|undefined;
export type Reunion={id:number;area:string;asunto:string;dia:string;hora:string;invitados:Persona[];autor:Persona;estado:'Programada'|'Realizada'|'Cancelada';nota:string;version?:number};
export type Parametros={id:string;meta:number;tarifa:number|null;version?:number};
export type PanelRemoto={gastos:GastoPanel[];semanas:Registro[];reuniones:Reunion[];parametros:Parametros[]};
export type Accion='semana'|'agenda'|'parametros'|'leer';

export async function consultar(mes:string,persona:Persona,gerente:boolean,accion:Accion='leer',datos:object={}):Promise<PanelRemoto>{
  if(accion==='agenda'){
    const r=datos as Reunion;
    datos={...r,id:r.version?r.id:null,autor:cuentas[r.autor],invitados:r.invitados.map(n=>cuentas[n])};
  }
  // El esquema procesos no está en los tipos de public.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const {data,error}=await (supabase as any).schema('procesos').rpc('panel_finanzas',{mes_consulta:mes,accion,datos});
  if(error?.code==='40001')throw Error('El registro cambió. Actualice la página y revise la última versión.');
  if(error?.code==='P4101')throw Error('La operación bancaria ya existe o es inválida. Vincule el gasto original si corresponde.');
  if(error?.code==='P4102')throw Error('El gasto ya existe. Si es distinto, registre su número de operación para que Gerencia lo revise.');
  if(error?.code==='23505')throw Error(accion==='agenda'?'Un invitado ya tiene otra reunión en ese horario.':'El gasto, comprobante o vínculo ya existe. Quite el duplicado o vincule el movimiento de Finanzas. No se guardó la semana.');
  if(error||!data||data.actor!==cuentas[persona]||data.gerente!==gerente)throw Error('No se pudo completar la operación. Revise sus datos, conexión y permisos.');
  return {...data,reuniones:data.reuniones.map((r:{invitados:number[];autor:number})=>({
    ...r,autor:identificar(r.autor),invitados:r.invitados.map(identificar)
  }))};
}
