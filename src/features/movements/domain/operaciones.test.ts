import { describe, expect, it } from 'vitest';
import { comprobarBanco, gruposIguales, requiereRevision } from './operaciones';
import type { MovementRow } from '../types';
const costo={id:1,record_type:'COSTO_RECONOCIDO',detail:'Comisión',movement_date:'2026-01-01',amount:7.5,operacion:'OP-001',voucher_number:'F01-2'} as MovementRow;
const otro={...costo,id:2,detail:' COMISION ',operacion:'OP-002',voucher_number:null};
describe('Operaciones bancarias',()=>{
  it('distingue grupos de gastos, no incluye los pagos ni mezcla días',()=>{
    expect(gruposIguales([costo,otro,{...otro,id:3},{...otro,record_type:'PAGO'},{...otro,movement_date:'2026-01-02'}]).map(g=>g.length)).toEqual([3]);
    expect(requiereRevision(otro,[costo])).toBe(true);
  });
  it('exige operación distinta y autorización de Henry para aceptar una coincidencia',()=>{
    const justificado={...otro,justificacion:'Otra transferencia independiente'};
    expect(()=>comprobarBanco({...otro,operacion:''},[costo],true)).toThrow();
    expect(()=>comprobarBanco(otro,[costo],false,true)).not.toThrow();
    expect(()=>comprobarBanco(otro,[costo],true)).toThrow();
    expect(()=>comprobarBanco(justificado,[costo],false)).toThrow();
    expect(()=>comprobarBanco(justificado,[costo],true)).not.toThrow();
    expect(()=>comprobarBanco({...justificado,operacion:'op 001'},[costo],true)).toThrow();
    expect(()=>comprobarBanco({...justificado,voucher_number:'F012'},[costo],true)).toThrow();
  });
});