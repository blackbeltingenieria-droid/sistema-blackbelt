// features/demo/marcha-actual.ts — el escenario «Empresa en marcha», si es el que está cargado. Todos los módulos leen este mismo objeto.
import { DEMO_MODE, PRESENTACION } from '../../lib/demo-mode';
import { todayIso } from '../../lib/autofill';
import { diaDeLosEjemplos, escenarioActual } from '../equipo/datos/escenario';
import { empresaEnMarcha, type Marcha } from './marcha';

export const marcha: Marcha | null = DEMO_MODE && PRESENTACION && escenarioActual() === 'marcha' ? empresaEnMarcha(diaDeLosEjemplos(todayIso())) : null;
