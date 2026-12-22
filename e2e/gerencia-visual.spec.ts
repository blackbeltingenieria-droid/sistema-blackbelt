import { expect, test, type Page } from '@playwright/test';

test.beforeEach(({ context }) => context.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ contentType: 'text/css', body: '' })));

// Inicio de Gerencia, Objetivos y Actividades en la demo completa (servidor 5179).
const URL = 'http://127.0.0.1:5179';
let errores: string[] = [];
test.beforeEach(async ({ page }) => {
  errores = [];
  page.on('pageerror', (e) => errores.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errores.push(m.text()); });
  await page.goto(URL);
});
test.afterEach(async ({ page }) => {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  expect(errores).toEqual([]);
});
const entrar = async (page: Page, id: number, ruta: string) => {
  await page.evaluate((i) => localStorage.setItem('bb.session.userId', String(i)), id);
  await page.goto(URL + ruta);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
};
/** Importe con signo de la tarjeta indicada. */
const monto = async (page: Page, nombre: RegExp) => {
  const t = await page.locator('.em-empresa dl > div', { has: page.locator('dt', { hasText: nombre }) }).locator('.vi-monto').innerText();
  return Number(t.replace(/[^\d.]/g, '')) * (t.startsWith('−') ? -1 : 1);
};

test('Henry ve ingresos, egresos y ganancia, y cada mes cuadra', async ({ page }) => {
  await entrar(page, 9001, '/inicio');
  const meses = page.getByRole('group', { name: 'Elegir mes' }).getByRole('button');
  await expect(meses).toHaveCount(6);
  const vistos = new Set<number>();
  for (let i = 0; i < 6; i++) {
    await meses.nth(i).click();
    await expect(meses.nth(i)).toHaveAttribute('aria-pressed', 'true');
    const entra = await monto(page, /^Ingresos$/); const sale = await monto(page, /^Egresos$/); const queda = await monto(page, /^(Ganancia|Pérdida)$/);
    expect(Math.abs(entra - sale - queda)).toBeLessThan(0.005);
    await expect(page.locator('.em-empresa .gana dt')).toHaveText(queda < 0 ? 'Pérdida' : 'Ganancia');
    vistos.add(queda);
  }
  expect(vistos.size).toBeGreaterThan(1);
  await expect(page.getByRole('button', { name: 'Mes siguiente' })).toBeDisabled();
});

test('un colaborador no ve las finanzas de la empresa', async ({ page }) => {
  await entrar(page, 9021, '/inicio');
  await expect(page.locator('.em-empresa')).toHaveCount(0);
  await expect(page.getByText('Ganancia', { exact: true })).toHaveCount(0);
  await entrar(page, 9021, '/procesos?vista=actividades');
  await expect(page.getByRole('heading', { name: 'Mis actividades' })).toBeVisible();
  await expect(page.getByRole('group', { name: 'Filtrar por persona' })).toHaveCount(0);
  await expect(page.getByText('Costo estimado')).toHaveCount(0);
});

test('Teddy registra un avance con los botones y el objetivo queda cumplido', async ({ page }) => {
  await entrar(page, 9020, '/procesos?vista=objetivos');
  const ficha = page.locator('article', { hasText: 'Ampliar la red' });
  await ficha.getByRole('button', { name: 'Registrar avance' }).click();
  const ventana = page.getByRole('dialog');
  for (let i = 0; i < 4; i++) await ventana.getByRole('button', { name: 'Sumar uno' }).click();
  await expect(ventana.getByLabel(/Cuánto lleva en total/)).toHaveValue('4');
  await expect(ventana.getByText('Cumple la meta')).toBeVisible();
  await ventana.locator('button[type=submit]').click();
  await expect(ventana).toHaveCount(0);
  await page.getByRole('group', { name: 'Filtrar por estado' }).getByRole('button', { name: /^Cumplido/ }).click();
  await expect(ficha).toBeVisible();
  await expect(ficha.getByText('Cumplido', { exact: true })).toBeVisible();
});

test('Henry filtra actividades por persona y semana', async ({ page }) => {
  await entrar(page, 9001, '/procesos?vista=actividades');
  await page.getByRole('group', { name: 'Filtrar por persona' }).getByRole('button', { name: /Jeferson/ }).click();
  const fichas = page.locator('.ac-grupo article');
  expect(await fichas.count()).toBeGreaterThan(0);
  await expect(fichas.filter({ hasNotText: 'Jeferson' })).toHaveCount(0);
  const semanas = page.getByRole('group', { name: 'Elegir semana' }).getByRole('button', { disabled: false });
  await semanas.first().click();
  await expect(page.locator('.ac-grupo')).toHaveCount(1);
  await page.getByRole('button', { name: 'Ver todo el mes' }).click();
  await expect(semanas.first()).toHaveAttribute('aria-pressed', 'false');
});
