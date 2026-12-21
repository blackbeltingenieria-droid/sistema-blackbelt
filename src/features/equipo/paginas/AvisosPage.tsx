// features/equipo/paginas/AvisosPage.tsx — vista previa de los avisos por correo. En la demo nunca se envía nada.
import { useState } from 'react';
import { useAvisos } from '../../../components/ui/kit';
import { addDays } from '../../../lib/autofill';
import { avisosDelDia, informeSemanal } from '../dominio/avisos';
import { lunes } from '../dominio/indicadores';
import { demo } from '../datos/servicio';
import { useGerencia } from '../componentes/useGerencia';
import { Chip, dia, nombreDe, Pagina, Panel, plural, useYo } from '../componentes/comun';

export function AvisosPage() {
  const { yo, e, hoy } = useYo(); const { calculo } = useGerencia(); const avisos = useAvisos(); const [falla, simularFalla] = useState(false);
  const deHoy = avisosDelDia(e, hoy, calculo?.datos); const proximo = lunes(hoy) === hoy ? hoy : addDays(lunes(hoy), 7);
  const informe = informeSemanal(e, hoy, calculo?.datos); const envios = [...e.envios].reverse();
  const faltan = deHoy.filter((a) => !e.envios.some((x) => x.clave === a.clave && x.estado === 'simulado'));
  function enviar() { try { demo.enviarAvisos(yo.id, calculo?.datos, falla); avisos.ok(faltan.length ? 'Envío simulado. No salió ningún correo.' : 'No había avisos nuevos: no se repite ninguno.'); } catch (err) { avisos.error((err as Error).message); } }
  return <Pagina titulo="Avisos y reportes" bajada="Un correo por persona y día, como máximo, y solo si hay algo que hacer. Aquí se simulan: no se envía ninguno." acciones={<button type="button" className="eq-btn pri" onClick={enviar}>Simular el envío de hoy</button>}>
    <Panel titulo={`Informe del lunes para Henry y Johann`}><p className="eq-suave">Vista previa con los datos de hoy. Se enviaría el {dia(proximo)} a las 08:00, hora de Perú.</p><ul className="eq-filas">{informe.map((l) => <li key={l}><div>{l.startsWith('Decidir: ') ? <><b>Por decidir</b><span>{l.slice(9).replace(/^./, (c) => c.toUpperCase())}</span></> : l}</div></li>)}</ul></Panel>
    <Panel titulo={`Avisos de hoy: ${deHoy.length}`}><label className="eq-check"><input type="checkbox" checked={falla} onChange={(ev) => simularFalla(ev.target.checked)} /> Simular que falla el primer envío</label>
      {!deHoy.length ? <p className="eq-vacio">Nadie tiene avisos hoy.</p> : <ul className="eq-filas">{deHoy.map((a) => <li key={a.clave}><div><b>{nombreDe(e, a.personaId)}</b><small>{a.asunto}</small><details><summary>{plural(a.lineas.length, 'línea', 'líneas')}</summary><ul className="eq-historial">{a.lineas.map((l) => <li key={l}>{l}</li>)}</ul></details></div>{e.envios.some((x) => x.clave === a.clave && x.estado === 'simulado') ? <Chip tono="ok">Enviado (simulado)</Chip> : <Chip>Por enviar</Chip>}</li>)}</ul>}</Panel>
    <Panel titulo="Registro de envíos">{!envios.length ? <p className="eq-vacio">Todavía no se simuló ningún envío.</p> : <table className="eq-tabla"><thead><tr><th>Destinatario</th><th>Fecha</th><th className="num">Intentos</th><th>Resultado</th></tr></thead><tbody>{envios.map((x) => <tr key={x.clave}><th scope="row">{nombreDe(e, x.personaId)}<small>{x.asunto}</small></th><td data-t="Fecha">{dia(x.fecha)}, {x.fecha.slice(11, 16)}</td><td className="num" data-t="Intentos">{x.intentos}</td><td data-t="Resultado"><Chip tono={x.estado === 'simulado' ? 'ok' : 'peligro'}>{x.estado === 'simulado' ? 'Simulado' : x.error}</Chip></td></tr>)}</tbody></table>}</Panel>
  </Pagina>;
}
