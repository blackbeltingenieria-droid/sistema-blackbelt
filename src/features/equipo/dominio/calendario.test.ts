import { describe, expect, it } from 'vitest';
import { diasDelMes } from './calendario';

describe('diasDelMes', () => {
  it('ubica cada día en su columna, con la semana desde el lunes', () => {
    const dic = diasDelMes('2026-12');
    expect(dic).toHaveLength(31);
    expect(dic[0]).toEqual({ fecha: '2026-12-01', columna: 2 }); // martes
    expect(dic[5]).toEqual({ fecha: '2026-12-06', columna: 7 }); // domingo
    expect(dic[30].fecha).toBe('2026-12-31');
  });
  it('respeta febrero bisiesto y no bisiesto', () => {
    expect(diasDelMes('2028-02')).toHaveLength(29);
    expect(diasDelMes('2027-02')).toHaveLength(28);
    expect(diasDelMes('2027-02')[0].columna).toBe(1); // lunes
  });
});
