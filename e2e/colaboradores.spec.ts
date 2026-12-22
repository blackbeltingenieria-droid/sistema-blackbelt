import { expect, test, type Page } from '@playwright/test';

// La tipografía viene de Google: se responde vacía para que un corte de internet no se confunda con un error del sistema.
test.beforeEach(({ context }) => context.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ contentType: 'text/css', body: '' })));

// Escenarios completos de la demo (servidor 5179, npm run dev:demo): incorporación, corrección, costos, permisos y retiro.
const URL = 'http://127.0.0.1:5179';
const ID = { henry: 9001, johann: 9019, teddy: 9020, jeferson: 9021, lucia: 9101, diego: 9102, camila: 9103, bruno: 9104, valentina: 9106 };
let errores: string[] = [];
test.beforeEach(async ({ page }) => {
  errores = [];
  page.on('pageerror', (e) => errores.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errores.push(m.text()); });
  await page.goto(URL);
});
test.afterEach(() => { expect(errores).toEqual([]); });

async function como(page: Page, id: number, ruta = '/inicio') {
  // Con localStorage directo no se abre sesión nueva: es el mismo selector «Ver como» de la barra.
  if (await page.getByLabel('Ver como').count()) await page.getByLabel('Ver como').selectOption(String(id));
  else await page.evaluate((i) => localStorage.setItem('bb.session.userId', String(i)), id);
  await page.goto(URL + ruta);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
}
const soles = (s: string) => Number(s.replace(/[^\d.]/g, ''));
const cifra = async (page: Page, nombre: string) => soles((await page.locator('dl > div', { has: page.locator('dt', { hasText: new RegExp(`^${nombre}$`) }) }).locator('dd').first().evaluate((e) => e.firstChild!.textContent!)));

