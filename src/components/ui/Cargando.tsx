// components/ui/Cargando.tsx
// Esqueleto de carga: bloques grises animados con la forma aproximada del contenido (en vez de «Cargando…»).
// `tipo`: 'pagina' (cifras + tabla), 'lista' (filas) o 'linea' (una línea corta).

export function Cargando({ tipo = 'pagina', texto = 'Cargando' }: { tipo?: 'pagina' | 'lista' | 'linea'; texto?: string }) {
  if (tipo === 'linea') return <span className="inline-block bb-esqueleto h-4 w-32 align-middle" role="status" aria-label={texto} />;
  return (
    <div role="status" aria-label={texto} aria-busy="true" className="space-y-4 py-2">
      {tipo === 'pagina' && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="bg-paper border border-line rounded-card p-4 space-y-2">
              <div className="bb-esqueleto h-3 w-20" /><div className="bb-esqueleto h-6 w-28" />
            </div>
          ))}
        </div>
      )}
      <div className="bg-paper border border-line rounded-card p-4 space-y-3">
        {[92, 78, 85, 64, 88].map((w, i) => <div key={i} className="bb-esqueleto h-5" style={{ width: `${w}%` }} />)}
      </div>
    </div>
  );
}
