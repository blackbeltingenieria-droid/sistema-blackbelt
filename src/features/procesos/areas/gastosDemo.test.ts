import { beforeEach, expect, it, vi } from 'vitest';
import { anularGasto, comoGastoProyecto, corregirGasto, disponible, movimientosPara, registrarGastoProyecto, registrarGastos, revisar, vinculado } from './gastosDemo';
import { finanzas,procesosUnicos } from './modelo';
import { deleteQuickEvent, editarLibroDemo, getMovements, setMovementStatus, updateMovement } from '../../movements/services/movement-service';
import { ID } from '../../equipo/datos/semilla';
import { costoProyecto } from '../../equipo/dominio/costos';
import { ESTADO_VACIO } from '../../equipo/dominio/tipos';
import type { MovementFormValues } from '../../movements/types';

vi.mock('../../../lib/demo-mode',()=>({DEMO_MODE:true,PRESENTACION:true,CIERRE_DEMO:true,EMPTY_MODE:false}));
vi.mock('../../movements/services/seed-data',()=>({SEED_MOVEMENTS:[]}));
vi.mock('../../../lib/supabase',()=>({supabase:null,isSupabaseConfigured:()=>false}));

const tarea=procesosUnicos.find(t=>t.codigo==='E.03')!;
const fecha='2026-12-21';
const gasto={fecha,importe:'150',concepto:'Difusión local',categoria:2,metodo:'YAPE',numero:'F01-012'};
const costo=async()=>finanzas('2026-12',[2],await getMovements(),[]).costo;
beforeEach(()=>editarLibroDemo(filas=>{filas.length=0}));

it('vincula el costo una vez, evita duplicados y exige validar para contabilizar',async()=>{
  expect(()=>registrarGastos(ID.jeferson,tarea,fecha,[gasto,gasto],fecha)).toThrow(/ya existe/);
  expect(await getMovements()).toHaveLength(0);
  registrarGastos(ID.jeferson,tarea,fecha,[gasto],fecha);
  const [m]=await getMovements();
  expect(vinculado(m,tarea.id,fecha)).toBe(true);
  expect(disponible({...m,procesoDemo:undefined},tarea,fecha)).toBe(true);
  expect(disponible({...m,procesoDemo:undefined},procesosUnicos.find(t=>t.codigo==='E.04')!,fecha)).toBe(false);
  expect(()=>registrarGastos(ID.jeferson,tarea,fecha,[{id:m.id}],fecha)).toThrow();
  expect(()=>registrarGastos(ID.jeferson,tarea,fecha,[{...gasto,numero:'',concepto:'  DIFUSION LOCAL '}],fecha)).toThrow();
  expect(()=>registrarGastos(ID.jeferson,tarea,fecha,[{...gasto,importe:'200',numero:'f01012'}],fecha)).toThrow();
  revisar(ID.henry,m.id,'Falta recibo');
  expect(await costo()).toBe(0);
  // Lo observado no se valida hasta que el responsable lo corrige.
  expect(()=>revisar(ID.henry,m.id)).toThrow(/corrección/);
  corregirGasto(ID.jeferson,m.id,{...gasto,numero:'F01-013'},fecha);
  revisar(ID.henry,m.id);
  expect(await costo()).toBe(150);
  await expect(deleteQuickEvent(m,null)).rejects.toThrow(/vinculado/);
  expect(()=>revisar(ID.henry,m.id)).toThrow();
  expect(await costo()).toBe(150);
});

it('solo Gerencia valida u observa, y no se puede rodear desde Finanzas',async()=>{
  registrarGastos(ID.jeferson,tarea,fecha,[gasto],fecha);
  const [m]=await getMovements();
  for(const id of [ID.teddy,ID.jeferson,ID.lucia])expect(()=>revisar(id,m.id)).toThrow(/Solo Gerencia/);
  await expect(setMovementStatus(m.id,'VALIDADO')).rejects.toThrow(/bandeja/);
  await expect(updateMovement(m.id,{...m,status:'VALIDADO'} as unknown as MovementFormValues,true)).rejects.toThrow(/bandeja/);
  expect(await costo()).toBe(0);
  revisar(ID.johann,m.id);
  expect(await costo()).toBe(150);
});

