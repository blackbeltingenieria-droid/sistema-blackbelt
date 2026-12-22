import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { Sql } from './datos';
import { agrupar, diario, FalloCorreo, insistir } from './recordatorios';

const cuentas=['Henry','Johann','Teddy','Jeferson'].map((nombre,i)=>({id:i+1,nombre,email:nombre.toLowerCase()+'@example.org',admin:i<2}));
const envios=new Map<string,{clave:string;usuario:number;tipo:string;dia:string;criticos:string[];estado:string}>();
let conTabla=true, reclamos:object[]=[], observados:object[]=[];
const vacio=Object.fromEntries(['contactos','casos','partes','entregas','encuestas','muestreos','no_conformidades','reclamos','acuerdos','metas','mediciones'].map(k=>[k,[]]));
const abrir=()=>Object.assign(async(partes:TemplateStringsArray,...v:unknown[])=>{
  const q=partes.join('?');
  if (q.includes('to_regclass')) return [{si:conTabla}];
  if (q.includes('insert into procesos.envios_correo')) { if (!conTabla) throw Error('sin tabla'); envios.set(String(v[0]),{clave:String(v[0]),usuario:Number(v[1]),tipo:String(v[2]),dia:String(v[3]),criticos:JSON.parse(String(v[5])),estado:String(v[6])}); return []; }
  if (q.includes('from procesos.envios_correo')) return [...envios.values()].filter(e=>e.usuario===v[0]);
  if (q.includes('from public.users')) return cuentas;
  if (q.includes('jsonb_build_object(')&&q.includes("'contactos'")) return [{d:vacio}];
  if (q.includes('from procesos.gastos g')) return observados;
  if (q.includes('as limite,responsable from procesos.reclamos')) return reclamos;
  return [];
},{end:async()=>{}}) as unknown as Sql;
let red:ReturnType<typeof vi.fn>;
const enviados=()=>red.mock.calls.map(c=>{const b=JSON.parse(c[1].body);return b.to[0].split('@')[0]+': '+b.subject;});
beforeEach(()=>{ vi.useFakeTimers(); envios.clear(); conTabla=true; observados=[]; reclamos=[{id:1,texto:'Entrega tardía',limite:'2026-12-01',responsable:null}];
  vi.stubEnv('RECORDATORIOS_EQUIPO','1,2,3,4').stubEnv('RESEND_API_KEY','mock').stubEnv('CORREO_REMITENTE','t@blackbeltcorp.com'); vi.spyOn(console,'error').mockImplementation(()=>{});
  red=vi.fn().mockResolvedValue({ok:true,json:async()=>({id:'x'})}); vi.stubGlobal('fetch',red); });
afterEach(()=>{vi.useRealTimers();vi.unstubAllGlobals();vi.unstubAllEnvs();vi.restoreAllMocks();});
const correr=async(hoy:string)=>{red.mockClear();const p=diario(hoy,{abrir}).then(()=>'bien',()=>'fallo');await vi.runAllTimersAsync();return p;};

it('una alerta crítica llega una vez a cada gerente, nunca al resto, y no se repite',async()=>{
  expect(await correr('2026-12-22')).toBe('bien');
  expect(enviados()).toEqual(['henry: BLACKBELT · Alerta: Reclamo de cliente sin responder','johann: BLACKBELT · Alerta: Reclamo de cliente sin responder']);
  await correr('2026-12-22'); expect(red).not.toHaveBeenCalled();
  await correr('2026-12-23'); expect(red).not.toHaveBeenCalled();
  reclamos.push({id:2,texto:'Otro',limite:'2026-12-22',responsable:null});
  await correr('2026-12-24'); expect(enviados()).toHaveLength(2); expect(JSON.parse(red.mock.calls[0][1].body).text).toContain('sigue abierto 1');
});
it('el lunes envía un solo correo por persona: informe a Gerencia y pendientes al resto, sin datos de dinero',async()=>{
  await correr('2026-12-21');
  expect(enviados().map(e=>e.split(':')[0])).toEqual(['henry','johann','teddy','jeferson']);
  const teddy=JSON.parse(red.mock.calls[2][1].body).text; expect(teddy).toContain('Registre su semana pasada'); expect(teddy).not.toMatch(/Ganancia|Ingresos|S\//);
  await correr('2026-12-22'); expect(red).not.toHaveBeenCalled(); // lo crítico ya se informó el lunes
});
it('no envía nada en fin de semana',async()=>{ await correr('2026-12-19'); await correr('2026-12-20'); expect(red).not.toHaveBeenCalled(); });
it('si el informe del lunes falla, insiste tres veces y lo envía al día siguiente',async()=>{
  red.mockResolvedValue({ok:false,status:503});
  expect(await correr('2026-12-21')).toBe('fallo'); expect(red).toHaveBeenCalledTimes(12); expect(envios.get('gerencia-2026-12-21-1')?.estado).toBe('fallido');
  red.mockResolvedValue({ok:true,json:async()=>({id:'x'})});
  expect(await correr('2026-12-22')).toBe('bien'); expect(enviados()[0]).toContain('henry: BLACKBELT · Informe del 14/12/2026 al 20/12/2026');
  await correr('2026-12-23'); expect(red).not.toHaveBeenCalled();
});
it('sin la tabla de registro no hay alertas repetidas, pero el informe y los pendientes siguen',async()=>{
  conTabla=false; await correr('2026-12-22'); expect(red).not.toHaveBeenCalled(); expect(await correr('2026-12-21')).toBe('bien'); expect(red).toHaveBeenCalledTimes(4);
});
it('el gasto observado se avisa solo a quien lo registró, al día siguiente y luego cada lunes',async()=>{
  reclamos=[]; observados=[{usuario:4,concepto:'Anuncio',motivo:'Falta el recibo',dia:'2026-12-22'}];
  await correr('2026-12-23'); expect(enviados()).toEqual(['jeferson: BLACKBELT · Tiene 1 pendiente']); expect(JSON.parse(red.mock.calls[0][1].body).text).toContain('Falta el recibo');
  await correr('2026-12-24'); expect(red).not.toHaveBeenCalled();
  await correr('2026-12-28'); expect(JSON.parse(red.mock.calls.at(-1)![1].body).text).toContain('Falta el recibo');
});
it('lo vencido vuelve cada lunes y el viernes adelanta el fin de semana',()=>{
  const de=(hoy:string,limite:string)=>agrupar(hoy,[],[{responsable:3,titulo:'T',detalle:'D',limite}]).size;
  expect(de('2026-12-21','2026-12-01')).toBe(1); expect(de('2026-12-22','2026-12-01')).toBe(0); expect(de('2026-12-21','2026-10-01')).toBe(0);
  expect(de('2026-12-18','2026-12-21')).toBe(1); expect(de('2026-12-17','2026-12-20')).toBe(0);
});
it('no insiste cuando el error no se arregla repitiendo',async()=>{
  const f=vi.fn().mockRejectedValue(new FalloCorreo('Resend 422',false)); expect(await insistir(f)).toEqual({intentos:1,error:'Resend 422'});
});
