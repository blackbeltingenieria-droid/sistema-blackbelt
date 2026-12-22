// Ventana para registrar o corregir un gasto. La usan «Mi semana», «Mis gastos» y los proyectos de investigación.
import { useEffect, useId, useState } from 'react';
import { getCostCategories } from '../../catalogs/services/catalog-service';
import type { CostCategory } from '../../catalogs/types';
import { Modal } from '../../../components/ui/kit';
import { addDays, addMonths, todayIso } from '../../../lib/autofill';
import { CATEGORIA_PERSONAL } from '../../equipo/dominio/costos';
import { leerAdjunto, type GastoNuevo } from './gastosDemo';

const VACIO: GastoNuevo = { concepto: '', importe: '', fecha: '', categoria: 0, metodo: '', numero: '', operacion: '' };
export function FormGasto({ titulo, inicial, observacion, deProyecto, enBase, adjunto, onCerrar, guardar }: { titulo: string; /** Producción: el archivo completo va a la base y la fecha queda en este mes (AAAA-MM). */ enBase?: string; adjunto?: string | null; deProyecto?: boolean; inicial?: GastoNuevo; observacion?: string; onCerrar: () => void; guardar: (g: GastoNuevo, archivo?: File) => void | Promise<void> }) {
  const hoy = todayIso(); const id = useId();
  const [g, poner] = useState<GastoNuevo>(inicial ?? { ...VACIO, fecha: hoy });
  const [archivo, adjuntar] = useState<File>(); const [categorias, cargar] = useState<CostCategory[]>([]);
  useEffect(() => { getCostCategories().then(cargar).catch(() => avisar('No se pudieron cargar las categorías.')); }, []);
  const [error, avisar] = useState(''); const [ocupado, bloquear] = useState(false);
  const editar = (c: Partial<GastoNuevo>) => { poner((previo) => ({ ...previo, ...c })); avisar(''); };
  return <Modal abierto titulo={titulo} onCerrar={onCerrar} ancho="max-w-lg">
    <form className="eq eq-form" onSubmit={async (e) => {
      e.preventDefault(); e.stopPropagation(); if (ocupado) return; bloquear(true);
      try { await guardar(g, archivo); onCerrar(); } catch (err) { avisar((err as Error).message); bloquear(false); }
    }}>
      {observacion && <p className="eq-nota alerta"><b>Lo que debe corregir:</b> {observacion}</p>}
      <label>¿En qué se gastó?<input required minLength={3} maxLength={140} data-autofocus value={g.concepto} onChange={(e) => editar({ concepto: e.target.value })} placeholder="Ej. Impresión de encuestas" /></label>
      <div className="eq-dos">
        <label>Monto (S/)<input type="number" required min=".01" step=".01" inputMode="decimal" value={g.importe} onChange={(e) => editar({ importe: e.target.value })} /></label>
        <label>Fecha del gasto<input type="date" required min={enBase && `${enBase}-01`} max={enBase && enBase < hoy.slice(0, 7) ? addDays(`${addMonths(`${enBase}-01`, 1)}`, -1) : hoy} value={g.fecha} onChange={(e) => editar({ fecha: e.target.value })} /></label>
      </div>
      <label>Categoría<select required value={g.categoria || ''} onChange={(e) => editar({ categoria: +e.target.value })}><option value="">Seleccione</option>{categorias.filter((c) => !deProyecto || c.id !== CATEGORIA_PERSONAL).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
      <div className="eq-dos">
        <label>Forma de pago<select value={g.metodo} onChange={(e) => editar({ metodo: e.target.value })}><option value="">Sin especificar</option>{['Transferencia', 'Efectivo', 'Yape', 'Tarjeta', 'Plin'].map((m) => <option key={m} value={m.toUpperCase()}>{m}</option>)}</select></label>
        <label>N.º de operación (opcional)<input maxLength={60} value={g.operacion ?? ''} onChange={(e) => editar({ operacion: e.target.value })} /></label>
      </div>
      <label>N.º de comprobante (opcional)<input maxLength={50} value={g.numero} onChange={(e) => editar({ numero: e.target.value })} /></label>
      <label htmlFor={id}>Comprobante (opcional)</label>
      <input id={id} type="file" accept=".pdf,.jpg,.jpeg,.png" onChange={async (e) => { const f = e.target.files?.[0]; if (!f) return; if (enBase) { adjuntar(f); return; } try { editar({ archivo: await leerAdjunto(f) }); } catch (err) { avisar((err as Error).message); } }} />
      <small>{archivo ? `Adjunto: ${archivo.name}` : g.archivo ? `Adjunto: ${g.archivo.nombre}` : adjunto ? `Ya tiene ${adjunto}. Elija otro solo si debe cambiarlo.` : 'PDF, JPG o PNG de hasta 5 MB.'}</small>
      {error && <p role="alert" className="eq-error">{error}</p>}
      <button className="eq-btn pri" disabled={ocupado}>{ocupado ? 'Guardando…' : 'Enviar para validar'}</button>
    </form>
  </Modal>;
}
