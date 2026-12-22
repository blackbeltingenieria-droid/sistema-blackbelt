// Días de un mes con su columna en un calendario que empieza el lunes (1 a 7).
export function diasDelMes(mes: string): { fecha: string; columna: number }[] {
  const [a, m] = mes.split('-').map(Number);
  return Array.from({ length: new Date(Date.UTC(a, m, 0)).getUTCDate() }, (_, i) => {
    const d = new Date(Date.UTC(a, m - 1, i + 1));
    return { fecha: d.toISOString().slice(0, 10), columna: ((d.getUTCDay() + 6) % 7) + 1 };
  });
}
