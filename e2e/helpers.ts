import { expect, type Page } from '@playwright/test';

const SHORT: Record<string, string> = {
  Dashboard: 'Dashboard', 'Mi panel': 'Mi panel', 'Ingresos y egresos': 'Registros', 'Clientes y Proyectos': 'Proyectos',
  Kanban: 'Kanban', 'Horas-hombre': 'Horas', 'Mano de obra': 'Mano obra', 'Servicios y marketing': 'Servicios',
  Presupuesto: 'Presupuesto', Inversiones: 'Inversiones', 'Resultados y caja': 'Resultados', Consolidado: 'Consolidado',
  'BlackBelt Institute': 'Institute', Equipo: 'Equipo',
};

/** Entra como un usuario del selector «¿Quién eres?». Datos seed en memoria: cada carga reinicia. */
export async function login(page: Page, name: string) {
  // Evita esperar a Google Fonts (más rápido y estable sin red)
  await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
  await page.goto('/');
  await page.getByRole('button', { name: new RegExp(name) }).click();
}

/** Navega con clicks (no goto: recargar reinicia los datos seed). Funciona en mobile y desktop. */
export async function go(page: Page, label: string) {
  const wide = (page.viewportSize()?.width ?? 0) >= 1024;
  if (wide) {
    const menu = page.locator('aside');
    const enlace = menu.getByRole('link', { name: new RegExp(`${label}$`) });
    const grupo = menu.getByText('Más módulos');
    await menu.getByRole('link').first().waitFor();
    // Los módulos de uso ocasional están plegados.
    if (!(await enlace.isVisible()) && await grupo.count()) await grupo.click();
    await enlace.click();
  } else {
    // Celular: acceso directo en la barra inferior o, si no está, dentro de «Más».
    const nav = page.getByRole('navigation', { name: 'Navegación principal' });
    await nav.waitFor(); // la barra inferior aparece al terminar de entrar
    const corto = SHORT[label] ?? label;
    const directo = nav.getByRole('link', { name: corto, exact: true });
    if (await directo.count()) await directo.click();
    else {
      await nav.getByRole('button', { name: /Más/ }).click();
      await page.getByRole('dialog', { name: 'Más opciones' }).getByRole('link', { name: corto, exact: true }).click();
    }
  }
}

export async function noHorizontalScroll(page: Page) {
  const w = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(w).toBeLessThanOrEqual(page.viewportSize()!.width);
}

/** Primer texto visible (las tablas responsivas renderizan tabla y tarjetas; una está oculta). */
export function vis(page: Page, text: string) {
  return page.getByText(text).locator('visible=true').first();
}

/** Fila/tarjeta (ancestro más cercano con botón «Editar») que contiene el texto visible dado. */
export function rowOf(page: Page, text: string) {
  return vis(page, text).locator("xpath=ancestor::*[.//button[normalize-space()='Editar']][1]");
}
