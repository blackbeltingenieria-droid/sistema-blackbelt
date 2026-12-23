// lib/demo-mode.ts
// «Modo demo»: `npm run dev:demo` (vite --mode demo → .env.demo) carga datos de demostración EN MEMORIA
// y nunca toca Supabase, aunque haya un .env con credenciales reales.
export const DEMO_MODE: boolean = import.meta.env.MODE === 'demo' || (import.meta.env.VITE_DEMO_DATA as string | undefined) === '1';

// «Modo vacío»: `npm run dev:vacio` (.env.vacio) arranca SIN movimientos, clientes, proyectos ni inversiones
// (solo catálogos, Henry y los especialistas) para probar a mano cargar el Excel por la página.
export const EMPTY_MODE: boolean = (import.meta.env.VITE_EMPTY_DATA as string | undefined) === '1';

const parametro = typeof window === 'undefined' ? null : new URLSearchParams(window.location.search).get('simulacion');
const simulacion = DEMO_MODE ? parametro ?? (import.meta.env.VITE_SIMULACION as string | undefined) ?? '' : '';

/** Demo completa: equipo, investigación, gastos y herramientas de simulación. Solo existe en modo demo. */
export const PRESENTACION = DEMO_MODE && simulacion === 'presentacion';
/** Registro por día y flujo por pasos: en la demo guardan en el navegador; en producción, en la base (migraciones 20261224). */
export const POR_DIA = PRESENTACION || !DEMO_MODE;
export const CIERRE_DEMO = PRESENTACION || simulacion === 'cierre';
