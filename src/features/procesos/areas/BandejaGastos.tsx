// Bandeja de gastos que nacen en Procesos (producción). Gerencia los valida u observa; validar los cuenta una sola vez.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Eye, FileDown } from 'lucide-react';
import { useAvisos, useDialogos } from '../../../components/ui/kit';
import { Chip } from '../../equipo/componentes/comun';
import { requiereRevision } from '../../movements/domain/operaciones';
import { useAuth } from '../../auth/hooks/useAuth';
import { useValidaGastos } from '../../equipo/datos/servicio';
import type { MovementRow } from '../../movements/types';
import { NOMBRES } from '../domain/mapa';
import { descargar, estado, revisar } from './gastos';
import { estructura, fecha, grupoDe, soles } from './modelo';

export function BandejaGastos({ rows, refetch, mes }: { rows: MovementRow[]; refetch: () => void; mes: string }) {
  const { user } = useAuth(); const decide = useValidaGastos(user?.id); const avisos = useAvisos(); const dialogo = useDialogos(); const [ocupado, bloquear] = useState(0);
  const deProcesos = rows.filter((m) => m.vinculo);
  if (user?.role !== 'admin' || !deProcesos.length) return null;
  // Los pendientes de otros meses también se muestran: si no, nadie los vería.
  const pendientes = deProcesos.filter((m) => m.status === 'BORRADOR').sort((a, b) => Number(!!a.vinculo!.observacion) - Number(!!b.vinculo!.observacion) || a.movement_date.localeCompare(b.movement_date));
  const resueltos = deProcesos.filter((m) => m.status !== 'BORRADOR' && (!mes || m.mes === mes)); const listos = pendientes.filter((m) => !m.vinculo!.observacion);
  async function resolver(m: MovementRow, motivo = '') {
    if (ocupado) return; bloquear(m.id);
    try { await revisar(m, motivo); avisos.ok(motivo ? 'Observación enviada al responsable.' : `${m.detail}: validado. Ya cuenta en el costo.`); refetch(); }
    catch (e) { avisos.error((e as Error).message); } finally { bloquear(0); }
  }
  const ficha = (m: MovementRow) => {
    const v = m.vinculo!; const pendiente = m.status === 'BORRADOR'; const coincide = pendiente && requiereRevision(m, rows);
    return <li key={m.id} className={pendiente && v.observacion ? 'alerta' : ''}>
      <div><b>{m.detail}, {soles(m.amount)}</b>
        <small>{v.persona}. {estructura.find((g) => g.code === grupoDe(m.areaCode))?.name}, {NOMBRES[v.tarea.split('/')[1]]}. {fecha(m.movement_date)}{m.operacion ? `. Operación ${m.operacion}` : '. Sin número de operación'}</small>
        <Chip tono={m.status === 'VALIDADO' ? 'ok' : 'alerta'}>{estado(m)}</Chip>
        {pendiente && v.observacion && <p>Observación enviada: {v.observacion}</p>}
        {coincide && <p>Coincide con otro gasto. Revíselo en «Gastos coincidentes» antes de validar.</p>}
        {v.nombre && <button type="button" className="eq-btn liso" style={{ justifySelf: 'start' }} onClick={() => descargar(m.id).catch((e) => avisos.error((e as Error).message))}><FileDown size={18} aria-hidden />Descargar {v.nombre}</button>}
      </div>
      {decide && pendiente && <div className="eq-acciones">
        {!v.observacion && <button type="button" className="eq-btn pri" disabled={coincide || ocupado === m.id} onClick={() => void resolver(m)}><Check size={18} aria-hidden />Validar</button>}
        <button type="button" className="eq-btn" disabled={ocupado === m.id} onClick={async () => { const t = await dialogo.pedirTexto({ titulo: 'Observar el gasto', etiqueta: '¿Qué debe corregir?', minimo: 5, boton: 'Enviar observación' }); if (t) void resolver(m, t.slice(0, 220)); }}><Eye size={18} aria-hidden />Observar</button>
      </div>}
    </li>;
  };
  return <section className="eq eq-panel" id="gastos-por-validar" aria-label="Gastos por validar">
    <div className="eq-cab"><h2>Gastos por validar</h2><Link className="eq-btn liso" to={`/procesos?vista=areas&mes=${mes}`}>Ver costos por área</Link></div>
    <p className="eq-suave">{listos.length ? `${listos.length} por decidir, ${soles(listos.reduce((s, m) => s + m.amount, 0))}. ` : 'No hay gastos por decidir. '}{pendientes.length > listos.length && `${pendientes.length - listos.length} en espera de corrección.`}</p>
    {!!pendientes.length && <ul className="eq-filas">{pendientes.map(ficha)}</ul>}
    {!!resueltos.length && <details><summary>Resueltos {mes ? 'del mes' : ''} ({resueltos.length})</summary><ul className="eq-filas">{resueltos.map(ficha)}</ul></details>}
  </section>;
}
