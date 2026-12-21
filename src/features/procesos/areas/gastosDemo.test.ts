import { expect,it,vi } from 'vitest';
import { disponible, registrarGastos, revisar, vinculado } from './gastosDemo';
import { finanzas,procesosDemo } from './modelo';
import { deleteQuickEvent, getMovements } from '../../movements/services/movement-service';

vi.mock('../../../lib/demo-mode',()=>({DEMO_MODE:true,PRESENTACION:true,CIERRE_DEMO:true,EMPTY_MODE:false}));
vi.mock('../../movements/services/seed-data',()=>({SEED_MOVEMENTS:[]}));
vi.mock('../../../lib/supabase',()=>({supabase:null,isSupabaseConfigured:()=>false}));

it('vincula el costo una vez, evita duplicados y exige validar para contabilizar',async()=>{
  const tarea=procesosDemo.find(t=>t.codigo==='E.03')!;
  const fecha='2026-12-21';
  const gasto={fecha,importe:'150',concepto:'Difusión local',categoria:2,metodo:'YAPE',numero:'F01-012'};
  const costo=async()=>finanzas('2026-12',[2],await getMovements(),[]).costo;
  expect(()=>registrarGastos(tarea,fecha,[gasto,gasto],fecha)).toThrow(/ya existe/);
  expect(await getMovements()).toHaveLength(0);
  registrarGastos(tarea,fecha,[gasto],fecha);
  const [m]=await getMovements();
  expect(vinculado(m,tarea.id,fecha)).toBe(true);
  expect(disponible({...m,procesoDemo:undefined},tarea,fecha)).toBe(true);
  expect(disponible({...m,procesoDemo:undefined},procesosDemo.find(t=>t.codigo==='E.04')!,fecha)).toBe(false);
  expect(()=>registrarGastos(tarea,fecha,[{id:m.id}],fecha)).toThrow();
  expect(()=>registrarGastos(tarea,fecha,[{...gasto,numero:'',concepto:'  DIFUSION LOCAL '}],fecha)).toThrow();
  expect(()=>registrarGastos(tarea,fecha,[{...gasto,importe:'200',numero:'f01012'}],fecha)).toThrow();
  revisar(m.id,'Falta recibo');
  expect(await costo()).toBe(0);
  revisar(m.id);
  expect(await costo()).toBe(150);
  await expect(deleteQuickEvent(m,null)).rejects.toThrow(/vinculado/);
  expect(()=>revisar(m.id)).toThrow();
  expect(await costo()).toBe(150);
});
