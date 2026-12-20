import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const browser=await chromium.launch({channel:'chrome'});
const ancho=Number(process.env.ANCHO||1400);
const p=await browser.newPage({locale:'es-PE',timezoneId:'America/Lima',viewport:{width:ancho,height:940}});
const errores=[];
p.on('pageerror',e=>errores.push(e.message));
p.on('request',r=>{if(!['localhost','fonts.googleapis.com','fonts.gstatic.com'].includes(new URL(r.url()).hostname)&&!r.url().startsWith('data:'))errores.push(r.url().slice(0,50))});
p.setDefaultTimeout(4000);
const boton=nombre=>p.getByRole('button',{name:nombre,exact:typeof nombre==='string'}).first();
const clic=async nombre=>{await boton(nombre).click()};
const escoger=async (label,v)=>p.getByLabel(label,{exact:true}).selectOption(v);
const panel=p.locator('.bb-areas');
const texto=()=>panel.innerText();
const cabe=async()=>assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Desborde horizontal');
async function perfil(n){
 const sel=p.getByLabel('Probar como');
 await sel.selectOption(await sel.locator('option').filter({hasText:n}).getAttribute('value'));
 await p.waitForTimeout(250);
 await panel.waitFor();
}
try{
 await p.clock.setFixedTime(new Date('2026-12-19T15:00:00Z'));
 await p.goto('http://localhost:5173/procesos?simulacion=cierre&vista=areas',{timeout:25000});
 await p.waitForTimeout(700);
 if(await boton(/DEMO - Henry/).isVisible())await clic(/DEMO - Henry/);
 await panel.waitFor();await cabe();
 assert.equal(await panel.locator('.tarjeta').count(),21);
 assert.match(await texto(),/10,583.40/);
 await escoger('Mes de seguimiento','2026-11');
 assert.doesNotMatch(await texto(),/10,583.40/);
 await escoger('Mes de seguimiento','2026-12');
 await clic('Comparar');await escoger('Costo a comparar','contable');
 assert.equal(await panel.locator('.grafico').count(),21);
 await clic('Áreas');
 let contador=0;
 for(const option of await p.locator('[aria-label="Filtrar por área"] option').evaluateAll(xs=>xs.slice(1).map(x=>x.value))){
   await escoger('Filtrar por área',option);
   const ps=panel.locator('.panel button.renglon');
   const count=await ps.count();assert(count>0,option);
   for(let i=0;i<count;i++){
     await ps.nth(i).click(); await panel.getByText('Indicadores de calidad').waitFor(); contador++;
     assert.doesNotMatch(await texto(),/NaN|Infinity|undefined/);
     await cabe();await panel.locator('button.enlace').filter({has:p.locator('svg')}).first().click();
   }
 }
 console.log(contador,'asignaciones en 21 áreas');
 await clic('Reuniones');await clic('Programar reunión');
 const d=p.getByRole('dialog');await d.locator('[name=asunto]').fill('Coordinación local de Marketing');
 await d.locator('[name=area]').selectOption('MKT');
 await d.locator('[name=hora]').fill('16:15');await d.getByLabel('Jeferson').check();await clic('Guardar reunión');
 await d.waitFor({state:'hidden'});await escoger('Filtrar por área','MKT');assert.match(await texto(),/Coordinación local/);
 for (const [n,area] of [['Johann','ADM'],['Henry','DIR'],['Teddy','DIR'],['Jeferson','MKT']]){
   await perfil(n);
   if(n==='Teddy'||n==='Jeferson'){
    assert.equal(await panel.getByText('Comparar',{exact:true}).count(),0);
    await clic('Reuniones');assert.equal((await texto()).includes('Coordinación local'),n==='Jeferson');
    assert.equal(await boton('Programar reunión').count(),0);
   }
   await clic('Mi semana');await escoger('Filtrar por área',area);
   await panel.locator('.renglon').first().click();
   await escoger('Semana de registro','2026-12-07');
   await escoger('Semana de registro','2026-12-14');
   const f=p.locator('.formulario');
   await f.locator('[name=horas]').fill('8');await f.locator('[name=cantidad]').fill('4');
   await f.locator('[name=actividad]').first().check();
   if(!await f.locator('[name=gasto]').isVisible()) await f.locator('summary').click();
   await f.locator('[name=gasto]').fill('25');await f.locator('[name=nota]').fill('Control de '+n);
   await f.locator('[type=submit]').click();await p.getByRole('status').filter({hasText:'Semana guardada'}).waitFor();
   await f.locator('[name=horas]').fill('7');await clic('Actualizar semana');await clic('Ver actividades');await cabe();
   assert.equal(await panel.locator('article').filter({hasText:'Control de '+n}).count(),1);
   if(n==='Teddy'||n==='Jeferson')assert.doesNotMatch(await texto(),/Control de Henry|Control de Johann|Costo validado/);
   console.log(n,'registro y corrección verificados');
 }
 await perfil('Henry');await clic('Actividades');
 assert.equal(await panel.locator('article').filter({hasText:'Control de'}).count(),4);
 await escoger('Filtrar por área','MKT');await escoger('Responsable de actividad','Jeferson');
 await escoger('Semana de actividad','2026-12-14');await escoger('Proceso de actividad','E.03');
 assert.equal(await panel.locator('article').count(),1);
 assert.match(await texto(),/200.00 estimados/);
 await clic('Áreas');await escoger('Filtrar por área','MKT');
 await panel.locator('summary').first().click();
 assert((await panel.locator('.fuente .renglon').count())>0);
 await clic('Actualizar desde Finanzas');
 await clic('Panel anterior');await clic('Áreas y costos');await panel.waitFor();
 assert.deepEqual(errores,[]);
 console.log(ancho,'permisos, agenda, costos, filtros y navegación verificados');
} catch(e){console.log((await p.locator('body').innerText()).slice(-500));throw e}finally{await browser.close()}
