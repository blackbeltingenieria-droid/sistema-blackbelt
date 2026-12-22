import type { DatosBanco, MovementFormValues, MovementRow } from '../types.js';
type Costo=Pick<MovementFormValues,'movement_date'|'amount'|'detail'|'record_type'|'voucher_number'>&Partial<Pick<MovementFormValues,'counterparty'>>&DatosBanco;
export const normal=(s?:string|null)=>s?.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'')??'';
export const clave=(m:Costo)=>[m.movement_date,m.amount,normal(m.detail)].join('|');
export function gruposIguales(rows:MovementRow[]){
  const mapa=new Map<string,MovementRow[]>();
  for(const m of rows){
    if(m.record_type!=='COSTO_RECONOCIDO'||!normal(m.detail))continue;
    const k=clave(m);
    if(!mapa.has(k))mapa.set(k,[]);
    mapa.get(k)!.push(m);
  }
  return [...mapa.values()].filter(g=>g.length>1);
}
export const requiereRevision=(m:MovementRow,rows:MovementRow[])=>!m.justificacion&&rows.some(r=>r.id!==m.id&&r.record_type==='COSTO_RECONOCIDO'&&clave(r)===clave(m));
export function comprobarBanco(m:Costo,otros:Costo[],gerencia:boolean,pendiente=false){
  if(m.record_type!=='COSTO_RECONOCIDO')return;
  const filas=otros.filter(x=>x.record_type==='COSTO_RECONOCIDO');
  const op=normal(m.operacion),recibo=normal(m.voucher_number);
  if(m.operacion?.trim()&&!op)throw Error('Revise el número de operación bancaria.');
  if(op&&filas.some(x=>normal(x.operacion)===op))throw Error('Esta operación bancaria ya existe. Vincule el gasto original.');
  // Dos proveedores pueden usar el mismo número. Si falta el proveedor en uno, se trata como repetido.
  const de=normal(m.counterparty);
  if(recibo&&filas.some(x=>normal(x.voucher_number)===recibo&&(!de||!normal(x.counterparty)||normal(x.counterparty)===de)))throw Error('Este comprobante ya existe. Vincule el gasto original.');
  const igual=!!normal(m.detail)&&filas.some(x=>clave(x)===clave(m));
  if(igual&&!op)throw Error('Este gasto ya existe. Si es una operación distinta, indique su número bancario.');
  if(igual&&!pendiente&&!m.justificada_el&&(!gerencia||(m.justificacion?.trim().length??0)<10))
    throw Error('Gasto coincidente. Solo Gerencia puede justificar una operación distinta con un motivo de al menos 10 caracteres.');
}
