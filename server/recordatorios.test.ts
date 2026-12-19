import {afterEach,expect,it,vi} from 'vitest';
import { agrupar, enviar, equipo } from './recordatorios';
import { ejemplo,plantilla } from './correo';
import handler from '../api/recordatorios';
import type {Objetivo} from '../src/features/procesos/domain/objetivos';

const meta:Objetivo={id:1,nombre:'Plan',indicador:'Fichas',unidad:'fichas',responsable:2,proceso:'E.01',frecuencia:'Semana',meta:5,menor:false,avances:[],inicio:'2026-12-14',fin:'2026-12-20'};
afterEach(()=>{vi.unstubAllGlobals();vi.unstubAllEnvs();});
it('agrupa por cuenta y excluye metas alcanzadas y plazos distantes',()=>{
  const avance={valor:5,nota:'',autor:'',fecha:meta.fin};
  const grupos=agrupar('2026-12-19',[meta,{...meta,responsable:1,avances:[avance]},{...meta,fin:'2026-12-31'}],
    [{responsable:3,titulo:'Informe',detalle:'Acuerdo',limite:'2026-12-18'}]);
  expect([...grupos.keys()]).toEqual([2,3]);
  expect(grupos.get(2)).toHaveLength(1);
  expect(grupos.get(3)?.[0].detalle).toContain('ayer');
  expect(agrupar('2026-12-31',[{...meta,frecuencia:'Mes',inicio:'2026-12-01',fin:'2026-12-31'},{...meta,avances:[avance]}],[]).size).toBe(0);
});
it('escapa contenido y señala las muestras',()=>{
  expect(plantilla('<x>','Plan','<script>',[]).html).not.toContain('<script>');
  expect(ejemplo(meta.fin).subject).toContain('PRUEBA');
});
it('solo admite un destinatario y exige la confirmación de Resend',async()=>{
  vi.stubEnv('RESEND_API_KEY','mock').stubEnv('CORREO_REMITENTE','prueba@blackbeltcorp.com');
  const fetch=vi.fn().mockResolvedValue({ok:false,status:429});
  vi.stubGlobal('fetch',fetch);
  await expect(enviar('a@test.com,b@test.com',ejemplo(meta.fin),'a')).rejects.toThrow();
  expect(fetch).not.toHaveBeenCalled();
  await expect(enviar('a@test.com',ejemplo(meta.fin),'a')).rejects.toThrow();
});
it('la prueba ignora destinatarios externos y la tarea requiere autorización',async()=>{
  vi.stubEnv('VERCEL_ENV','production').stubEnv('CRON_SECRET','mock').stubEnv('CORREO_PRUEBA','solo@example.org')
    .stubEnv('RESEND_API_KEY','mock').stubEnv('CORREO_REMITENTE','prueba@blackbeltcorp.com');
  const fetch=vi.fn().mockResolvedValue({ok:true,json:async()=>({id:'id'})});
  vi.stubGlobal('fetch',fetch);
  const res={setHeader:vi.fn(),end:vi.fn(),statusCode:0};
  await handler({method:'GET',headers:{}} as never,res as never);
  expect(res.statusCode).toBe(401);
  await handler({method:'POST',headers:{authorization:'Bearer mock'},body:{prueba:true,to:'otro@example.org'}} as never,res as never);
  expect(res.statusCode).toBe(200);
  expect(JSON.parse(fetch.mock.calls[0][1].body).to).toEqual(['solo@example.org']);
});

it('limita el resumen a las cuentas seleccionadas y descarta configuraciones inválidas',()=>{
  vi.stubEnv('RECORDATORIOS_EQUIPO','1,2,3,4');
  expect([...equipo()]).toEqual([1,2,3,4]);
  expect(equipo().has(5)).toBe(false);
  vi.stubEnv('RECORDATORIOS_EQUIPO','1,*');
  expect(equipo().size).toBe(0);
  vi.stubEnv('RECORDATORIOS_EQUIPO','');
  expect(equipo().size).toBe(0);
});
