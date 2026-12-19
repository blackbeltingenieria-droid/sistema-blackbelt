import { chromium } from 'playwright';

import assert from 'node:assert/strict';
const browser=await chromium.launch({ channel:'chrome' });
const p=await browser.newPage({locale:'es-PE',timezoneId:'America/Lima',viewport:{width:Number(process.env.ANCHO)||1280,height:840}});
const errores=[];
p.on('pageerror',e=>errores.push(e.message));
p.on('request',r=>{if(new URL(r.url()).hostname.endsWith('supabase.co')) errores.push('Conexión inesperada a Supabase')});
p.setDefaultTimeout(4000);
const boton=(name,base=p)=>base.getByRole('button',{name,exact:typeof name==='string'}).first();
const clic=async (name,base)=>{await boton(name,base).click();await p.waitForTimeout(120)};
const llenar=async(tabla,campos)=>{for (const [campo,valor] of Object.entries(campos)) await p.fill('#'+tabla+'-'+campo,valor)};
async function guardar(){
 await clic('Guardar');
 if(await p.getByRole('dialog').isVisible()) throw Error(await p.getByRole('alert').last().innerText());
}
const perfil=async nombre=>{
 const selector=p.getByLabel('Probar como');
 const opcion=selector.locator('option').filter({hasText:nombre});
 await selector.selectOption(await opcion.getAttribute('value'));
 await p.getByRole('heading',{name:new RegExp(nombre+',')}).waitFor();
 console.log(nombre);
};
const tarjeta = texto=>p.locator('article').filter({hasText:texto}).first();
const campo = nombre=>p.locator('[role=dialog] [name='+nombre+']');
try {
 await p.clock.setFixedTime(new Date('2026-12-16T15:00:00Z'));
 await p.goto('http://localhost:5173/procesos',{timeout:25000});
 await clic(/DEMO - Henry/);
 await clic('Objetivos');
 await clic('Mes');
 const inicial=await p.getByRole('region',{name:'Resultados mensuales de la organización'}).innerText();
 assert.match(inicial,/78[.,]6 %/);
 assert.match(inicial,/43[.,]8 %/);
 console.log(inicial);
 const equipo=p.getByRole('region',{name:'Avance por responsable'});
 for (const [periodo,datos] of [['Mes',[[94,3],[75,1],[85,2],[61,1]]],['Semana',[[85,2],[65,2],[45,1],[75,1]]]]) {
   await clic(periodo);
   for (const [i,persona] of ['Henry','Johann','Teddy','Jeferson'].entries()) {
     const [avance,cumplidos]=datos[i];
     const texto=await equipo.getByRole('button',{name:new RegExp('^'+persona)}).innerText();
     assert.ok(texto.includes(avance+' %') && texto.includes(cumplidos+' de 4'),texto);
     console.log(periodo,persona,avance,cumplidos);
   }
 }
 const informes=tarjeta('Revisar entregables de investigación');
 await clic('Mes');
 await clic('Solicitar actualización',informes);
 await campo('texto').fill('Revise los informes y adjunte evidencia.');
 await clic('Enviar a Teddy');
 await clic('Semana');
 for(const accion of ['Enviar recordatorio','Añadir comentario']){
   await clic(accion,informes);
   if(accion==='Añadir comentario') await campo('texto').fill('Priorice las revisiones urgentes.');
   await clic('Enviar a Teddy');
 }
 await perfil('Jeferson');
 assert.equal(await p.getByText(/Revise los informes/).count(),0);
 await perfil('Teddy');
 await clic('Pendientes');
 await clic(/3 avisos de objetivos/);
 await clic(/Revisar entregables.*Mes del/);
 assert.match(await informes.innerText(),/Actual · 18 informes/);
 await clic(/14.12.2026/,informes);
 await clic('Marcar como leído',informes);
 for(const [valor,esperado] of [['5',20],['4',19]]){
   await clic('Actualizar avance',informes);
   await campo('valor').fill(valor);
   await campo('nota').fill('Informe listo para revisión');
   await clic('Guardar avance');
   assert.ok((await informes.innerText()).includes(esperado+' de 30'));
 }
 assert.equal(await p.getByText('Mensajes para usted').count(),0);
 await perfil('Henry');
 await clic('Objetivos');
 await clic('Mes');
 assert.match(await informes.innerText(),/Atendido el/);
 assert.match(await informes.innerText(),/Actual · 19 informes/);
 await informes.getByText(/Ver evidencias/).click();
 assert.match(await informes.innerText(),/Informe listo para revisión/);
 console.log('Mensajes, evidencia y correcciones verificadas');
 await clic('Semana');
 await clic('Configurar procesos');
 await clic('Nuevo proceso');
 await campo('nombre').fill('Seguimiento de convenios');
 await campo('responsable').selectOption({label:'Teddy'});
 await clic('Guardar proceso');
 await clic('Crear objetivo',tarjeta('Seguimiento de convenios'));
 await campo('nombre').fill('Renovar convenios');
 await campo('indicador').fill('Convenios renovados');
 await campo('meta').fill('3');
 await clic('Guardar objetivo');
 await clic('Copiar a la semana siguiente',tarjeta('Renovar convenios'));
 await clic('Guardar objetivo');
 assert.match(await tarjeta('Renovar convenios').innerText(),/Programado/);
 await clic('Hoy');
 for(const [persona,titulo,total] of [['Johann','Cerrar observaciones','3'],['Teddy','Renovar convenios','3'],['Jeferson','Difundir la marca','4'],['Henry','Alinear al equipo','5']]){
   await perfil(persona);
   await clic('Objetivos');
   if(['Teddy','Jeferson'].includes(persona)){
     assert.equal(await boton('Configurar procesos').count(),0);
     assert.equal(await p.getByRole('region',{name:'Avance por responsable'}).count(),0);
     assert.equal(await tarjeta('Alinear al equipo').count(),0);
   }
   await clic(/^(Actualizar|Registrar) avance$/,tarjeta(titulo));
   await campo('valor').fill(total);
   await clic('Guardar avance');
   assert.ok((await tarjeta(titulo).innerText()).includes('Actual · '+total));
 }
 assert.match(await tarjeta('Renovar convenios').innerText(),/En meta/);
 assert.match(await tarjeta('Difundir la marca').innerText(),/Por alcanzar/);
 const resumen=p.getByRole('region',{name:'Avance por responsable'});
 await clic(/^Jeferson/,resumen);
 assert.match(await resumen.innerText(),/79 %/);
 assert.match(await resumen.innerText(),/1 de 4 objetivos cumplidos/);
 assert.equal(await tarjeta('Renovar convenios').count(),0);
 await clic('Ver todo el equipo');
 assert.match(await resumen.innerText(),/2 de 5 objetivos cumplidos/);
 await clic('Actualizar avance',tarjeta('Alinear al equipo'));
 await campo('valor').fill('9');
 await clic('Guardar avance');
 await clic('Mes');
 assert.match(await tarjeta('Alinear al equipo').innerText(),/Actual · 20 acuerdos/);
 await clic('Registrar');
 const balance=p.getByRole('region',{name:'Resultados mensuales de la organización'});
 for (const vista of ['Registrar','Equipo','Indicadores','Revisión mensual']) {
   await clic(vista);
   const texto=await balance.innerText();
   assert.match(texto,/8 de 16 objetivos cumplidos/);
   assert.match(texto,/50 %/);
   assert.match(texto,/Avance promedio/);
 }
 assert.equal(await boton(/^Cumplimiento de objetivos .*Editar/).count(),0);
 await clic('Objetivos');
 await clic('Nuevo objetivo');
 const dialogo=p.getByRole('dialog');
 const indicador=dialogo.getByRole('combobox',{name:'Indicador del proceso'});
 const proceso=dialogo.getByRole('combobox',{name:'Proceso',exact:true});
 await proceso.selectOption('E.01');
 const codigos=async()=>indicador.locator('option').evaluateAll(opts=>opts.map(o=>o.value));
 assert.deepEqual(await codigos(),['','E.01.I01','E.01.I02','E.01.I03','otro']);
 await indicador.selectOption('E.01.I01');
 assert.ok(await dialogo.getByLabel('Resultado que se contará').isVisible());
 await indicador.selectOption('E.01.I03');
 assert.equal(await campo('unidad').inputValue(),'%');
 assert.equal(await campo('meta').inputValue(),'100');
 assert.equal(await campo('responsable').locator('option:checked').innerText(),'Johann');
 await proceso.selectOption('E.03');
 assert.equal(await indicador.inputValue(),'');
 assert.deepEqual(await codigos(),['','E.03.I01','E.03.I02','otro']);
 await indicador.selectOption('E.03.I02');
 assert.equal(await campo('unidad').inputValue(),'S/');
 assert.equal(await campo('sentido').inputValue(),'max');
 await proceso.selectOption('E.01');
 await indicador.selectOption('E.01.I03');
 await campo('nombre').fill('Realizar las reuniones previstas');
 await clic('Guardar objetivo');
 assert.match(await tarjeta('Realizar las reuniones previstas').innerText(),/E.01.I03/);
 console.log('Catálogo por proceso y guardado verificados');
 assert.deepEqual(errores,[]);
 console.log('Seguimiento semanal, copia, permisos y cierre mensual 8/16 verificados');
} catch(e) {
 console.log((await p.locator('body').innerText()).slice(-950),errores);
 throw e;
} finally { await browser.close(); }