it('cada responsable corrige y anula solo lo suyo, y anular no borra',async()=>{
  registrarGastos(ID.jeferson,tarea,fecha,[gasto],fecha);
  const [m]=await getMovements();
  expect(()=>corregirGasto(ID.teddy,m.id,gasto,fecha)).toThrow(/propios/);
  expect(()=>anularGasto(ID.teddy,m.id,'No corresponde')).toThrow(/propios/);
  revisar(ID.henry,m.id);
  expect(()=>anularGasto(ID.jeferson,m.id,'Me equivoqué')).toThrow(/Solo Gerencia/);
  anularGasto(ID.henry,m.id,'Se devolvió el servicio');
  expect(await costo()).toBe(0);
  const filas=await getMovements();
  expect(filas).toHaveLength(1);
  expect(filas[0].procesoDemo!.historial!.map(h=>h.accion)).toEqual(['Registró el gasto','Validó','Anuló el gasto']);
  registrarGastos(ID.jeferson,tarea,fecha,[gasto],fecha); // El anulado no bloquea el registro correcto.
  expect(await getMovements()).toHaveLength(2);
});

it('una semana que cruza de mes acepta gastos de ambos y cada uno cuenta en el suyo',async()=>{
  registrarGastos(ID.jeferson,tarea,'2026-11-30',[{...gasto,fecha:'2026-12-02'}],'2026-12-05');
  revisar(ID.henry,(await getMovements())[0].id);
  expect(await costo()).toBe(150);
  expect(()=>registrarGastos(ID.jeferson,tarea,'2026-11-30',[{...gasto,numero:'F9',fecha:'2026-12-20'}],fecha)).toThrow(/semana/);
});

it('el gasto de un proyecto exige permiso y pertenencia, y cuenta una sola vez',async()=>{
  const p={id:4,codigo:'INV-X'};
  expect(()=>registrarGastoProyecto(ID.diego,p,gasto,fecha)).toThrow(/permiso/);
  expect(()=>registrarGastoProyecto(ID.camila,{id:7,codigo:'INV-Y'},gasto,fecha)).toThrow(/participa/);
  registrarGastoProyecto(ID.lucia,p,gasto,fecha);
  const [m]=await getMovements();
  expect((await movimientosPara(ID.diego))).toHaveLength(0);
  expect((await movimientosPara(ID.lucia)).map(x=>x.id)).toEqual([m.id]);
  const total=async()=>costoProyecto({...ESTADO_VACIO,proyectos:[{id:4,estado:'activo',ingreso:null}] as never},4,(await getMovements()).map(comoGastoProyecto));
  expect(await total()).toMatchObject({total:0,porValidar:150});
  revisar(ID.henry,m.id);
  expect(await total()).toMatchObject({total:150,porValidar:0});
  expect(()=>registrarGastoProyecto(ID.lucia,p,{id:m.id},fecha)).toThrow(/vinculado/);
});

it('un proyecto no admite pagos de personal: sus horas ya cuentan',async()=>{
  const p={id:4,codigo:'INV'};
  expect(()=>registrarGastoProyecto(ID.lucia,p,{...gasto,categoria:1},fecha)).toThrow(/horas/);
  expect(await getMovements()).toHaveLength(0);
  registrarGastoProyecto(ID.lucia,p,gasto,fecha);
  const [m]=await getMovements();
  expect(()=>corregirGasto(ID.lucia,m.id,{...gasto,categoria:1},fecha)).toThrow(/horas/);
});

it('dos gastos legítimos del mismo importe suman los dos en el proyecto',async()=>{
  const p={id:4,codigo:'INV'};
  registrarGastoProyecto(ID.lucia,p,{...gasto,operacion:'OP-1'},fecha);
  registrarGastoProyecto(ID.lucia,p,{...gasto,concepto:'Copias de encuestas',numero:'F01-900',operacion:'OP-2'},fecha);
  const filas=(await getMovements()).map(m=>m.id);
  filas.forEach(id=>revisar(ID.henry,id));
  const suma=(await getMovements()).map(comoGastoProyecto).filter(g=>g.validado&&g.proyectoId===4).reduce((s,g)=>s+g.importe,0);
  expect(suma).toBe(300);
});
