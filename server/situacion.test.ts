import { expect, it } from 'vitest';
import type { Datos } from '../src/features/procesos/domain/indicadores';
import { procesosUnicos } from '../src/features/procesos/areas/estructura';
import { alerta, informe } from './informe';
import { dinero, medir, mesInformado, situacion, sinSemana, type Fuente, type Movimiento } from './situacion';

const vacio:Datos={contactos:[],casos:[],partes:[],entregas:[],encuestas:[],muestreos:[],no_conformidades:[],reclamos:[],acuerdos:[],metas:[],mediciones:[],plan:[]};
let n=0;
const mov=(movement_date:string,amount:number,tipo:'INGRESO'|'COSTO'='COSTO',mas:Partial<Movimiento>={}):Movimiento=>({id:++n,movement_date,amount,area_id:1,detail:'Concepto '+n,
  record_type:`${tipo}_RECONOCIDO`,status:'VALIDADO',mes:movement_date.slice(0,7),control:'OK',creado:movement_date,deProcesos:false,observacion:null,...mas});
const completas=procesosUnicos.map(p=>({id:p.id,semana:'2026-12-14'}));
const base=(movimientos:Movimiento[],mas:Partial<Fuente>={}):Fuente=>({movimientos,presupuestos:[],areas:[{id:1,code:'MKT'},{id:2,code:'DIR'}],procesos:vacio,semanas:completas,acuerdos:[],reclamos:[],...mas});
const claves=(hoy:string,f:Fuente,critico=true)=>situacion(hoy,f).asuntos.filter(a=>a.critico===critico).map(a=>a.clave);
const HOY='2026-12-22';

it('compara el mes con los mismos días del anterior y deja fuera los borradores',()=>{
  const d=dinero(HOY,base([mov('2026-12-20',1000,'INGRESO'),mov('2026-12-21',0.1),mov('2026-12-21',0.2),mov('2026-12-21',500,'COSTO',{status:'BORRADOR'}),
    mov('2026-11-22',800,'INGRESO'),mov('2026-11-23',9999,'INGRESO'),mov('2026-12-30',700)]));
  expect(d).toMatchObject({mes:'2026-12',cerrado:false,ingresos:1000,egresos:0.3,ganancia:999.7,antes:{ingresos:800},ultimo:'2026-12-21',atraso:1});
  expect(d.areas.reduce((s,a)=>s+a.costo,0)).toBeCloseTo(d.egresos);
});
it('en la primera semana informa el cierre del mes anterior, también al cambiar de año',()=>{
  expect(mesInformado('2027-01-04')).toBe('2026-12'); expect(mesInformado('2027-01-08')).toBe('2027-01');
  expect(dinero('2027-01-04',base([mov('2026-12-31',50,'INGRESO')]))).toMatchObject({mes:'2026-12',cerrado:true,ingresos:50});
});
it('avisa del presupuesto cuando se agota y solo es crítico al superarlo',()=>{
  const con=(gasto:number)=>base([mov('2026-12-20',9000,'INGRESO'),mov('2026-12-21',gasto)],{presupuestos:[{month:'2026-12',area_id:1,cost_target:1000}]});
  expect(claves(HOY,con(1001))).toEqual(['pre-Marketing y ventas-2026-12-superado']);
  expect(claves(HOY,con(1000))).toEqual([]); expect(claves(HOY,con(1000),false)).toEqual(['pre-Marketing y ventas-2026-12']);
  expect(claves(HOY,con(849),false)).toEqual([]);
});
it('si faltan registros lo dice y no anuncia una pérdida que puede no existir',()=>{
  expect(claves(HOY,base([mov('2026-12-02',300)]))).toEqual(['sinmov-2026-12-02']);
  expect(claves(HOY,base([mov('2026-12-20',300)]))).toEqual(['perdida-2026-12']);
  expect(claves('2026-12-10',base([mov('2026-12-09',300)]))).toEqual([]);
});
it('un gasto por validar es crítico solo si espera más de una semana; el observado espera a otra persona',()=>{
  const con=(creado:string,observacion:string|null=null)=>base([mov('2026-12-21',9000,'INGRESO'),mov('2026-12-10',80,'COSTO',{id:77,status:'BORRADOR',deProcesos:true,creado,observacion})]);
  expect(claves(HOY,con('2026-12-14'))).toEqual(['validar-77']); expect(claves(HOY,con('2026-12-15'))).toEqual([]);
  expect(claves(HOY,con('2026-12-15'),false)).toEqual(['validar-77']); expect(claves(HOY,con('2026-12-01','Falta recibo'),false)).toEqual([]);
});
it('un indicador en rojo es crítico con meta aprobada; con meta provisional solo se informa',()=>{
  const ind=(estado:string)=>base([mov('2026-12-21',1,'INGRESO')],{procesos:{...vacio,metas:[{indicador:'S.01.I02',verde:90,amarillo:70,sentido:'mayor',estado}],mediciones:[{indicador:'S.01.I02',periodo:'2026-12',valor:40},{indicador:'S.01.I02',periodo:'2026-11',valor:80}]}});
  expect(claves(HOY,ind('aprobada'))).toEqual(['ind-S.01.I02-2026-12']); expect(claves(HOY,ind('provisional'))).toEqual([]); expect(claves(HOY,ind('provisional'),false)).toEqual(['ind-S.01.I02-2026-12']);
  expect(medir(HOY,ind('aprobada').procesos).find(i=>i.cod==='S.01.I02')).toMatchObject({mes:'2026-12',previo:80});
  expect(claves('2026-12-04',ind('aprobada'))).toEqual([]); // la primera semana se mira noviembre: 80, en riesgo
});
it('un conteo a medio mes no se juzga hasta el cierre',()=>{
  const procesos={...vacio,metas:[{indicador:'E.03.I01',verde:30,amarillo:20,sentido:'mayor',estado:'aprobada'}],
    contactos:[{id:1,canal:'facebook',nombre:'A',fecha_contacto:'2026-12-10T15:00:00Z',resultado:'en_seguimiento'}]};
  expect(medir(HOY,procesos).find(i=>i.cod==='E.03.I01')!.mes).toBe('2026-11');
});
it('señala reclamos vencidos y semanas sin registrar por persona',()=>{
  const f=base([mov('2026-12-21',1,'INGRESO')],{semanas:completas.slice(1),reclamos:[{id:4,texto:'Entrega tardía',limite:'2026-12-20',responsable:'Teddy'},{id:5,texto:'x',limite:HOY,responsable:null}]});
  expect(claves(HOY,f)).toEqual(['reclamo-4']); expect(claves(HOY,f,false)).toEqual(['semana']);
  expect([...sinSemana(HOY,f.semanas).values()].flat()).toHaveLength(1);
});
it('el informe muestra el dinero y las decisiones; la alerta, solo lo nuevo; ambos escapan el contenido',()=>{
  const f=base([mov('2026-12-21',300)],{reclamos:[{id:4,texto:'<script>x</script>',limite:'2026-12-20',responsable:null}]}), s=situacion(HOY,f);
  const m=informe('2026-12-21',[],[],s);
  expect(m.text).toContain('Pérdida · S/ 300.00'); expect(m.subject).toContain('2 por atender'); expect(m.text).toContain('[CRÍTICO]');
  const a=alerta('Henry Torres',s.asuntos.filter(x=>x.critico).slice(0,1),1);
  expect(a.text).toContain('sigue abierto 1'); expect(m.html+a.html).not.toContain('<script>');
  expect(a.subject).not.toMatch(/S\/ \d/);
});
