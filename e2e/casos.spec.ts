import { expect, test, type Page } from '@playwright/test';

// La tipografía viene de Google: se responde vacía para que un corte de internet no se confunda con un error del sistema.
test.beforeEach(({ context }) => context.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ contentType: 'text/css', body: '' })));

// Casos excepcionales de la demo (servidor 5179): registro semanal, gastos, edición simultánea, cambio de año, metas y teclado.
const URL = 'http://127.0.0.1:5179';
const ID = { henry: 9001, johann: 9019, teddy: 9020, jeferson: 9021, lucia: 9101 };
let errores: string[] = [];
const vigilar = (p: Page) => { p.on('pageerror', (e) => errores.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errores.push(m.text()); }); };
test.beforeEach(async ({ page }) => { errores = []; vigilar(page); await page.goto(URL); });
test.afterEach(() => { expect(errores).toEqual([]); });

async function como(page: Page, id: number, ruta = '/inicio') {
  await expect(page.getByRole('main')).toBeVisible();
  if (await page.getByLabel('Ver como').count()) await page.getByLabel('Ver como').selectOption(String(id));
  else await page.evaluate((i) => localStorage.setItem('bb.session.userId', String(i)), id);
  await page.goto(URL + ruta);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
}
async function semana(page: Page, proceso: RegExp, cual?: number) {
  await page.getByRole('button', { name: 'Mi semana', exact: true }).click();
  if (cual !== undefined) await page.getByRole('group', { name: 'Semana de registro' }).getByRole('button').nth(cual).click();
  await page.locator('.renglon', { hasText: proceso }).click();
}

