// Gastos propios que Gerencia aún no valida: se corrigen aquí, sin volver a registrarlos.
import { useEffect, useState } from 'react';
import { PencilLine } from 'lucide-react';
import { useAvisos } from '../../../components/ui/kit';
import { corregir, misGastos, type GastoPanel, type GastoPropio } from './gastos';
import { fecha, soles } from './modelo';
import { FormGasto } from './FormGasto';
import '../../equipo/equipo.css';

export function MisGastosReal({ movimientos, refrescar }: { movimientos: GastoPanel[]; refrescar: () => void }) {
  const [lista, poner] = useState<GastoPropio[]>([]); const [editando, editar] = useState<GastoPropio | null>(null); const [error, fallar] = useState(''); const avisos = useAvisos();
  useEffect(() => { let vive = true; misGastos().then((l) => { if (vive) { poner(l); fallar(''); } }).catch((e) => { if (vive) fallar((e as Error).message); }); return () => { vive = false; }; }, [movimientos]);
  if (error) return <p role="alert" className="eq-error">{error}</p>;
  if (!lista.length) return null;
  return <section className="eq eq-panel" aria-label="Mis gastos sin validar">
    <h3>Mis gastos sin validar</h3>
    <ul className="eq-filas">{lista.map((g) => <li key={g.id} className={g.observacion ? 'alerta' : ''}>
      <div><b>{g.concepto}, {soles(g.importe)}</b><small>{fecha(g.fecha)}. {g.observacion ? `Observado: ${g.observacion}` : 'Pendiente de validación'}</small></div>
      <button type="button" className="eq-btn" onClick={() => editar(g)}><PencilLine size={18} aria-hidden />Corregir</button></li>)}</ul>
    {editando && <FormGasto titulo="Corregir gasto" enBase={editando.mes} adjunto={editando.nombre} observacion={editando.observacion ?? undefined} onCerrar={() => editar(null)}
      inicial={{ concepto: editando.concepto, importe: String(editando.importe), fecha: editando.fecha, categoria: editando.categoria, metodo: editando.metodo ?? '', numero: editando.numero ?? '', operacion: editando.operacion ?? '' }}
      guardar={async (g, archivo) => { await corregir(editando, g, archivo); avisos.ok('Gasto corregido. Gerencia lo revisará de nuevo.'); refrescar(); }} />}
  </section>;
}
