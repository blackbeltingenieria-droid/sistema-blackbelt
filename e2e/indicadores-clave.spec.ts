// Indicadores clave de Investigación y Desarrollo: cada persona ve los suyos; Henry y Johann, los trece.
import { expect, test, type Page } from '@playwright/test';
const URL = 'http://127.0.0.1:5179';
test.beforeEach(async ({ page }) => { await page.goto(URL); await page.evaluate(() => { localStorage.clear(); localStorage.setItem('bb.demo.escenario', '"marcha"'); }); });
const entrar = async (page: Page, id: number, ruta: string) => { await page.evaluate((i) => localStorage.setItem('bb.session.userId', String(i)), id); await page.goto(URL + ruta); await expect(page.getByRole('region', { name: 'Resumen' })).toBeVisible(); };
const sinDesborde = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);

test('Henry y Johann ven los trece indicadores, filtran por persona y consultan lo demás aparte', async ({ page }) => {
  const fallas: string[] = []; page.on('pageerror', (e) => fallas.push(e.message));
  for (const id of [9001, 9019]) {
    await entrar(page, id, '/procesos?vista=indicadores'); await expect(page.getByRole('article')).toHaveCount(13); await sinDesborde(page);
    await expect(page.getByRole('article').getByText(/Sin datos|Con registro/)).toHaveCount(0);
  }
  await page.getByText('Ver 17 de apoyo').click(); await page.getByText('Ver 5 en pausa').click(); await expect(page.getByText('Cursos y programas')).toBeVisible(); await sinDesborde(page);
  await page.getByRole('button', { name: 'Teddy', exact: true }).click(); await expect(page.getByRole('article')).toHaveCount(4);
  await expect(page.locator('main')).not.toContainText(/NaN|undefined|Infinity/); expect(fallas).toEqual([]);
});
for (const [nombre, id, titulo, cuantos] of [['Teddy', 9020, 'Investigar y entregar', 4], ['Jeferson', 9021, 'Conseguir clientes', 3]] as const)
  test(`${nombre} ve solo sus indicadores, con dato y meta, y ninguno de ganancia`, async ({ page }) => {
    await entrar(page, id, '/procesos?vista=indicadores'); await expect(page.getByRole('region', { name: titulo })).toBeVisible(); await expect(page.getByRole('article')).toHaveCount(cuantos);
    await expect(page.getByRole('article').getByText(/Sin datos|Meta por definir/)).toHaveCount(0); await expect(page.locator('main')).not.toContainText(/Cobrar y ganar|en pausa/i); await sinDesborde(page);
  });
test('Henry ya no ve como faltante una línea en pausa', async ({ page }) => {
  await page.evaluate(() => localStorage.setItem('bb.session.userId', '9001')); await page.goto(URL + '/procesos?vista=historial');
  await page.getByRole('button', { name: 'Ver detalle de Investigación y proyectos' }).click(); await expect(page.getByRole('heading', { name: 'Qué se logró' })).toBeVisible();
  await expect(page.locator('main')).not.toContainText(/Acompañamiento|Programas de formación/);
});
