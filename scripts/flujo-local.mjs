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
async function medir(name,a,b){
 await clic(name,p.locator('aside').filter({hasText:'Revise sus indicadores'}));
 await llenar('mediciones',{numerador:a,denominador:b});
 console.log(name,await p.inputValue('#mediciones-valor'));
 await guardar();
}
const perfil=async nombre=>{
 const selector=p.getByLabel('Probar como');
 const opcion=selector.locator('option').filter({hasText:nombre});
 await selector.selectOption(await opcion.getAttribute('value'));
 await p.getByRole('heading',{name:new RegExp(nombre+',')}).waitFor();
 console.log(nombre);
};
const asignar=async nombre=>{
 const campo=p.locator('[role=dialog] select:not([id])').last();
 const op=campo.locator('option').filter({hasText:nombre}).first();
 await campo.selectOption(await op.getAttribute('value'))
};
try{
 await p.clock.setFixedTime(new Date('2026-12-15T15:00:00Z'));
 await p.goto('http://localhost:5173/procesos',{timeout:25000});
 await clic(/DEMO - Henry/);
 await p.getByText(/Demo local · Sin conexión/).first().waitFor();
 await clic('Caso');await llenar('casos',{codigo:'INV-024',cliente:'Proyecto Horizonte',fecha_contrato:'2026-12-10',fecha_inicio:'2026-12-11'});
 await p.selectOption('#casos-responsable','Teddy');await asignar('Teddy');await guardar();
 assert.match(await p.getByRole('region',{name:'Resultados mensuales de la organización'}).innerText(),/7 de 16 objetivos cumplidos/);
 await perfil('Johann');
 await clic('Reunión');await llenar('reuniones',{asistentes:'Henry, Johann, Teddy y Jeferson',notas:'Verificar la campaña de diciembre'});await guardar();
 await clic(/Añadir acuerdo a esta/);
 await llenar('acuerdos',{descripcion:'Validar contratos de anuncios',fecha_limite:'2026-12-15'});await asignar('Jeferson');await guardar();
 await medir(/Expedientes completos/,'9','10');
 await perfil('Teddy');
 const caso=p.locator('strong').filter({hasText:'INV-024'}).first().locator('../..');
 await clic('Añadir parte',caso);await llenar('partes',{nombre:'Marco teórico',fecha_comprometida:'2026-12-16'});await guardar();
 await clic('Entregar',caso);await llenar('entregas',{fecha_envio:'2026-12-15'});await guardar();
 await clic('Registrar respuesta',caso);await p.selectOption('#entregas-resultado','con_observaciones');await llenar('entregas',{observaciones:'Falta una referencia'});await guardar();
 await clic('Enviar corrección',caso);await llenar('entregas',{fecha_envio:'2026-12-15',fecha_comprometida:'2026-12-16'});await p.selectOption('#entregas-resultado','aceptada');await guardar();
 await clic('Actividad de alianzas');await llenar('seguimiento',{titulo:'Revisión del aliado Norte',fecha_limite:'2026-12-19',avance_pct:'75'});await guardar();
 await medir(/Conformidad de trabajos/,'9','10');
 await perfil('Jeferson');
 await clic('Contacto');await llenar('contactos',{nombre:'Consulta Horizonte',fecha_contacto:'2026-12-10T10:00'});await guardar();
 await clic(/Consulta Horizonte/);await llenar('contactos',{fecha_respuesta:'2026-12-10T10:10',fecha_meet:'2026-12-10'});await p.check('#contactos-meet_realizado');await p.selectOption('#contactos-resultado','contratado');await guardar();
 await clic('Actividad de marca y marketing');await llenar('seguimiento',{titulo:'Conciliar anuncios de diciembre',fecha_limite:'2026-12-16',avance_pct:'100'});await guardar();
 await medir(/Costo de captación/,'600','4');
 await clic('Pendientes');
 await clic('Actualizar',p.locator('li').filter({hasText:'Validar contratos de anuncios'}));await llenar('acuerdos',{fecha_cumplido:'2026-12-15'});await guardar();
 await perfil('Henry');await clic('Equipo');

 const ficha=nombre=>p.locator('details').filter({has:p.locator('summary strong').filter({hasText:nombre})}).first()
 for(const [nom,indicador,resultado,estado] of [
 ['Henry','Cumplimiento de objetivos','43.8 %','Fuera de meta'],
 ['Johann','Expedientes completos','90 %','En meta'],
 ['Teddy','Conformidad de trabajos con aliados','90 %','En meta'],
 ['Jeferson','Costo de captación por Ads','S/ 150','Fuera de meta']]){
 const area=ficha(nom)
 await area.locator('summary').first().click()
 if(nom==='Henry') await area.getByText(/Resultados automáticos/).click();
 const fila=area.locator('strong').filter({hasText:indicador}).first().locator('../..')
 const texto=await fila.innerText()
 console.log(nom,texto)
 assert(texto.includes(resultado)&&texto.includes(estado))
 }
 assert.equal(await p.getByText('Admin General',{exact:true}).count(),0)
 await clic('Asignar corrección',ficha('Jeferson'))
 await llenar('seguimiento',{causa:'El gasto por contrato superó el límite',titulo:'Ajustar el presupuesto de anuncios',fecha_limite:'2026-12-18'})
 await guardar()
 await perfil('Jeferson');await clic('Pendientes')
 await clic('Actualizar',p.locator('li').filter({hasText:'Ajustar el presupuesto de anuncios'}))
 await llenar('seguimiento',{avance_pct:'50',evidencia:'Informe de campañas · diciembre'})
 await guardar()
 await perfil('Henry')
 await clic('Equipo')
 await ficha('Jeferson').locator('summary').first().click()
 assert((await ficha('Jeferson').innerText()).includes('Ajustar el presupuesto de anuncios · 50 %'))
 await clic('Revisión mensual')
 await p.locator('textarea').last().fill('Revisar el costo por contrato con Jeferson el 18 de diciembre. Verificar el plan de objetivos.')
 await clic('Guardar acta')
 await p.getByText(/Solo lectura/).first().waitFor()
 assert((await p.innerText('body')).includes('Revisar el costo por contrato con Jeferson'));
 assert.deepEqual(errores,[]);
 console.log('Cierre verificado');
} catch(e){console.error(e.message.slice(0,1600),(await p.innerText('body')).slice(-530));process.exitCode=1}finally{await browser.close()}
