// features/demo/demo-data.ts — conjunto demo para el modo en memoria (solo si DEMO_MODE).
import { DEMO_MODE, PRESENTACION } from '../../lib/demo-mode';
import { trasladar } from '../../lib/reloj';
import { todayIso } from '../../lib/autofill';
import { completarDemo } from './capital';
import { buildDemoDataset, toDbUsers, type DemoDataset } from './index';

export const demoData: DemoDataset | null = DEMO_MODE ? trasladar(buildDemoDataset(PRESENTACION)) : null;
/** Inversiones y contratos ficticios: solo en la demo completa. */
export const demoCapital = demoData && PRESENTACION ? completarDemo(demoData.movements, todayIso()) : null;
export const demoUsers = demoData ? toDbUsers({ admin: 1, colaborador: 2 }) : null;

if (demoUsers) {
  const primerId = Math.max(...demoUsers.map((u) => u.id)) + 1;
  ['Johann Imanol Herrera Ramos', 'Teddy García Murrieta', 'Jeferson Rodríguez Mallqui'].forEach((nombre, i) => {
    demoUsers.push({
      id: primerId + i, email: nombre.split(' ')[0].toLowerCase() + '@demo.blackbelt.local',
      full_name: 'DEMO - ' + nombre, role_id: i === 0 ? 1 : 2, specialist_id: null, active: true,
    });
  });
}