test('A y B · incorporar, ingresar con clave temporal, entregar, observar, corregir y aprobar', async ({ page }) => {
  test.setTimeout(90_000);
  await como(page, ID.henry, '/colaboradores/nuevo');
  await page.getByLabel('Nombre completo').fill('Mariana Prado Ficticia');
  await page.getByLabel('Correo electrónico').fill('mariana.prado@example.com');
  await page.getByRole('button', { name: 'Continuar' }).click();
  await page.getByRole('textbox', { name: 'Cargo' }).fill('Asistente de investigación');
  await page.getByLabel(/Su función/).fill('Apoya en la búsqueda de fuentes.');
  await page.getByRole('button', { name: 'Continuar' }).click();
  await page.getByLabel('Primera actividad, en el proyecto').selectOption({ label: 'Comercio electrónico en micronegocios' });
  await page.getByLabel('Qué debe hacer').fill('Revisar diez artículos');
  await page.getByLabel('Tipo').selectOption('Revisión de artículos científicos');
  await page.getByLabel('Horas por semana').fill('10');
  await page.getByLabel(/Costo por hora/).fill('15');
  await page.getByRole('button', { name: 'Continuar' }).click();
  await expect(page.getByLabel(/Validar gastos/)).toBeDisabled();
  await page.getByRole('button', { name: 'Continuar' }).click();
  await expect(page.getByText('Solo las que tenga asignadas.')).toBeVisible();
  await page.getByRole('button', { name: 'Crear cuenta y clave' }).dblclick();
  const clave = (await page.getByTestId('clave-temporal').textContent())!;
  expect(clave).toMatch(/^[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain(clave);
  await page.getByRole('link', { name: 'Volver a la lista' }).click();
  await expect(page.getByRole('link', { name: 'Mariana Prado Ficticia' })).toHaveCount(1);

  // Primer ingreso con la clave temporal.
  await page.evaluate(() => localStorage.removeItem('bb.session.userId')); await page.goto(URL);
  await page.getByLabel('Correo').fill('mariana.prado@example.com');
  await page.getByLabel('Clave', { exact: true }).fill('ABCD-ABCD-ABCD'); await page.getByRole('button', { name: 'Ingresar', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('no coinciden');
  await page.getByLabel('Clave', { exact: true }).fill(clave); await page.getByRole('button', { name: 'Ingresar', exact: true }).click();
  await page.getByLabel('Clave nueva').fill('ladrillo-verde-27'); await page.getByLabel('Repítala').fill('ladrillo-verde-27');
  await page.getByRole('button', { name: 'Guardar e ingresar' }).click();
  await expect(page.getByRole('heading', { name: 'Hola, Mariana' })).toBeVisible();
  await expect(page.getByText('Su supervisor es Teddy García Murrieta.', { exact: false })).toBeVisible();
  await page.getByRole('button', { name: 'Entendido, empezar' }).click();
  await expect(page.getByRole('region', { name: 'Lo primero' })).toContainText('Revisar diez artículos');

  // Entrega.
  await page.getByRole('button', { name: 'Registrar avance' }).click();
  await page.getByLabel('Horas trabajadas').fill('4'); await page.getByLabel('Terminé: enviar a revisión').check();
  await page.getByLabel(/Enlace del trabajo/).fill('javascript:alert(1)'); await page.getByRole('button', { name: 'Enviar a revisión' }).click();
  await expect(page.getByRole('dialog').getByRole('alert')).toContainText('https://');
  await page.getByLabel(/Enlace del trabajo/).fill('https://example.com/fuentes'); await page.getByRole('button', { name: 'Enviar a revisión' }).dblclick();
  await expect(page.getByRole('dialog')).toHaveCount(0);

  // Teddy observa.
  await como(page, ID.teddy, '/investigacion');
  const antes = await cifra(page, 'Aprobados este mes');
  await page.getByRole('listitem').filter({ hasText: 'Revisar diez artículos' }).getByRole('button', { name: 'Revisar' }).click();
  await page.getByRole('button', { name: 'Pedir corrección' }).click(); await expect(page.getByRole('dialog').getByRole('alert')).toContainText('Explique');
  await page.getByLabel(/Qué debe corregirse/).fill('Agregue el año de cada artículo.'); await page.getByRole('button', { name: 'Pedir corrección' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0); expect(await cifra(page, 'Aprobados este mes')).toBe(antes);

  // Corrige y se aprueba: el resultado se cuenta una vez.
  await page.getByLabel('Ver como').selectOption({ label: 'Mariana Prado Ficticia' }); await page.goto(URL + '/inicio');
  await expect(page.getByRole('region', { name: 'Lo primero' })).toContainText('Agregue el año de cada artículo.');
  await page.getByRole('button', { name: 'Corregir y entregar' }).click(); await page.getByLabel('Horas trabajadas').fill('1.5');
  await page.getByLabel('Ya corregí: enviar a revisión').check(); await page.getByLabel(/Enlace del trabajo/).fill('https://example.com/fuentes-2'); await page.getByRole('button', { name: 'Enviar a revisión' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await como(page, ID.teddy, '/investigacion');
  const fila = page.getByRole('listitem').filter({ hasText: 'Revisar diez artículos' }); await expect(fila).toContainText('ronda 2');
  await fila.getByRole('button', { name: 'Revisar' }).click(); await page.getByRole('button', { name: 'Aprobar' }).click(); await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(await cifra(page, 'Aprobados este mes')).toBe(antes + 1);

  // Henry ve el avance y el historial completo.
  await como(page, ID.henry, '/investigacion/8');
  await page.getByRole('button', { name: 'Ver Revisar diez artículos' }).click();
  await expect(page.getByRole('dialog')).toContainText('Ronda 1'); await expect(page.getByRole('dialog')).toContainText('Ronda 2'); await expect(page.getByRole('dialog')).toContainText('5.5 h');
});

test('C · tres personas, un gasto validado por Henry y costos que concilian', async ({ page }) => {
  test.setTimeout(90_000);
  await como(page, ID.henry, '/investigacion/4');
  const antes = await cifra(page, 'Costo acumulado');
  await page.goto(URL + '/inicio'); const areaAntes = await cifra(page, 'Egresos');
  // Henry asigna una actividad a cada uno en el mismo proyecto.
  const equipo = [[ID.lucia, 'Lucía Paredes Soto', '2'], [ID.diego, 'Diego Salas Quiroz', '1'], [ID.camila, 'Camila Rivas León', '3']] as const;
  await page.goto(URL + '/investigacion/4');
  for (const [id, nombre] of equipo) {
    await page.getByRole('button', { name: 'Asignar actividad' }).click(); const f = page.getByRole('dialog');
    await f.getByLabel('Qué debe hacerse').fill(`Tarea de costos ${id}`); await f.getByLabel('Quién la hace').selectOption(String(id));
    expect(nombre).toBeTruthy(); await f.getByLabel('Tipo').selectOption({ index: 1 }); await f.getByRole('button', { name: 'Asignar actividad' }).click(); await expect(f).toHaveCount(0);
  }
  for (const [id, , h] of equipo) {
    await como(page, id, '/investigacion'); await page.getByRole('button', { name: 'Registrar avance' }).click();
    const opcion = page.getByRole('dialog').getByLabel(/^Actividad/).first().locator('option', { hasText: `Tarea de costos ${id}` });
    await page.getByRole('dialog').getByLabel(/^Actividad/).first().selectOption((await opcion.getAttribute('value'))!);
    await page.getByLabel('Horas trabajadas').fill(h); await page.getByRole('button', { name: 'Guardar avance' }).click(); await expect(page.getByRole('dialog')).toHaveCount(0);
  }
  await como(page, ID.lucia, '/investigacion/4');
  await expect(page.getByText('Costo acumulado')).toHaveCount(0); await expect(page.getByText('Cliente ficticio')).toHaveCount(0);
  await page.getByRole('button', { name: 'Registrar gasto' }).click();
  const d = page.getByRole('dialog');
  await d.getByLabel(/Concepto|Qué compró|gastó/i).first().fill('Copias de encuestas'); await d.getByLabel(/Importe|Monto/i).fill('150');
  await expect(d.getByLabel('Categoría').locator('option', { hasText: 'Mano de obra' })).toHaveCount(0); await d.getByLabel('Categoría').selectOption({ index: 1 }); await d.getByLabel(/operación/i).fill('OP-778899'); await d.locator('input[type=file]').setInputFiles({ name: 'boleta.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 ficticio') });
  await d.getByRole('button', { name: /Enviar|Guardar|Registrar/ }).last().click(); await expect(d).toHaveCount(0);

  await como(page, ID.henry, '/investigacion/4');
  const conHoras = await cifra(page, 'Costo acumulado');
  // Tarifas de ejemplo: 2 h × S/ 20 + 1 h × S/ 20 + 3 h × S/ 16 = S/ 108. El gasto pendiente aún no cuenta.
  expect(conHoras).toBeCloseTo(antes + 108, 2);
  // Johann ve la misma bandeja que Henry, con los mismos botones.
  await como(page, ID.johann, '/movements'); await expect(page.getByText('Copias de encuestas').first()).toBeVisible();
  await expect(page.locator('#gastos-por-validar li').filter({ hasText: 'Copias de encuestas' }).getByRole('button', { name: /^Validar/ })).toBeVisible();
  await como(page, ID.henry, '/movements');
  await page.locator('#gastos-por-validar li, #gastos-por-validar article, #gastos-por-validar tr').filter({ hasText: 'Copias de encuestas' }).first().getByRole('button', { name: /^Validar/ }).click();
  await expect(page.locator('#gastos-por-validar li').filter({ hasText: 'Copias de encuestas' }).getByRole('button', { name: /^Validar/ })).toHaveCount(0);
  await page.goto(URL + '/investigacion/4'); expect(await cifra(page, 'Costo acumulado')).toBeCloseTo(conHoras + 150, 2);
  await page.goto(URL + '/inicio'); const areaDespues = await cifra(page, 'Egresos'); test.info().annotations.push({ type: 'costo', description: `${areaAntes} → ${areaDespues}` });
  expect(areaDespues).toBeCloseTo(areaAntes + 150, 2);
  const filas = await page.locator('.em-areas .vi-monto').evaluateAll((t) => t.map((r) => Number(r.textContent!.replace(/[^\d.]/g, ''))));
  expect(filas.length).toBeGreaterThan(1); expect(filas.reduce((a, b) => a + b, 0)).toBeCloseTo(areaDespues, 2);
});

test('D · cada perfil solo abre lo suyo, también escribiendo la dirección', async ({ page }) => {
  await como(page, ID.valentina, '/investigacion'); await expect(page.getByRole('main').getByRole('heading', { level: 2 })).toHaveCount(1);
  for (const ruta of ['/colaboradores', '/movements', '/budgets', '/avisos', '/procesos', '/clients-projects', '/kanban']) { await page.goto(URL + ruta); await expect(page).toHaveURL(URL + '/inicio'); }
  await page.goto(URL + '/investigacion/4'); await expect(page.getByRole('heading', { name: 'Proyecto no disponible' })).toBeVisible();
  await como(page, ID.bruno, '/investigacion'); expect(await page.getByRole('main').getByRole('heading', { level: 2 }).count()).toBeGreaterThan(1);
  await como(page, ID.teddy, '/investigacion/4'); await expect(page.getByText('Costo acumulado')).toHaveCount(0); await page.goto(URL + '/colaboradores'); await expect(page).toHaveURL(URL + '/inicio');
  await como(page, ID.johann, `/colaboradores/${ID.henry}`); await expect(page.getByRole('button', { name: 'Cambiar datos' })).toBeVisible(); for (const b of ['Cambiar permisos', 'Desactivar cuenta']) await expect(page.getByRole('button', { name: b })).toHaveCount(0);
  await como(page, ID.henry, '/movements'); await expect(page.locator('#gastos-por-validar').getByRole('button', { name: /^Validar/ }).first()).toBeVisible();
});

test('D · un colaborador temporal pierde el acceso al terminar su período', async ({ page }) => {
  await como(page, ID.henry, `/colaboradores/${ID.bruno}`); await page.getByRole('button', { name: 'Cambiar datos' }).click();
  const ayer = await page.evaluate(() => { const d = new Date(Date.now() - 86_400_000); return d.toLocaleDateString('sv-SE'); });
  await page.getByLabel(/^Fecha de término/).fill(ayer); await page.getByRole('button', { name: 'Guardar cambios' }).click(); await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByText('Período terminado')).toBeVisible();
  await page.evaluate((i) => localStorage.setItem('bb.session.userId', String(i)), ID.bruno); await page.goto(URL + '/inicio');
  await expect(page.getByTestId('entrada-clave')).toBeVisible();
});

test('E · retirar a una persona transfiere lo pendiente y conserva su historia', async ({ page, context }) => {
  await como(page, ID.henry, '/investigacion/7'); const costo = await cifra(page, 'Costo acumulado');
  const otra = await context.newPage(); await otra.goto(URL); await otra.evaluate(() => 0);
  await page.goto(URL + `/colaboradores/${ID.lucia}`); const horas = await cifra(page, 'Horas del mes');
  await page.getByRole('button', { name: 'Desactivar cuenta' }).click(); await page.getByLabel('¿Quién continuará?').selectOption({ label: 'Diego Salas Quiroz' }); await page.getByRole('dialog').getByRole('button', { name: 'Desactivar cuenta' }).click();
  await expect(page.getByText('Sin actividades de proyectos abiertas.')).toBeVisible(); expect(await cifra(page, 'Horas del mes')).toBe(horas);
  await expect(page.getByText(/Lucía Paredes Soto → Diego Salas Quiroz/).first()).toBeVisible(); await expect(page.getByText('Lo hizo Henry Torres Rivera').first()).toBeVisible();
  await page.goto(URL + '/investigacion/7'); expect(await cifra(page, 'Costo acumulado')).toBe(costo);
  await page.evaluate((i) => localStorage.setItem('bb.session.userId', String(i)), ID.lucia); await page.goto(URL + '/inicio'); await expect(page.getByTestId('entrada-clave')).toBeVisible();
});

test('sin conexión no se pierde el formulario y recargar conserva lo guardado', async ({ page }) => {
  await como(page, ID.valentina); await page.getByRole('button', { name: 'Entendido, empezar' }).click();
  const conexion = async (activa: boolean) => { await page.getByRole('button', { name: 'Herramientas' }).click(); await page.getByLabel(/se perdió la conexión/).setChecked(!activa); await page.keyboard.press('Escape'); };
  await conexion(false); await page.getByRole('button', { name: 'Registrar avance' }).first().click(); await page.getByLabel('Horas trabajadas').fill('3'); await page.getByRole('button', { name: 'Guardar avance' }).click();
  await expect(page.getByRole('dialog').getByRole('alert')).toContainText('Sin conexión'); await expect(page.getByLabel('Horas trabajadas')).toHaveValue('3');
  await page.keyboard.press('Escape'); await conexion(true);
  await page.getByRole('button', { name: 'Registrar avance' }).first().click(); await page.getByLabel('Horas trabajadas').fill('3'); await page.getByRole('button', { name: 'Guardar avance' }).dblclick(); await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.reload(); await expect(page.getByText('3 h, meta 12 h')).toBeVisible();
});

test('reunión con acuerdo, avisos sin repetir y herramientas de tiempo', async ({ page }) => {
  test.setTimeout(60_000);
  await como(page, ID.teddy, '/reuniones'); await page.getByRole('button', { name: 'Programar reunión' }).click();
  await page.getByLabel('Asunto').fill('Revisión de fuentes'); await page.getByRole('checkbox', { name: 'Lucía Paredes Soto' }).check(); await page.getByLabel('Hora').fill('16:30');
  await page.getByRole('dialog').getByRole('button', { name: 'Programar' }).click(); await expect(page.getByRole('dialog')).toHaveCount(0);
  await como(page, ID.lucia, '/reuniones'); await expect(page.getByRole('region', { name: 'Próximas' }).getByText('Revisión de fuentes')).toBeVisible(); await expect(page.getByRole('button', { name: 'Programar reunión' })).toHaveCount(0);
  await como(page, ID.henry, '/inicio');
  await page.getByRole('button', { name: 'Herramientas' }).click(); await page.getByRole('button', { name: 'Comparar escenarios' }).click(); await expect(page.getByRole('dialog').locator('tbody tr')).toHaveCount(3);
  await page.getByRole('button', { name: 'Simular una semana' }).click(); await expect(page.getByText('adelantada 7 días')).toBeVisible();
  await como(page, ID.teddy, '/reuniones'); await page.getByRole('listitem').filter({ hasText: 'Revisión de fuentes' }).getByRole('button', { name: 'Se realizó' }).click();
  await page.getByLabel('Qué se acordó').fill('Ampliar la búsqueda a cinco años'); await page.getByLabel('Responsable').selectOption({ label: 'Lucía Paredes Soto' }); await page.getByRole('button', { name: 'Guardar acuerdo' }).click(); await expect(page.getByText('Puede anotar otro')).toBeVisible();
  await como(page, ID.lucia); await expect(page.getByText('Ampliar la búsqueda a cinco años')).toBeVisible();
  await como(page, ID.henry, '/avisos'); await page.getByRole('button', { name: 'Simular el envío de hoy' }).click();
  const n = await page.getByText('Enviado (simulado)').count(); await page.getByRole('button', { name: 'Simular el envío de hoy' }).click(); await expect(page.getByText('no se repite ninguno')).toBeVisible();
  expect(await page.locator('table tbody tr').count()).toBe(n);
  await page.getByRole('button', { name: 'Herramientas' }).click(); await page.getByRole('button', { name: 'Simular el cierre del mes' }).click(); await expect(page.getByText(/01? ?ene|1 ene/).first()).toBeVisible();
  await page.goto(URL + '/procesos?vista=areas'); await expect(page.getByRole('region', { name: 'Gestión por áreas' })).toContainText('Investigación y proyectos');
  await page.getByRole('button', { name: 'Herramientas' }).click(); await page.getByRole('button', { name: 'Reiniciar con este escenario' }).click(); await expect(page.getByText('adelantada')).toHaveCount(0);
});
