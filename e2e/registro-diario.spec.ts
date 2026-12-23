// Registro diario: Jeferson anota su día y Henry lo verifica en cualquier fecha.
import { expect, test, type Page } from '@playwright/test';
const URL = 'http://127.0.0.1:5179';
test.beforeEach(async ({ page }) => { await page.goto(URL); await page.evaluate(() => { localStorage.clear(); localStorage.setItem('bb.demo.escenario', '"marcha"'); }); });
const entrar = async (page: Page, id: number, ruta: string) => { await page.evaluate((i) => localStorage.setItem('bb.session.userId', String(i)), id); await page.goto(URL + ruta); await expect(page.getByRole('heading', { level: 1 })).toBeVisible(); };
const sinDesborde = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);

test('Jeferson corrige el lunes de la semana pasada y Henry ve ese día, su nota y las horas', async ({ page }) => {
  const fallas: string[] = []; page.on('pageerror', (e) => fallas.push(e.message));
  await entrar(page, 9021, '/procesos?vista=areas'); await sinDesborde(page); await page.getByRole('button', { name: 'Semana anterior' }).click();
  const lunes = page.getByRole('group', { name: 'Día de registro' }).getByRole('button').first(); const nombre = (await lunes.getAttribute('aria-label'))!.split(':')[0]; await lunes.click();
  await page.getByRole('group', { name: 'Elegir proceso' }).getByRole('button', { name: /Marketing/ }).click();
  await page.getByLabel('Horas trabajadas').fill('3.5'); await page.getByLabel('Publicaciones', { exact: false }).first().fill('2'); await page.getByLabel('Nota o enlace').fill('Video de prueba');
  await page.getByRole('button', { name: /Guardar día|Corregir día/ }).click(); await expect(page.getByText('Día guardado.')).toBeVisible();
  await page.getByRole('button', { name: 'Ver mis días' }).click(); await expect(page.getByRole('group', { name: /^Días de/ })).toHaveCount(1);
  await entrar(page, 9001, '/procesos?vista=actividades'); await expect(page.getByRole('group', { name: /^Días de/ })).toHaveCount(4); await sinDesborde(page);
  const [, n] = nombre.match(/(\d+)/)!; const f = new Date(); f.setDate(f.getDate() - ((f.getDay() + 6) % 7) - 7); expect(f.getDate()).toBe(Number(n));
  await page.getByLabel('Ir a una fecha').fill(`${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, '0')}-${n.padStart(2, '0')}`);
  const el = page.getByRole('article', { name: 'Jeferson' }); await expect(el).toContainText('Video de prueba'); await expect(el).toContainText('3.5 h'); await expect(el).toContainText('Publicaciones realizadas: 2');
  await expect(page.locator('main')).not.toContainText(/NaN|undefined|Infinity/); expect(fallas).toEqual([]);
});
test('un día sin trabajo deja de estar pendiente y no se aceptan más de 24 horas', async ({ page }) => {
  await page.evaluate(() => localStorage.setItem('bb.demo.semanas.' + new Date().toISOString().slice(0, 7), '[]'));
  await entrar(page, 9021, '/procesos?vista=areas'); const hoy = page.getByRole('group', { name: 'Día de registro' }).locator('[aria-pressed=true]');
  if (await page.getByRole('button', { name: 'No trabajé este día' }).count()) { await page.getByRole('button', { name: 'No trabajé este día' }).click(); await expect(hoy).toHaveAccessibleName(/No trabajó/); await page.getByRole('button', { name: 'Sí trabajé este día' }).click(); }
  await page.getByLabel('Horas trabajadas').fill('20'); await page.getByLabel('Publicaciones', { exact: false }).first().fill('0'); await page.getByRole('button', { name: /Guardar día|Corregir día/ }).click(); await expect(page.getByText('Día guardado.')).toBeVisible();
  await page.getByRole('group', { name: 'Elegir proceso' }).getByRole('button', { name: /Comercial/ }).click();
  await page.getByLabel('Horas trabajadas').fill('10'); await page.getByLabel('Ventas', { exact: false }).first().fill('0'); await page.getByRole('button', { name: /Guardar día|Corregir día/ }).click(); await expect(page.getByRole('alert')).toContainText('24');
});
