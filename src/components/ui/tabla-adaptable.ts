// components/ui/tabla-adaptable.ts
// Tablas → tarjetas en el celular (< 640 px). Pone en cada celda el nombre de su columna (data-label),
// tomado del <thead>, y la clase `bb-tabla` (estilos en tipografia.css) hace el resto.
// Uso:  const ref = useTablaAdaptable();   <table ref={ref} className="bb-tabla …">
import { useLayoutEffect, useRef } from 'react';

export function useTablaAdaptable() {
  const ref = useRef<HTMLTableElement>(null);
  useLayoutEffect(() => {
    const t = ref.current;
    if (!t) return;
    const cabeceras = Array.from(t.querySelectorAll('thead tr:last-child th')).map((th) => th.textContent?.trim() ?? '');
    t.querySelectorAll('tbody > tr, tfoot > tr').forEach((tr) => {
      Array.from(tr.children).forEach((td, i) => {
        if (td.hasAttribute('colspan')) return;
        td.setAttribute('data-label', cabeceras[i] ?? '');
      });
    });
  });
  return ref;
}
