// Escenario «Empresa en marcha» e historial total por área.
import { expect, test, type Page } from '@playwright/test';
const URL = 'http://127.0.0.1:5179';
test.beforeEach(async ({ page }) => { await page.goto(URL); await page.evaluate(() => { localStorage.clear(); localStorage.setItem('bb.demo.escenario', '"marcha"'); }); });
const entrar = async (page: Page, id: number, ruta: string) => { await page.evaluate((i) => localStorage.setItem('bb.session.userId', String(i)), id); await page.goto(URL + ruta); await expect(page.getByRole('heading', { level: 1 })).toBeVisible(); };

test('Henry ve cómo ha ido cada área, su detalle y abre un mes', async ({ page }) => {
  const fallas: string[] = []; page.on('pageerror', (e) => fallas.push(e.message));
  await entrar(page, 9001, '/procesos'); await page.getByRole('button', { name: 'Historial', exact: true }).click();
  const area = page.getByRole('article', { name: 'Marketing y ventas' }); await expect(page.getByRole('article')).toHaveCount(4);
  await expect(area.getByText(/Mejoró de \d+ a \d+ %/)).toBeVisible(); await expect(area.getByRole('group').getByRole('button')).toHaveCount(5);
  await page.getByRole('button', { name: 'Costo', exact: true }).click(); await expect(area.getByRole('group').getByRole('button').first()).toHaveAccessibleName(/S\/ [\d,.]+/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  await area.getByRole('button', { name: 'Ver detalle de Marketing y ventas' }).click(); await expect(page.getByRole('heading', { name: 'Qué se logró' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  await page.getByRole('region', { name: 'Mes a mes' }).getByRole('button').first().click(); await expect(page.getByRole('heading', { name: 'Marketing y ventas' })).toBeVisible();
  await expect(page.locator('main')).not.toContainText(/NaN|undefined|Infinity/); expect(fallas).toEqual([]);
});
test('Un responsable no ve el historial de todas las áreas', async ({ page }) => {
  await entrar(page, 9021, '/procesos?vista=historial'); await expect(page.getByRole('button', { name: 'Historial', exact: true })).toHaveCount(0); await expect(page.getByText('¿Cómo ha ido cada área?')).toHaveCount(0);
});
test('La empresa en marcha abre completa en cada módulo', async ({ page }) => {
  test.setTimeout(90_000);
  for (const [id, ruta] of [[9001, 'inicio'], [9001, 'dashboard'], [9001, 'movements'], [9001, 'budgets'], [9001, 'results-cash'], [9001, 'procesos'], [9001, 'investigacion'], [9001, 'reuniones'], [9001, 'kanban'], [9001, 'labor'], [9001, 'colaboradores'], [9020, 'inicio'], [9021, 'inicio']] as const) {
    await entrar(page, id, `/${ruta}`); await expect(page.locator('main')).not.toContainText(/NaN|undefined|Infinity/);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), ruta).toBeLessThanOrEqual(0);
  }
  await expect(page.getByLabel('Ver como').locator('option')).toHaveCount(4);
});