test('Jeferson registra la semana y S/ 150; Henry observa; Jeferson corrige; Henry valida una sola vez', async ({ page }) => {
  test.setTimeout(60_000);
  await como(page, ID.jeferson, '/procesos?vista=areas');
  await semana(page, /marketing/i);
  await page.getByLabel('Horas trabajadas').fill('8');
  await page.getByLabel('Publicaciones', { exact: false }).first().fill('4');
  await page.getByRole('button', { name: 'Nuevo gasto' }).click();
  await page.getByLabel('Concepto').fill('Campaña ficticia de prueba');
  await page.getByLabel('Monto (S/)').fill('150');
  await page.getByLabel('Categoría').selectOption({ index: 3 });
  await page.getByLabel('Método de pago').selectOption('YAPE');
  await page.getByLabel(/Número de operación/).fill('OP-PRUEBA-1');
  await page.getByLabel(/Adjuntar comprobante/).setInputFiles({ name: 'recibo.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 prueba') });
  await expect(page.getByText('recibo.pdf')).toBeVisible();
  await page.getByRole('button', { name: /Guardar semana|Actualizar semana/ }).dblclick();
  await expect(page.getByText('Semana guardada.', { exact: false })).toBeVisible();
  await page.reload(); await semana(page, /marketing/i);
  await expect(page.getByLabel('Horas trabajadas')).toHaveValue('8');

  await como(page, ID.henry, '/movements');
  const bandeja = page.getByRole('region', { name: 'Gastos por validar' });
  const fila = bandeja.getByRole('listitem').filter({ hasText: 'Campaña ficticia de prueba' }).first();
  await expect(bandeja.getByText('Campaña ficticia de prueba', { exact: false })).toHaveCount(1);   // doble clic: un solo gasto
  await fila.getByRole('button', { name: 'Observar' }).click();
  await page.getByRole('dialog').getByRole('textbox').fill('El importe del recibo es 140');
  await page.getByRole('button', { name: 'Enviar observación' }).click();
  await expect(fila).toContainText('El importe del recibo es 140');

  await como(page, ID.jeferson);
  const mio = page.getByRole('region', { name: 'Mis gastos sin validar' });
  await expect(mio).toContainText('El importe del recibo es 140');
  await mio.getByRole('button', { name: 'Corregir' }).first().click();
  await page.getByRole('dialog').getByLabel('Monto (S/)').fill('140');
  await page.getByRole('button', { name: 'Enviar a Henry para validar' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);

  await como(page, ID.johann, '/movements');
  await expect(page.getByText('Solo Henry puede validar u observar.', { exact: false })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Validar', exact: true })).toHaveCount(0);
  await como(page, ID.henry, '/movements');
  await expect(fila).toContainText('S/ 140.00');
  await fila.getByRole('button', { name: 'Validar', exact: true }).click();
  await expect(page.getByText('Ya cuenta en el costo.', { exact: false })).toBeVisible();
});

test('semana anterior, cero resultados y edición simultánea en dos pestañas', async ({ page, context }) => {
  await como(page, ID.jeferson, '/procesos?vista=areas');
  await semana(page, /marketing/i, 0);
  const otra = await context.newPage(); vigilar(otra);
  await otra.goto(URL + '/procesos?vista=areas'); await semana(otra, /marketing/i, 0);
  await page.getByLabel('Horas trabajadas').fill('6'); await page.getByLabel('Publicaciones', { exact: false }).first().fill('0');
  await page.getByRole('button', { name: /semana$/ }).filter({ hasText: /Guardar|Actualizar/ }).click();
  await expect(page.getByText('Semana guardada.', { exact: false })).toBeVisible();
  // La segunda pestaña tenía la versión vieja: no debe pisar el cambio en silencio.
  await otra.getByLabel('Horas trabajadas').fill('11');
  await otra.getByRole('button', { name: /semana$/ }).filter({ hasText: /Guardar|Actualizar/ }).click();
  await expect(otra.getByRole('alert')).toBeVisible();
  await page.reload(); await semana(page, /marketing/i, 0);
  await expect(page.getByLabel('Horas trabajadas')).toHaveValue('6');
  await expect(page.getByLabel('Publicaciones', { exact: false }).first()).toHaveValue('0');
});

test('vincular un gasto de Finanzas no lo duplica', async ({ page }) => {
  await como(page, ID.henry); const costo = await page.locator('dl > div', { has: page.locator('dt', { hasText: /^Egresos$/ }) }).locator('dd').first().textContent();
  await como(page, ID.jeferson, '/procesos?vista=areas'); await semana(page, /marketing/i);
  await page.getByLabel('Horas trabajadas').fill('8'); await page.getByLabel('Publicaciones', { exact: false }).first().fill('4');
  await page.getByRole('button', { name: 'Vincular existente' }).click();
  await page.getByLabel('Gasto de Finanzas').selectOption({ index: 1 });
  await page.getByRole('button', { name: /Guardar semana|Actualizar semana/ }).click();
  await expect(page.getByText('Semana guardada.', { exact: false })).toBeVisible();
  await como(page, ID.henry);
  expect(await page.locator('dl > div', { has: page.locator('dt', { hasText: /^Egresos$/ }) }).locator('dd').first().textContent()).toBe(costo);
});

test('cambio de año: el mes nuevo empieza sin registros y diciembre se conserva', async ({ page }) => {
  await como(page, ID.henry);
  for (let i = 0; i < 12 && !(await page.getByLabel('Herramientas de la demostración').first().textContent())!.includes(' ene '); i++) {
    await page.getByRole('button', { name: 'Herramientas' }).click();
    await Promise.all([page.waitForEvent('load'), page.getByRole('button', { name: 'Simular el cierre del mes' }).click()]);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  }
  await page.goto(URL + '/procesos?vista=areas');
  const mes = page.locator('.bb-areas select').last();
  await expect(mes.locator('option', { hasText: 'enero 2027' })).toHaveCount(1);
  await mes.selectOption({ label: 'diciembre 2026' });
  await expect(page.locator('.metricas')).not.toContainText('S/ 0.00');
  await page.goto(URL + '/inicio'); await expect(page.locator('body')).not.toContainText(/NaN|Infinity|undefined/);
});

test('teclado: saltar, abrir, cerrar con Escape y volver el foco', async ({ page }) => {
  await como(page, ID.lucia);
  await page.keyboard.press('Tab'); await expect(page.getByRole('link', { name: 'Ir al contenido' })).toBeFocused();
  const boton = page.getByRole('region', { name: 'Lo primero' }).getByRole('button').first();
  await boton.focus(); await page.keyboard.press('Enter');
  const ventana = page.getByRole('dialog'); await expect(ventana).toBeVisible();
  for (let i = 0; i < 20; i++) { await page.keyboard.press('Tab'); expect(await ventana.evaluate((d) => d.contains(document.activeElement))).toBe(true); }
  await page.keyboard.press('Escape'); await expect(ventana).toHaveCount(0); await expect(boton).toBeFocused();
});

test('crear, asignar y archivar un proceso', async ({ page }) => {
  await como(page, ID.henry, '/procesos?vista=objetivos');
  await page.getByRole('button', { name: 'Configurar procesos' }).click();
  await page.getByRole('button', { name: 'Nuevo proceso' }).click();
  const v = page.getByRole('dialog');
  await v.getByLabel('Tipo de proceso').selectOption('S');
  await v.getByLabel('Nombre del proceso').fill('Proceso ficticio'); await v.getByLabel('Responsable del proceso').selectOption({ index: 1 });
  await v.locator('button[type=submit], button:not([type])').last().click();
  const ficha = page.getByRole('article').filter({ hasText: 'Proceso ficticio' });
  await expect(ficha).toHaveCount(1);
  await ficha.getByRole('button', { name: 'Archivar' }).click(); await expect(ficha).toContainText('Archivado');
  await page.reload(); await page.getByRole('button', { name: 'Configurar procesos' }).click();
  await expect(ficha).toContainText('Archivado');
  await ficha.getByRole('button', { name: 'Reactivar' }).click(); await expect(ficha).not.toContainText('· Archivado');
});
