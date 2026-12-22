// Gastos propios que aún no están validados: el responsable corrige lo observado sin volver a registrarlo.
import { useState } from 'react';
import { useAvisos, useDialogos } from '../../../components/ui/kit';
import { todayIso } from '../../../lib/autofill';
import type { EnrichedMovement } from '../../movements/types';
import { alcanceGastos } from '../../equipo/datos/servicio';
import { anularGasto, corregirGasto, estado, porValidar } from './gastosDemo';
import { fecha, soles } from './modelo';
import { FormGasto } from './FormGasto';
import '../../equipo/equipo.css';

export function MisGastos({ usuario, movimientos, refrescar }: { usuario: number; movimientos: EnrichedMovement[]; refrescar: () => void }) {
  const [editando, editar] = useState<EnrichedMovement | null>(null);
  const avisos = useAvisos(); const dialogo = useDialogos();
  const nombre = alcanceGastos(usuario).nombre;
  const mios = movimientos.filter((m) => porValidar(m) && (m.procesoDemo!.personaId ? m.procesoDemo!.personaId === usuario : nombre.startsWith(m.procesoDemo!.persona)))
    .sort((a, b) => Number(!!b.procesoDemo!.observacion) - Number(!!a.procesoDemo!.observacion));
  if (!mios.length) return null;
  return <section className="eq eq-panel" aria-label="Mis gastos sin validar">
    <h3>Mis gastos sin validar</h3>
    <ul className="eq-filas">{mios.map((m) => <li key={m.id} className={m.procesoDemo!.observacion ? 'alerta' : ''}>
      <div><b>{m.detail}, {soles(m.amount)}</b><small>{fecha(m.movement_date)}. {estado(m)}{m.procesoDemo!.observacion ? `: ${m.procesoDemo!.observacion}` : ''}</small></div>
      <div className="eq-acciones">
        {!m.procesoDemo!.existente && <button type="button" className="eq-btn" onClick={() => editar(m)}>Corregir</button>}
        <button type="button" className="eq-btn liso" onClick={async () => {
          const motivo = await dialogo.pedirTexto({ titulo: m.procesoDemo!.existente ? 'Quitar el vínculo' : 'Anular el gasto', etiqueta: 'Motivo', minimo: 5, boton: 'Confirmar', peligro: true });
          if (!motivo) return;
          try { anularGasto(usuario, m.id, motivo); avisos.ok('Listo. El historial se conserva.'); refrescar(); } catch (e) { avisos.error((e as Error).message); }
        }}>{m.procesoDemo!.existente ? 'Quitar vínculo' : 'Anular'}</button>
      </div></li>)}</ul>
    {editando && <FormGasto titulo="Corregir gasto" deProyecto={!!editando.procesoDemo!.proyectoId} observacion={editando.procesoDemo!.observacion} onCerrar={() => editar(null)}
      inicial={{ concepto: editando.detail ?? '', importe: String(editando.amount), fecha: editando.movement_date, categoria: editando.cost_category_id, metodo: editando.payment_method ?? '', numero: editando.voucher_number ?? '', operacion: editando.operacion ?? '' }}
      guardar={(g) => { corregirGasto(usuario, editando.id, g, todayIso()); avisos.ok('Gasto corregido. Gerencia lo revisará de nuevo.'); refrescar(); }} />}
  </section>;
}
