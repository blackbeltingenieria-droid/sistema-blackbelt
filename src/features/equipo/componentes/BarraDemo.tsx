// features/equipo/componentes/BarraDemo.tsx — herramientas exclusivas de la demostración. No existen en producción.
import { useState } from 'react';
import { Modal, useAvisos } from '../../../components/ui/kit';
import { addMonths } from '../../../lib/autofill';
import { useAuth } from '../../auth/hooks/useAuth';
import { demo, tieneFicha, useHoy } from '../datos/servicio';
import { ESCENARIOS, sembrar, type Escenario } from '../datos/semilla';
import { actividadesActivas, entregablesAprobados, inicioMes, lunes, mesDe, puntualidad, situacion, vencida } from '../dominio/indicadores';
import { costoHoras } from '../dominio/costos';
import { soles } from '../../procesos/areas/modelo';
import { dia, diasHasta, pct } from './comun';

export function BarraDemo() {
  const { user, users, refresh } = useAuth(); const hoy = useHoy(); const avisos = useAvisos();
  const [abierto, abrir] = useState(false); const [escenario, elegir] = useState<Escenario>(demo.escenario()); const [comparar, ver] = useState(false);
  const enLinea = demo.conexion(); const adelanto = demo.adelantado();
  const finMes = diasHasta(addMonths(inicioMes(hoy), 1), hoy);
  function avanzar(dias: number) { try { demo.avanzar(dias); window.location.reload(); } catch (e) { avisos.error((e as Error).message); } }
  const filas = comparar ? (['normal', 'retrasos', 'al_dia'] as Escenario[]).map((k) => {
    const e = sembrar(hoy, k); const mes = mesDe(hoy);
    return { k, atrasados: e.proyectos.filter((p) => situacion(e, p, hoy) === 'atrasado').length, vencidas: actividadesActivas(e).filter((a) => vencida(a, hoy)).length, revisar: e.entregas.filter((x) => x.estado === 'por_revisar').length,
      aprobados: entregablesAprobados(e, mes).length, plazo: puntualidad(e, e.actividades, hoy).pct, costo: costoHoras(e, e.registros.filter((r) => r.fecha >= mes.inicio)).total };
  }) : [];
  return <><aside className="eq-cromo" aria-label="Herramientas de la demostración"><div>
    <strong>Demostración<i> con datos ficticios</i></strong>
    <span className={adelanto || !enLinea ? 'aviso' : undefined}>{dia(hoy)} {hoy.slice(0, 4)}{adelanto ? ` (adelantada ${adelanto} días)` : ''}{enLinea ? '' : '. Sin conexión'}</span>
    <label><i>Ver como </i><select aria-label="Ver como" value={user?.id} onChange={(ev) => void refresh(Number(ev.target.value))}>{users.filter((u) => tieneFicha(u.id)).map((u) => <option key={u.id} value={u.id}>{u.fullName.replace(/^DEMO - /, '')}</option>)}</select></label>
    <button type="button" onClick={() => abrir(true)}>Herramientas</button>
  </div></aside>
  <Modal abierto={abierto} titulo="Herramientas de la demostración" onCerrar={() => abrir(false)} ancho="max-w-2xl"><div className="eq eq-form">
    <h3>Adelantar el tiempo</h3>
    <p className="eq-suave">El equipo de investigación registra, entrega y corrige por su cuenta. Los demás procesos quedan sin registrar, para ver los avisos.</p>
    <div className="eq-acciones"><button type="button" className="eq-btn" onClick={() => avanzar(7)}>Simular una semana</button><button type="button" className="eq-btn" onClick={() => avanzar(finMes)}>Simular el cierre del mes</button></div>
    <h3>Conexión</h3>
    <label className="eq-check"><input type="checkbox" checked={!enLinea} onChange={(ev) => demo.cambiarConexion(!ev.target.checked)} /> Simular que se perdió la conexión</label>
    <h3>Empezar de nuevo</h3>
    <label>Escenario<select value={escenario} onChange={(ev) => elegir(ev.target.value as Escenario)}>{(Object.keys(ESCENARIOS) as Escenario[]).map((k) => <option key={k} value={k}>{ESCENARIOS[k].nombre}</option>)}</select></label>
    <p className="eq-suave">{ESCENARIOS[escenario].descripcion} Se descartan todos los cambios hechos en la demo.</p>
    <div className="eq-acciones"><button type="button" className="eq-btn" onClick={() => { demo.reiniciar(escenario); window.location.assign('/inicio'); }}>Reiniciar con este escenario</button><button type="button" className="eq-btn liso" onClick={() => ver(!comparar)}>{comparar ? 'Ocultar comparación' : 'Comparar escenarios'}</button></div>
    {comparar && <table className="eq-tabla"><thead><tr><th>Escenario</th><th className="num">Proyectos atrasados</th><th className="num">Actividades vencidas</th><th className="num">Por revisar</th><th className="num">Aprobados del mes</th><th className="num">A tiempo</th><th className="num">Costo de horas</th></tr></thead>
      <tbody>{filas.map((f) => <tr key={f.k}><th scope="row">{ESCENARIOS[f.k].nombre}</th><td className="num" data-t="Proyectos atrasados">{f.atrasados}</td><td className="num" data-t="Actividades vencidas">{f.vencidas}</td><td className="num" data-t="Por revisar">{f.revisar}</td><td className="num" data-t="Aprobados del mes">{f.aprobados}</td><td className="num" data-t="A tiempo">{pct(f.plazo)}</td><td className="num" data-t="Costo de horas">{soles(f.costo)}</td></tr>)}</tbody></table>}
    <small>Semana que empieza el {dia(lunes(hoy))}.</small>
  </div></Modal></>;
}
