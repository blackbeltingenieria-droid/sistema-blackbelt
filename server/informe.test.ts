import {afterEach,expect,it,vi} from 'vitest';
import { balance, destinatarios, esLunes, informe } from './informe';
import { informeGerencial } from './recordatorios';
import type {Objetivo} from '../src/features/procesos/domain/objetivos';

const lunes='2026-12-21';
const cuentas=['Henry','Johann','Teddy','Jeferson'].map((nombre,i)=>({id:i+1,nombre,email:i+'@example.org',admin:i<2}));
const meta:Objetivo={id:1,proceso:'E.01',indicador:'Fichas',nombre:'Plan <prueba>',unidad:'fichas',frecuencia:'Semana',
  responsable:1,menor:false,meta:5,inicio:'2026-12-14',fin:'2026-12-20',avances:[]};
const avance={autor:'Henry',fecha:meta.fin,nota:'',valor:5};
const plan=[{...meta,avances:[avance]},{...meta,id:2,indicador:'Acuerdos'},
  {...meta,id:3,inicio:'2026-12-21',fin:'2026-12-27'},
  {...meta,id:4,inicio:'2026-12-01',fin:'2026-12-31',frecuencia:'Mes' as const},
  {...meta,id:5,responsable:2}];

vi.mock('postgres',()=>({default:()=>{
  // Base mínima: cuentas y objetivos. Sin Finanzas, el informe debe salir igual y advertirlo.
  const sql=vi.fn(async(partes:string[])=>{
    const q=partes.join('?');
    if (q.includes('from public.movements m join')) throw Error('sin permiso');
    return q.includes('from public.users')?cuentas:q.includes('from procesos.objetivos')?plan.map(meta=>({meta})):[];
  });
  return Object.assign(sql,{end:vi.fn()});
}}));
afterEach(()=>{vi.unstubAllGlobals();vi.unstubAllEnvs()});

it('distingue el cierre semanal, el acumulado mensual, los vencidos y los avances faltantes',()=>{
  const [henry,johann,teddy]=balance(lunes,plan,cuentas);
  expect(henry.semanal).toBe(50);
  expect(henry.mensual.cumplimiento).toBe(100);
  expect(henry.vencidos.map(o=>o.id)).toEqual([2]);
  expect(henry.sinRegistro.map(o=>o.id)).toEqual([3]);
  expect(johann.semanal).toBeNull();
  expect(johann.sinDato).toBe(1);
  expect(teddy.total).toBe(0);
  expect(informe(lunes,plan,cuentas).html).toContain('&lt;prueba&gt;');
});
it('exige el rol de administrador además de la cuenta de gerencia',()=>{
  expect(destinatarios(cuentas.map(c=>({...c,admin:c.id!==1}))).map(c=>c.id)).toEqual([2]);
});
it('envía por separado a los dos gerentes solo los lunes de Lima',async()=>{
  vi.stubEnv('RECORDATORIOS_EQUIPO','1,2,3,4').stubEnv('RESEND_API_KEY','mock').stubEnv('CORREO_REMITENTE','test@blackbeltcorp.com');
  const fetch=vi.fn().mockResolvedValue({ok:true,json:async()=>({id:'mock'})});
  vi.stubGlobal('fetch',fetch);
  expect(esLunes('2027-01-04')).toBe(true);
  await informeGerencial('2026-12-20');
  expect(fetch).not.toHaveBeenCalled();
  // El informe sale para ambos aunque falle Finanzas; el fallo se notifica después de enviarlo.
  vi.spyOn(console,'error').mockImplementation(()=>{});
  await expect(informeGerencial(lunes)).rejects.toThrow('Envíos pendientes');
  expect(JSON.parse(fetch.mock.calls[0][1].body).text).toContain('No se pudieron leer las finanzas');
  expect(fetch.mock.calls.map(c=>JSON.parse(c[1].body).to)).toEqual([['0@example.org'],['1@example.org']]);
  expect(fetch.mock.calls[0][1].headers['Idempotency-Key']).not.toBe(fetch.mock.calls[1][1].headers['Idempotency-Key']);
});
it('muestra las cuatro cuentas aunque no existan objetivos',()=>{
  const mail=informe(lunes,[],cuentas);
  expect(mail.subject).toContain('14/12/2026 al 20/12/2026');
  expect(mail.text.match(/Falta definir objetivos/g)).toHaveLength(4);
  expect(mail.text).not.toContain('0 %');
});
