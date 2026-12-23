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

test('Todo el tiempo: la suma de los meses coincide con el Dashboard', async ({ page }) => {
  await entrar(page, 9001, '/inicio');
  const meses = page.getByRole('group', { name: 'Elegir mes' }).getByRole('button');
  await page.getByRole('button', { name: 'Todo el tiempo' }).click();
  await expect(page.locator('.em-mes h2')).toContainText(/^Desde /);
  await expect(page.getByRole('button', { name: 'Mes siguiente' })).toHaveCount(0);
  const [entra, sale, queda] = [await monto(page, /^Ingresos$/), await monto(page, /^Egresos$/), await monto(page, /^(Ganancia|Pérdida)$/)];
  let suma = 0; const n = await meses.count();
  for (let i = 0; i < n; i++) {
    await meses.nth(i).click(); suma += await monto(page, /^(Ganancia|Pérdida)$/);
    await page.getByRole('button', { name: 'Todo el tiempo' }).click();
  }
  expect(suma).toBeCloseTo(queda, 2);
  await page.getByRole('link', { name: 'Ver dashboard' }).click();
  const n2 = async (id: string) => Number((await page.getByTestId(id).innerText()).replace(/[^\d.]/g, ''));
  await expect(page.getByTestId('ov-income')).toBeVisible();
  expect(await n2('ov-income')).toBeCloseTo(entra, 2); expect(await n2('ov-spent')).toBeCloseTo(sale, 2);
});

test('Año: el año en curso cuadra igual en el Inicio y en el Dashboard', async ({ page }) => {
  await entrar(page, 9001, '/inicio');
  await page.getByRole('button', { name: 'Año', exact: true }).click();
  await expect(page.locator('.em-mes h2')).toHaveText(/^Año \d{4}$/);
  const [entra, sale, queda] = [await monto(page, /^Ingresos$/), await monto(page, /^Egresos$/), await monto(page, /^(Ganancia|Pérdida)$/)];
  expect(entra - sale).toBeCloseTo(queda, 2);
  await page.getByRole('link', { name: 'Ver dashboard' }).click();
  await page.getByTestId('dash-view-year').click();
  await expect(page.getByTestId('overview-verdict')).toContainText(/ganado|perdido/);
  const n = async (id: string) => Number((await page.getByTestId(id).innerText()).replace(/[^\d.]/g, ''));
  expect(await n('ov-income')).toBeCloseTo(entra, 2); expect(await n('ov-spent')).toBeCloseTo(sale, 2);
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
  await entrar(page, 9001, '/procesos?vista=actividades'); await page.getByRole('button', { name: 'Por mes', exact: true }).click();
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

test('Reuniones: programar desde un día del calendario y verla en ese día', async ({ page }) => {
  await entrar(page, 9001, '/reuniones');
  await page.getByRole('button', { name: 'Mes siguiente' }).click();
  const dia = page.getByRole('group', { name: 'Días del mes' }).getByRole('button', { name: /\b15\b/ }).first();
  await dia.click();
  await page.getByRole('button', { name: /^Programar/ }).first().click();
  const v = page.getByRole('dialog');
  await v.getByLabel('Asunto').fill('Reunión ficticia del calendario'); await v.getByLabel('Hora').fill('10:30');
  await v.getByRole('checkbox').first().check();
  await v.getByRole('button', { name: 'Programar', exact: true }).click();
  await expect(v).toHaveCount(0);
  await expect(page.getByRole('listitem').filter({ hasText: 'Reunión ficticia del calendario' })).toHaveCount(1);
  await expect(dia).toHaveAttribute('aria-pressed', 'true');
});

test('Cada módulo de Henry abre con su título, sin errores ni desbordes', async ({ page }) => {
  test.setTimeout(90_000);
  for (const ruta of ['dashboard', 'movements', 'budgets', 'results-cash', 'clients-projects', 'kanban', 'recurring', 'labor', 'investments', 'consolidado', 'blackbelt-institute', 'colaboradores', 'investigacion', 'avisos', 'reuniones']) {
    await entrar(page, 9001, `/${ruta}`);
    await expect(page.locator('main')).not.toContainText(/NaN|undefined|Infinity/);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), ruta).toBeLessThanOrEqual(0);
  }
});

test('Henry y Johann ven el mismo menú y los mismos botones de validar', async ({ page }, info) => {
  const lado = page.getByRole('navigation', { name: info.project.name.startsWith('desktop') ? 'Secciones' : 'Navegación principal' });
  const ver = async (id: number) => {
    await entrar(page, id, '/movements');
    await expect(page.getByRole('button', { name: 'Editar', exact: true }).filter({ visible: true }).first()).toBeVisible();
    return { menu: await lado.getByRole('link').evaluateAll((l) => l.map((x) => x.getAttribute('href'))), validar: await page.getByRole('button', { name: 'Validar', exact: true }).count() };
  };
  const henry = await ver(9001); const johann = await ver(9019);
  expect(henry.validar).toBeGreaterThan(0); expect(johann).toEqual(henry);
  expect(henry.menu.slice(0, 3)).toEqual(info.project.name.startsWith('desktop') ? ['/inicio', '/dashboard', '/movements'] : ['/inicio', '/movements', '/results-cash']);
});

test('Gráficos y Detalle: sin códigos, con sus registros a un toque y las cuentas cuadradas', async ({ page }) => {
  await entrar(page, 9001, '/results-cash');
  const n = async (l: ReturnType<Page['getByTestId']>) => Number((await l.innerText()).replace(/[^\d.]/g, ''));
  await page.getByRole('tab', { name: 'Gráficos' }).click();
  await expect(page.getByTestId('chart-cash').locator('svg').first()).toBeVisible();
  await expect(page.locator('main')).not.toContainText(/UN0\d|CORP|NaN|undefined/);
  await page.getByRole('button', { name: /^Ingresos de Ingeniería Especializada/ }).click();
  await expect(page.getByRole('dialog')).toContainText('Ingeniería Especializada'); await page.keyboard.press('Escape');
  await page.getByRole('tab', { name: 'Detalle' }).click();
  await expect(page.getByTestId('reconciliation-status')).toHaveText('Las cuentas cuadran');
  await expect(page.locator('main')).not.toContainText(/UN0\d|CORP|NaN|undefined/);
  const u = page.getByTestId('results-by-unit').locator('details').first(); await u.locator('summary').click();
  await expect(u.getByText('Hacer los servicios')).toBeVisible();
  const [abre, neto, cierra] = [await n(page.getByTestId('cash-period-opening')), await n(page.getByTestId('cash-net')), await n(page.getByTestId('cash-closing'))];
  expect(Math.abs(cierra - abre)).toBeCloseTo(neto, 2);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});

test('Mano de obra e Inversiones leen del mismo libro que la caja', async ({ page }) => {
  await entrar(page, 9001, '/labor');
  await expect(page.getByTestId('labor-row')).toHaveCount(4);
  const cifra = async (l: ReturnType<Page['getByTestId']>) => Number((await l.innerText()).replace(/[^\d.]/g, ''));
  const filas = await page.getByTestId('labor-pending').all(); let suma = 0; for (const f of filas) suma += await cifra(f);
  expect(suma).toBeCloseTo(await cifra(page.getByTestId('labor-total-pending')), 2);
  await page.goto(URL + '/investments');
  await expect(page.getByTestId('inv-investors').locator('> li')).toHaveCount(2);
  await expect(page.getByTestId('inv-outstanding')).toHaveText('S/ 4,000.00');
});
