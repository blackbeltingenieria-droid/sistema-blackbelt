// Bandeja única de gastos que nacen en Procesos o Investigación. Validar u observar es exclusivo de Gerencia (Henry o Johann).
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAvisos, useDialogos } from '../../../components/ui/kit';
import { requiereRevision } from '../../movements/domain/operaciones';
import { useAuth } from '../../auth/hooks/useAuth';
import type { Adjunto, MovementRow } from '../../movements/types';
import { useEquipo, useFicha } from '../../equipo/datos/servicio';
import { puede } from '../../equipo/dominio/permisos';
import { anularGasto, areaDe, estado, porValidar, revisar } from './gastosDemo';
import { estructura, fecha, soles } from './modelo';
import '../../equipo/equipo.css';

function descargar(a: Adjunto) { const l = document.createElement('a'); l.href = a.datos!; l.download = a.nombre; l.click(); }

export function BandejaGastosDemo({ rows, refetch, mes }: { rows: MovementRow[]; refetch: () => void; mes: string }) {
  const { user } = useAuth(); const yo = useFicha(user?.id); const equipo = useEquipo(user?.id);
  const avisos = useAvisos(); const dialogo = useDialogos(); const [ocupado, bloquear] = useState(0);
  if (!yo || !puede(yo, 'ver_costos')) return null;
  const decide = puede(yo, 'validar_gasto');
  const deProcesos = rows.filter((m) => m.procesoDemo);
  const pendientes = deProcesos.filter(porValidar).sort((a, b) => Number(!!a.procesoDemo!.observacion) - Number(!!b.procesoDemo!.observacion) || a.movement_date.localeCompare(b.movement_date));
  const resueltos = deProcesos.filter((m) => !porValidar(m) && (!mes || m.mes === mes));
  const listos = pendientes.filter((m) => !m.procesoDemo!.observacion);
  function hacer(id: number, accion: () => void, exito: string) {
    if (ocupado) return; bloquear(id);
    try { accion(); avisos.ok(exito); refetch(); } catch (e) { avisos.error((e as Error).message); } finally { bloquear(0); }
  }
  const quien = (m: MovementRow) => equipo.personas.find((p) => p.id === m.procesoDemo!.personaId)?.nombre ?? m.procesoDemo!.persona;
  const ficha = (m: MovementRow) => {
    const v = m.procesoDemo!; const proyecto = equipo.proyectos.find((p) => p.id === v.proyectoId); const coincide = porValidar(m) && requiereRevision(m, rows);
    return <li key={m.id} className={v.observacion ? 'alerta' : ''}>
      <div><b>{m.detail}, {soles(m.amount)}</b>
        <small>{quien(m)}. {estructura.find((g) => g.code === areaDe(m))?.name}{proyecto ? `, ${proyecto.nombre}` : ''}. {fecha(m.movement_date)}{m.operacion ? `. Operación ${m.operacion}` : '. Sin número de operación'}</small>
        <span className={`eq-chip ${v.anulado ? '' : m.status === 'VALIDADO' ? 'ok' : 'alerta'}`}>{estado(m)}</span>
        {v.observacion && <p>Observación enviada: {v.observacion}</p>}
        {v.anulado && <p>Motivo: {v.anulado}</p>}
        {coincide && <p>Coincide con otro gasto. Revíselo en «Gastos coincidentes» antes de validar.</p>}
        {v.archivo && (v.archivo.datos ? <button type="button" className="eq-btn liso" onClick={() => descargar(v.archivo!)}>Ver comprobante: {v.archivo.nombre}</button> : <small>Comprobante: {v.archivo.nombre}. En la demo no se guarda el archivo completo si pesa más de 300 KB.</small>)}
        {!!v.historial?.length && <details><summary>Historial</summary><ol className="eq-historial">{v.historial.map((h, i) => <li key={i}>{fecha(h.fecha.slice(0, 10))}: {equipo.personas.find((p) => p.id === h.actorId)?.nombre ?? 'Sin dato'}. {h.accion}{h.detalle && `. ${h.detalle}`}</li>)}</ol></details>}
      </div>
      {decide && !v.anulado && <div className="eq-acciones">
        {porValidar(m) && !v.observacion && <button type="button" className="eq-btn pri" disabled={coincide || ocupado === m.id} onClick={() => hacer(m.id, () => revisar(user!.id, m.id), `${m.detail}: validado. Ya cuenta en el costo.`)}>Validar</button>}
        {porValidar(m) && <button type="button" className="eq-btn" onClick={async () => { const t = await dialogo.pedirTexto({ titulo: 'Observar el gasto', etiqueta: '¿Qué debe corregir?', minimo: 5, boton: 'Enviar observación' }); if (t) hacer(m.id, () => revisar(user!.id, m.id, t), 'Observación enviada al responsable.'); }}>Observar</button>}
        <button type="button" className="eq-btn liso" onClick={async () => { const t = await dialogo.pedirTexto({ titulo: v.existente ? 'Quitar el vínculo' : 'Anular el gasto', texto: 'No se borra: queda en el historial y deja de contar.', etiqueta: 'Motivo', minimo: 5, boton: 'Confirmar', peligro: true }); if (t) hacer(m.id, () => anularGasto(user!.id, m.id, t), 'Hecho. El historial se conserva.'); }}>{v.existente ? 'Quitar vínculo' : 'Anular'}</button>
      </div>}
    </li>;
  };
  return <section className="eq eq-panel" id="gastos-por-validar" aria-label="Gastos por validar">
    <div className="eq-cab"><h2>Gastos por validar</h2><Link className="eq-btn liso" to={`/procesos?vista=areas&mes=${mes}`}>Ver costos por área</Link></div>
    <p className="eq-suave">{listos.length ? `${listos.length} por decidir, ${soles(listos.reduce((s, m) => s + m.amount, 0))}. ` : 'No hay gastos por decidir. '}{pendientes.length - listos.length ? `${pendientes.length - listos.length} en espera de corrección. ` : ''}{!decide && 'Solo Gerencia puede validar u observar.'}</p>
    {!!pendientes.length && <ul className="eq-filas">{pendientes.map(ficha)}</ul>}
    {!!resueltos.length && <details><summary>Resueltos {mes ? 'del mes' : ''} ({resueltos.length})</summary><ul className="eq-filas">{resueltos.map(ficha)}</ul></details>}
  </section>;
}
