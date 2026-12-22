// features/equipo/paginas/AvisosPage.tsx — vista previa de los avisos por correo. En la demo nunca se envía nada.
import { useState } from 'react';
import { CalendarClock, CircleAlert, Mail, MailCheck, Send } from 'lucide-react';
import { Cara, Vacio } from '../../../components/ui/visual';
import { useAvisos } from '../../../components/ui/kit';
import { addDays } from '../../../lib/autofill';
import { avisosDelDia, informeSemanal } from '../dominio/avisos';
import { lunes } from '../dominio/indicadores';
import { demo } from '../datos/servicio';
import { useGerencia } from '../componentes/useGerencia';
import { Chip, Dato, dia, nombreDe, Pagina, Panel, useYo } from '../componentes/comun';

export function AvisosPage() {
  const { yo, e, hoy } = useYo(); const { calculo } = useGerencia(); const avisos = useAvisos(); const [falla, simularFalla] = useState(false);
  const deHoy = avisosDelDia(e, hoy, calculo?.datos); const proximo = lunes(hoy) === hoy ? hoy : addDays(lunes(hoy), 7);
  const informe = informeSemanal(e, hoy, calculo?.datos); const envios = [...e.envios].reverse();
  const faltan = deHoy.filter((a) => !e.envios.some((x) => x.clave === a.clave && x.estado === 'simulado'));
  function enviar() { try { demo.enviarAvisos(yo.id, calculo?.datos, falla); avisos.ok(faltan.length ? 'Envío simulado. No salió ningún correo.' : 'No había avisos nuevos: no se repite ninguno.'); } catch (err) { avisos.error((err as Error).message); } }
  return <Pagina titulo="Avisos y reportes" bajada="Un correo al día como máximo. Aquí solo se simula." acciones={<button type="button" className="eq-btn pri" onClick={enviar}><Send size={19} aria-hidden />Simular el envío de hoy</button>}>
    <dl className="eq-datos cifras"><Dato nombre="Avisos de hoy" icono={Mail} tono="azul">{deHoy.length}</Dato><Dato nombre="Por enviar" icono={Send} tono="dorado">{faltan.length}</Dato><Dato nombre="Enviados (simulados)" icono={MailCheck} tono="verde">{envios.filter((x) => x.estado === 'simulado').length}</Dato><Dato nombre="Próximo informe" texto icono={CalendarClock} tono="morado">{dia(proximo)}<small>08:00</small></Dato></dl>
    <Panel titulo="Informe del lunes para Henry y Johann"><ul className="eq-filas">{informe.map((l) => { const decide = l.startsWith('Decidir: '); const t = (decide ? l.slice(9) : l).replace(/^./, (c) => c.toUpperCase()); return <li key={l} className="!justify-start !flex-nowrap"><span className={`ic ${decide ? 'kpi-rojo' : 'kpi-azul'}`}>{decide ? <CircleAlert size={20} aria-hidden /> : <Mail size={20} aria-hidden />}</span><div className="grid">{decide && <b>Por decidir</b>}<span>{t}</span></div></li>; })}</ul></Panel>
    <Panel titulo={`Avisos de hoy: ${deHoy.length}`}>
      {!deHoy.length ? <Vacio de="listo" titulo="Nadie tiene avisos hoy" /> : <ul className="eq-filas">{deHoy.map((a) => <li key={a.clave}><div className="!flex items-start !gap-3"><Cara nombre={nombreDe(e, a.personaId)} /><div className="grid gap-1 min-w-0"><b>{nombreDe(e, a.personaId)}</b><small>{a.asunto}</small><details><summary>Ver el correo</summary><ul className="eq-historial">{a.lineas.map((l) => <li key={l}>{l}</li>)}</ul></details></div></div>{e.envios.some((x) => x.clave === a.clave && x.estado === 'simulado') ? <Chip tono="ok">Enviado (simulado)</Chip> : <Chip>Por enviar</Chip>}</li>)}</ul>}
      <label className="eq-check"><input type="checkbox" checked={falla} onChange={(ev) => simularFalla(ev.target.checked)} /> Simular que falla el primer envío</label></Panel>
    <Panel titulo="Registro de envíos">{!envios.length ? <Vacio de="avisos" titulo="Todavía no hay envíos" /> : <table className="eq-tabla"><thead><tr><th>Destinatario</th><th>Fecha</th><th className="num">Intentos</th><th>Resultado</th></tr></thead><tbody>{envios.map((x) => <tr key={x.clave}><th scope="row">{nombreDe(e, x.personaId)}<small>{x.asunto}</small></th><td data-t="Fecha">{dia(x.fecha)}, {x.fecha.slice(11, 16)}</td><td className="num" data-t="Intentos">{x.intentos}</td><td data-t="Resultado"><Chip tono={x.estado === 'simulado' ? 'ok' : 'peligro'}>{x.estado === 'simulado' ? 'Simulado' : x.error}</Chip></td></tr>)}</tbody></table>}</Panel>
  </Pagina>;
}
