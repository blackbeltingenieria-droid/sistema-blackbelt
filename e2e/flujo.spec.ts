// Flujo por pasos: contrato, partes, reportes por entrega y respuesta; en marketing, consulta y campaña.
import { expect, test, type Page } from '@playwright/test';
const URL = 'http://127.0.0.1:5179';
test.beforeEach(async ({ page }) => { await page.goto(URL); await page.evaluate(() => { localStorage.clear(); localStorage.setItem('bb.demo.escenario', '"marcha"'); }); });
const entrar = async (page: Page, id: number) => { await page.evaluate((i) => localStorage.setItem('bb.session.userId', String(i)), id); await page.goto(URL + '/procesos?vista=flujo'); await expect(page.getByRole('heading', { name: '¿Qué paso sigue?' })).toBeVisible(); expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0); };
const guardar = (page: Page, boton: string) => page.getByRole('dialog').getByRole('button', { name: boton, exact: true }).click();

test('un proyecto recorre contrato, partes, reportes, entrega y corrección en orden', async ({ page }) => {
  test.setTimeout(60_000); const fallas: string[] = []; page.on('pageerror', (e) => fallas.push(e.message));
  const ficha = page.getByRole('listitem', { name: 'Cliente nuevo', exact: true }); const boton = (n: string) => ficha.getByRole('button', { name: n, exact: true });
  await entrar(page, 9020); await expect(ficha).toContainText('Lo completa Gerencia'); await expect(ficha.getByRole('button')).toHaveCount(0);
  await entrar(page, 9019); await boton('Registrar contrato').click(); await page.getByLabel(/Firmado, con cotización/).check(); await guardar(page, 'Contrato listo');
  await entrar(page, 9020); await page.getByRole('button', { name: /2\. Partes/ }).click(); await boton('Agregar parte').click(); await page.getByLabel('Parte 1').fill('Planteamiento'); await page.getByLabel('Fecha prometida').fill(await page.evaluate(() => { const d = new Date(); d.setDate(d.getDate() + 5); return d.toLocaleDateString('en-CA'); })); await guardar(page, 'Guardar parte');
  const abrir = async (n: string) => { const todos = page.getByRole('button', { name: /^Ver los/ }); if (await todos.count()) await todos.click(); await boton(n).click(); };
  await page.reload(); await abrir('Revisar documento'); await page.getByLabel(/Contenido, citas/).check(); await guardar(page, 'Revisión lista');
  const reportes = async (n: string, sim: string, ia: string) => { await abrir(n); await page.getByLabel(/Similitud, Turnitin/).fill(sim); await page.getByLabel(/IA, JustDone/).fill(ia); await page.getByLabel(/Guardé los dos/).check(); await guardar(page, 'Guardar reportes'); };
  await reportes('Anotar similitud e IA', '34', '12'); await expect(ficha).toContainText('Similitud 34 %'); await expect(boton('Registrar entrega')).toHaveCount(0);
  await reportes('Medir otra vez', '11', '6'); await abrir('Registrar entrega'); await guardar(page, 'Registrar entrega');
  await abrir('Anotar respuesta'); await page.getByLabel(/Qué pidió cambiar/).fill('Ajustar los objetivos'); await guardar(page, 'Pidió cambios');
  await expect(ficha).toContainText('corrección 1'); await expect(boton('Revisar documento')).toBeVisible(); expect(fallas).toEqual([]);
});
test('una consulta y una campaña avanzan paso a paso; solo Gerencia aprueba', async ({ page }) => {
  await entrar(page, 9021); await expect(page.getByRole('button', { name: 'Investigación', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Nueva consulta' }).click(); await page.getByLabel('Nombre').fill('Consulta de prueba'); await guardar(page, 'Guardar consulta');
  const c = page.getByRole('listitem', { name: 'Consulta de prueba' }); await c.getByRole('button', { name: 'Anotar respuesta' }).click(); await guardar(page, 'Ya se respondió'); await c.getByRole('button', { name: 'Anotar reunión' }).click(); await page.getByLabel('¿Qué necesita?').fill('Asesoría de tesis'); await guardar(page, 'Reunión realizada');
  await c.getByRole('button', { name: 'Anotar resultado' }).click(); await guardar(page, 'Contrató'); await expect(c).toHaveCount(0);
  await page.getByRole('button', { name: 'Campañas', exact: true }).click(); const m = page.getByRole('listitem', { name: 'Plan de tesis en enero' }); await expect(m).toContainText('La aprueba Gerencia');
  await entrar(page, 9001); await page.getByRole('button', { name: 'Nuevo proyecto' }).click(); await expect(page.getByLabel('Consulta que contrató').locator('option', { hasText: 'Consulta de prueba' })).toHaveCount(1); await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Campañas', exact: true }).click(); await m.getByRole('button', { name: 'Revisar y aprobar' }).click(); await guardar(page, 'Aprobar'); await expect(m.getByRole('button', { name: 'Anotar publicación' })).toBeVisible();
});
