import { describe, expect, it } from 'vitest';
import { calcBalances, estadoSegunPago } from './balance';

describe('saldo pendiente de proyecto', () => {
  const pays = [
    { id: 1, project_id: 1, amount: 2000, payment_date: '2026-02-15', payment_method: null },
    { id: 2, project_id: 2, amount: 40000, payment_date: '2026-03-20', payment_method: null },
    { id: 3, project_id: 1, amount: 500, payment_date: '2026-04-01', payment_method: null },
  ];
  it('contratado − Σ pagos del proyecto', () => {
    const r = calcBalances({ id: 1, contracted_amount: 3000 }, pays);
    expect(r.paidAmount).toBe(2500);
    expect(r.pendingBalance).toBe(500);
  });
  it('sin pagos el saldo es el monto contratado', () => {
    expect(calcBalances({ id: 9, contracted_amount: 1200 }, pays).pendingBalance).toBe(1200);
  });
  it('totalmente pagado deja saldo 0', () => {
    expect(calcBalances({ id: 2, contracted_amount: 40000 }, pays).pendingBalance).toBe(0);
  });
});

describe('estado del proyecto según lo pagado', () => {
  const estado = (status: 'activo' | 'finalizado' | 'cancelado', contratado: number, ...pagos: number[]) => {
    const p = { id: 1, status, contracted_amount: contratado };
    const filas = pagos.map((amount, i) => ({ id: i, project_id: 1, amount, payment_date: '2026-12-01', payment_method: null }));
    return estadoSegunPago(p, calcBalances(p, filas).pendingBalance);
  };
  it('pagado completo pasa a culminado, también con céntimos o pago de más', () => {
    expect(estado('activo', 1000, 350, 650)).toBe('finalizado');
    expect(estado('activo', 0.3, 0.1, 0.2)).toBe('finalizado');
    expect(estado('activo', 100, 33.33, 33.33, 33.34)).toBe('finalizado');
    expect(estado('activo', 100, 120)).toBe('finalizado');
  });
  it('con saldo sigue activo, aunque falte un céntimo; si se quita el último pago, vuelve a activo', () => {
    expect(estado('activo', 1000, 350)).toBe('activo');
    expect(estado('activo', 100, 99.99)).toBe('activo');
    expect(estado('activo', 1000)).toBe('activo');
  });
  it('sin monto acordado no se da por pagado', () => { expect(estado('activo', 0)).toBe('activo'); });
  it('no cambia un proyecto cancelado ni uno culminado a mano', () => {
    expect(estado('cancelado', 100, 100)).toBe('cancelado');
    expect(estado('finalizado', 100)).toBe('finalizado');
  });
});
