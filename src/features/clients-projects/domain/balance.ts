// features/clients-projects/domain/balance.ts
// Saldo pendiente de un proyecto: calculado, nunca guardado como columna.

import type { DbProject, DbProjectPayment } from '../../../types/database';

export function calcBalances(
  project: Pick<DbProject, 'id' | 'contracted_amount'>,
  payments: DbProjectPayment[],
) {
  const projectPayments = payments.filter((p) => p.project_id === project.id);
  const paidAmount = projectPayments.reduce((sum, p) => sum + Number(p.amount), 0);
  const pendingBalance = Number(project.contracted_amount) - paidAmount;
  return { paidAmount, pendingBalance, payments: projectPayments };
}

/**
 * Se trabaja «entrega y luego pago»: un proyecto activo que ya está pagado por completo queda culminado.
 * Se calcula al leer, como el saldo: si se anula un pago, el proyecto vuelve a estar activo sin corregir nada a mano.
 */
export function estadoSegunPago(project: Pick<DbProject, 'status' | 'contracted_amount'>, pendingBalance: number): DbProject['status'] {
  const pagado = Number(project.contracted_amount) > 0 && pendingBalance < 0.005;
  return project.status === 'activo' && pagado ? 'finalizado' : project.status;
}
