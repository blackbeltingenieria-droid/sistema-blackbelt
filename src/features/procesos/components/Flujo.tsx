// Paso a paso: en qué va cada proyecto, consulta o campaña y qué toca ahora. Solo el paso actual tiene botón.
import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Check, CircleCheck, Clock, FolderPlus, Lock, Megaphone, Plus, RotateCcw } from 'lucide-react';
import { Modal } from '../../../components/ui/kit';
import { Vacio } from '../../../components/ui/visual';
import { addDays } from '../../../lib/autofill';
import { useAuth } from '../../auth/hooks/useAuth';
import { Chip, dia, plazo, plural } from '../../equipo/componentes/comun';
import { ID } from '../../equipo/datos/escenario';
import type { Datos } from '../domain/indicadores';
import { cumple, flujoCampana, flujoCaso, flujoConsulta, LIMITE, limites, llevaReportes, PASOS_CAMPANA, PASOS_CASO, PASOS_CONSULTA, type Avance, type Campana, type EstadoParte } from '../domain/flujo';
import { TABLAS, type Registro } from '../domain/tablas';
import { PRESENTACION } from '../../../lib/demo-mode';
import { cuentas } from '../areas/remoto';
import { crearCampana, leerFlujo, pasoCampana, prepararEntrega, type EstadoFlujo } from '../services/flujo-service';
import { guardar } from '../services/procesos-service';
import './flujo.css';

const SERVICIOS = TABLAS.casos.campos.find((c) => c.key === 'servicio')!.opciones!;
const servicio = (v: unknown) => SERVICIOS.find((s) => s.valor === v)?.texto.replace(/^SV-\d+\s*[·:.-]?\s*/, '') ?? 'Servicio por definir';
const texto = (f: FormData, k: string) => String(f.get(k) ?? '').trim();
const numero = (f: FormData, k: string) => (texto(f, k) ? Number(texto(f, k)) : NaN);
type Vista = 'proyectos' | 'consultas' | 'campanas';
const VISTAS: Record<Vista, string> = { proyectos: 'Investigación', consultas: 'Consultas', campanas: 'Campañas' };
interface Tarjeta { id: string; titulo: string; detalle: string; avance: Avance<string>; ahora: ReactNode; alerta?: string; boton?: string; espera?: string; abrir?: () => void; extra?: ReactNode; orden: string }
interface Ventana { titulo: string; boton: string; cuerpo: ReactNode; enviar: (f: FormData) => Promise<void>; otro?: { texto: string; enviar: (f: FormData) => Promise<void> } }

function Pasos({ avance }: { avance: Avance<string> }) {
  return <ol className="fl-pasos">{avance.pasos.map((p, i) => <li key={p.id} className={p.estado} aria-current={p.estado === 'actual' ? 'step' : undefined}>
    <i aria-hidden>{p.estado === 'hecho' ? <Check size={18} strokeWidth={3} /> : i + 1}</i><span>{p.nombre}<span className="sr-only">{p.estado === 'hecho' ? ', listo' : p.estado === 'actual' ? ', ahora' : ', después'}</span></span></li>)}</ol>;
}

export function Flujo({ datos, gerente, persona, hoy, recargar }: { datos: Datos; gerente: boolean; persona: string; hoy: string; recargar: () => void }) {
  const { user } = useAuth(); const [e, fijar] = useState<EstadoFlujo>(); const [falla, fallar] = useState('');
  const leer = useCallback(() => leerFlujo(datos).then((x) => { fijar({ ...x }); fallar(''); }, (x: Error) => fallar(x.message)), [datos]);
  useEffect(() => { void leer(); }, [leer]);
  const vistas: Vista[] = gerente ? ['proyectos', 'consultas', 'campanas'] : persona === 'Jeferson' ? ['consultas', 'campanas'] : ['proyectos'];
  const [vista, ver] = useState<Vista>(vistas[0]); const [paso, filtrar] = useState(''); const [todas, mostrar] = useState(false); const [ventana, abrir] = useState<Ventana | null>(null); const [aviso, avisar] = useState('');
  if (!user) return null;
  if (falla) return <p role="alert">{falla} <button type="button" className="enlace" onClick={() => void leer()}>Reintentar</button></p>;
  if (!e) return <p>Cargando el flujo…</p>;
  const { borradores, campanas } = e; const listo = (m: string) => { avisar(m); void leer(); recargar(); };
  const elegir = (v: Vista) => { ver(v); filtrar(''); mostrar(false); avisar(''); };

  // ─── Investigación
  function proyecto(c: Registro): Tarjeta {
    const f = flujoCaso(c, datos.partes, datos.entregas, borradores); const p = f.parte; const lim = limites(c); const ultima = f.borrador?.mediciones.at(-1); const alta = !!ultima && !cumple(c, ultima); const nombre = String(p?.fila.nombre ?? '');
    const soloGerencia = (f.actual === 'contrato' || f.actual === 'cierre') && !gerente; const entrega = p?.ultimo;
    const agregarParte = () => { const n = Math.max(0, ...f.partes.map((x) => Number(x.fila.numero))) + 1; abrir({ titulo: 'Agregar parte', boton: 'Guardar parte',
      cuerpo: <><label>Parte {n}<input name="nombre" required maxLength={120} placeholder="Ej. Marco teórico" /></label><label>Fecha prometida<input name="fecha" type="date" required min={String(c.fecha_contrato).slice(0, 10)} /></label></>,
      enviar: async (d) => { await guardar(user!, 'partes', { caso_id: c.id, numero: n, nombre: texto(d, 'nombre'), fecha_comprometida: texto(d, 'fecha') }); listo('Parte agregada.'); } }); };
    const acciones: Record<string, () => void> = {
      contrato: () => abrir({ titulo: 'Contrato', boton: 'Contrato listo', cuerpo: <>
        <label>Fecha de firma<input name="fecha" type="date" required max={hoy} defaultValue={hoy} /></label>
        <label className="eq-check"><input type="checkbox" name="completo" required /> Firmado, con cotización y cronograma</label>
        {llevaReportes(c) && <div className="eq-dos"><label>Similitud máxima (%)<input name="sim" type="number" min="0" max="100" required defaultValue={LIMITE} /></label><label>IA máxima (%)<input name="ia" type="number" min="0" max="100" required defaultValue={LIMITE} /></label><small>Según la universidad del cliente.</small></div>}</>,
        enviar: async (d) => { await guardar(user!, 'casos', { id: c.id, fecha_contrato: texto(d, 'fecha'), fecha_inicio: texto(d, 'fecha'), contrato_cotizacion_cronograma: d.has('completo'), ...(llevaReportes(c) ? { sim_max: numero(d, 'sim'), ia_max: numero(d, 'ia') } : {}) }); listo('Contrato listo. Ya se puede planificar.'); } }),
      plan: agregarParte,
      revision: () => abrir({ titulo: `Revisar: ${nombre}`, boton: 'Revisión lista', cuerpo: <><label className="eq-check"><input type="checkbox" name="ok" required /> Contenido, citas y formato revisados</label>{entrega && <p className="eq-nota alerta"><b>El cliente pidió:</b> {String(entrega.observaciones ?? 'corregir')}</p>}</>,
        enviar: async () => { await prepararEntrega(user!, datos, c, { revision: true }); listo('Revisión lista.'); } }),
      reportes: () => abrir({ titulo: `Similitud e IA: ${nombre}`, boton: 'Guardar reportes', cuerpo: <>
        {!!f.borrador?.mediciones.length && <p className="eq-nota alerta">Antes: {f.borrador.mediciones.map((m) => `${m.sim} % y ${m.ia} %`).join(', luego ')}. Límite: {lim.sim} % y {lim.ia} %.</p>}
        <div className="eq-dos"><label>Similitud, Turnitin (%)<input name="sim" type="number" min="0" max="100" step="any" required /></label><label>IA, JustDone (%)<input name="ia" type="number" min="0" max="100" step="any" required /></label></div>
        <label className="eq-check"><input type="checkbox" name="archivado" required /> Guardé los dos reportes en la carpeta</label></>,
        enviar: async (d) => { const m = { sim: numero(d, 'sim'), ia: numero(d, 'ia'), archivado: d.has('archivado') }; await prepararEntrega(user!, datos, c, m); listo(cumple(c, { ...m, fecha: hoy }) ? 'Dentro del límite. Ya puede entregar.' : 'Pasa el límite: corrija el texto y mida otra vez.'); } }),
      envio: () => abrir({ titulo: `Entregar: ${nombre}`, boton: 'Registrar entrega', cuerpo: <>{ultima && <p className="eq-nota ok">Similitud {ultima.sim} %, IA {ultima.ia} %. Dentro del límite.</p>}<label>Fecha de entrega<input name="fecha" type="date" required max={hoy} defaultValue={hoy} /></label></>,
        enviar: async (d) => { await guardar(user!, 'entregas', { caso_id: c.id, parte_numero: p!.fila.numero, ronda: p!.ronda, fecha_envio: texto(d, 'fecha'), fecha_comprometida: p!.ronda === 1 ? p!.fila.fecha_comprometida : null, revision_tecnica: true, sim_pct: ultima?.sim ?? null, ia_pct: ultima?.ia ?? null, reportes_archivados: !!ultima, resultado: 'pendiente' }); listo('Entrega registrada. Falta la respuesta del cliente.'); } }),
      respuesta: () => abrir({ titulo: `Respuesta: ${nombre}`, boton: 'El cliente aceptó', cuerpo: <label>Qué pidió cambiar (solo si observó)<textarea name="obs" rows={3} maxLength={500} /></label>,
        enviar: async () => { await guardar(user!, 'entregas', { ...entrega!, resultado: 'aceptada' }); listo('Parte aceptada. Se abrió el paso siguiente.'); },
        otro: { texto: 'Pidió cambios', enviar: async (d) => { if (texto(d, 'obs').length < 5) throw Error('Anote qué pidió cambiar.'); await guardar(user!, 'entregas', { ...entrega!, resultado: 'con_observaciones', observaciones: texto(d, 'obs') }); listo('Anotado. La corrección vuelve a revisión y a sus dos reportes.'); } } }),
      cierre: () => abrir({ titulo: 'Cerrar proyecto', boton: 'Cerrar proyecto', cuerpo: <label className="eq-check"><input type="checkbox" name="ok" required /> El cliente dio su conformidad</label>,
        enviar: async () => { await guardar(user!, 'casos', { id: c.id, estado: 'cerrado', fecha_cierre: hoy, conformidad_registrada: true }); listo('Proyecto cerrado.'); } }),
    };
    const NOMBRE: Record<string, string> = { contrato: 'Registrar contrato', plan: 'Agregar parte', revision: 'Revisar documento', reportes: alta ? 'Medir otra vez' : 'Anotar similitud e IA', envio: 'Registrar entrega', respuesta: 'Anotar respuesta', cierre: 'Cerrar proyecto' };
    const E: Record<EstadoParte, ReactNode> = { aceptada: <Chip tono="ok" icono={CircleCheck}>Aceptada</Chip>, espera: <Chip tono="alerta" icono={Clock}>Espera respuesta</Chip>, corregir: <Chip tono="alerta" icono={RotateCcw}>Por corregir</Chip>, en_curso: <Chip>En curso</Chip>, bloqueada: <Chip icono={Lock}>Después</Chip> };
    const limite = p?.fila.fecha_comprometida ? String(p.fila.fecha_comprometida).slice(0, 10) : '';
    return { id: `p${c.id}`, titulo: String(c.cliente), detalle: `${servicio(c.servicio)}, ${String(c.responsable)}`, avance: f, orden: f.actual === 'contrato' ? '0' : limite || '9', boton: soloGerencia ? undefined : NOMBRE[f.actual ?? ''], espera: soloGerencia ? 'Lo completa Gerencia' : undefined, abrir: acciones[f.actual ?? ''],
      alerta: f.actual === 'reportes' && alta ? `Similitud ${ultima!.sim} % e IA ${ultima!.ia} %: el límite es ${lim.sim} % y ${lim.ia} %` : undefined,
      ahora: f.actual === 'contrato' ? 'Sin contrato no se empieza.' : f.actual === 'cierre' ? 'Todas las partes aceptadas.' : p ? <><b>{nombre}</b> Parte {String(p.fila.numero)} de {f.partes.length}{p.ronda > 1 ? `, corrección ${p.ronda - 1}` : ''}{limite && p.ronda === 1 && f.actual !== 'respuesta' ? `, ${plazo(limite, hoy)}` : ''}</> : 'Defina la primera parte y su fecha.',
      extra: f.partes.length ? <details><summary>Ver {plural(f.partes.length, 'parte', 'partes')}</summary><ul className="fl-partes">{f.partes.map((x) => <li key={Number(x.fila.id)}><span><b>{String(x.fila.numero)}. {String(x.fila.nombre)}</b>
        <small>{x.ultimo ? `Entregada el ${dia(String(x.ultimo.fecha_envio))}${x.ultimo.sim_pct != null ? `. Similitud ${x.ultimo.sim_pct} %, IA ${x.ultimo.ia_pct} %` : ''}` : x.fila.fecha_comprometida ? `Para el ${dia(String(x.fila.fecha_comprometida))}` : 'Sin fecha'}</small></span>{E[x.estado]}</li>)}</ul>
        {f.actual !== 'plan' && <button type="button" className="linea" onClick={agregarParte}><Plus size={18} aria-hidden />Agregar parte</button>}</details> : undefined };
  }

  // ─── Marketing
  function consulta(c: Registro): Tarjeta {
    const f = flujoConsulta(c); const guardarla = async (x: Registro, m: string) => { await guardar(user!, 'contactos', { ...c, ...x }); listo(m); }; const dioDia = String(c.fecha_contacto).slice(0, 10);
    const acciones: Record<string, () => void> = {
      respuesta: () => abrir({ titulo: `Responder a ${c.nombre}`, boton: 'Ya se respondió', cuerpo: <label>¿Cuándo se respondió?<input name="cuando" type="datetime-local" required max={`${hoy}T23:59`} defaultValue={`${hoy}T09:00`} /></label>, enviar: (d) => guardarla({ fecha_respuesta: new Date(texto(d, 'cuando')).toISOString() }, 'Respuesta anotada.') }),
      reunion: () => abrir({ titulo: `Reunión con ${c.nombre}`, boton: 'Reunión realizada', cuerpo: <><label>Fecha<input name="fecha" type="date" required min={dioDia} max={hoy} defaultValue={hoy} /></label><label>¿Qué necesita?<textarea name="necesita" rows={3} required maxLength={500} /></label></>, enviar: (d) => guardarla({ meet_realizado: true, fecha_meet: texto(d, 'fecha'), problematica: texto(d, 'necesita') }, 'Reunión anotada.') }),
      resultado: () => abrir({ titulo: `Resultado de ${c.nombre}`, boton: 'Contrató', cuerpo: <label>Motivo (solo si no contrató)<input name="motivo" maxLength={200} /></label>, enviar: () => guardarla({ resultado: 'contratado' }, 'Contratado. Gerencia ya puede abrir el proyecto.'),
        otro: { texto: 'No contrató', enviar: (d) => { if (!texto(d, 'motivo')) throw Error('Anote el motivo.'); return guardarla({ resultado: 'no_cerrado', motivo_no_cierre: texto(d, 'motivo') }, 'Resultado anotado.'); } } }),
    };
    return { id: `c${c.id}`, titulo: String(c.nombre), detalle: `Llegó por ${TABLAS.contactos.campos.find((x) => x.key === 'canal')!.opciones!.find((o) => o.valor === c.canal)?.texto ?? 'otro medio'}`, avance: f, orden: dioDia, ahora: <>Escribió el {dia(dioDia)}</>, boton: { respuesta: 'Anotar respuesta', reunion: 'Anotar reunión', resultado: 'Anotar resultado' }[String(f.actual)], abrir: acciones[f.actual ?? ''] };
  }
  function campana(c: Campana): Tarjeta {
    const f = flujoCampana(c); const dar = async (d: Partial<Campana>, m: string) => { await pasoCampana(user!, datos, c.id, f.actual!, d); listo(m); };
    const acciones: Record<string, () => void> = {
      diseno: () => abrir({ titulo: `Diseño: ${c.nombre}`, boton: 'Enviar a aprobación', cuerpo: <>{c.observacion && <p className="eq-nota alerta"><b>Qué cambiar:</b> {c.observacion}</p>}<label>Enlace de la pieza<input name="pieza" type="url" required placeholder="https://" /></label></>, enviar: (d) => dar({ pieza: texto(d, 'pieza') }, 'Enviado a Gerencia.') }),
      aprobacion: () => abrir({ titulo: `Aprobar: ${c.nombre}`, boton: 'Aprobar', cuerpo: <><p>Presupuesto: <b>S/ {c.presupuesto.toFixed(2)}</b>. <a className="underline" href={/^https:\/\//.test(c.pieza) ? c.pieza : undefined} target="_blank" rel="noopener noreferrer">Ver la pieza</a></p><label>Qué debe cambiar (solo si observa)<textarea name="obs" rows={3} maxLength={500} /></label></>, enviar: () => dar({}, 'Aprobada. Ya se puede publicar.'), otro: { texto: 'Pedir cambios', enviar: (d) => dar({ observacion: texto(d, 'obs') }, 'Observación enviada.') } }),
      publicacion: () => abrir({ titulo: `Publicar: ${c.nombre}`, boton: 'Ya se publicó', cuerpo: <label>Fecha de publicación<input name="fecha" type="date" required min={c.aprobada!} max={hoy} defaultValue={hoy} /></label>, enviar: (d) => dar({ publicada: texto(d, 'fecha') }, 'Publicación anotada.') }),
      medicion: () => abrir({ titulo: `Resultado: ${c.nombre}`, boton: 'Guardar resultado', cuerpo: <div className="eq-dos"><label>Consultas recibidas<input name="consultas" type="number" min="0" step="1" required /></label><label>Inversión usada (S/)<input name="gasto" type="number" min="0" step=".01" required /></label><small>El gasto se registra aparte, en Mi día.</small></div>, enviar: (d) => dar({ consultas: numero(d, 'consultas'), gasto: numero(d, 'gasto') }, 'Resultado guardado.') }),
      cierre: () => abrir({ titulo: `Cerrar: ${c.nombre}`, boton: 'Cerrar campaña', cuerpo: <label>¿Qué hará en la próxima?<textarea name="aprende" rows={3} required maxLength={500} /></label>, enviar: (d) => dar({ aprendizaje: texto(d, 'aprende') }, 'Campaña cerrada.') }),
    };
    const espera = f.actual === 'aprobacion' && !gerente;
    return { id: `m${c.id}`, titulo: c.nombre, detalle: c.canal, avance: f, orden: c.limite, espera: espera ? 'La aprueba Gerencia' : undefined, abrir: acciones[f.actual ?? ''], alerta: f.actual === 'diseno' && c.observacion ? c.observacion : undefined,
      boton: espera ? undefined : { diseno: 'Enviar diseño', aprobacion: 'Revisar y aprobar', publicacion: 'Anotar publicación', medicion: 'Anotar resultado', cierre: 'Cerrar campaña' }[String(f.actual)],
      ahora: c.consultas !== null ? <>{plural(c.consultas, 'consulta', 'consultas')} con S/ {c.gasto!.toFixed(2)}{c.consultas > 0 && <>, S/ {(c.gasto! / c.consultas).toFixed(2)} cada una</>}</> : c.publicada ? <>Publicada el {dia(c.publicada)}</> : <>Presupuesto: S/ {c.presupuesto.toFixed(2)}</> };
  }

  const conjunto = { proyectos: datos.casos.filter((c) => c.estado !== 'cancelado').map(proyecto), consultas: vista === 'consultas' ? datos.contactos.map(consulta) : [], campanas: campanas.map(campana) }[vista];
  const abiertas = conjunto.filter((t) => t.avance.actual).sort((a, b) => (vista === 'consultas' ? b.orden.localeCompare(a.orden) : a.orden.localeCompare(b.orden)));
  const nombres: Record<string, string> = { proyectos: PASOS_CASO, consultas: PASOS_CONSULTA, campanas: PASOS_CAMPANA }[vista]; const cuantas = (p: string) => abiertas.filter((t) => t.avance.actual === p).length; const mayor = Math.max(1, ...Object.keys(nombres).map(cuantas));
  const elegidas = paso ? abiertas.filter((t) => t.avance.actual === paso) : abiertas; const visibles = todas ? elegidas : elegidas.slice(0, 6); const terminadas = conjunto.length - abiertas.length;
  const contratados = datos.contactos.filter((c) => c.resultado === 'contratado' && !datos.casos.some((x) => x.contacto_id === c.id));

  const nuevoProyecto = () => abrir({ titulo: 'Nuevo proyecto', boton: 'Abrir proyecto', cuerpo: <>
    {!!contratados.length && <label>Consulta que contrató<select name="contacto"><option value="">Otra persona</option>{contratados.map((c) => <option key={Number(c.id)} value={Number(c.id)}>{String(c.nombre)}</option>)}</select></label>}
    <label>Cliente<input name="cliente" maxLength={120} placeholder="Solo si no eligió una consulta" /></label>
    <label>Servicio<select name="servicio" required>{SERVICIOS.map((s) => <option key={s.valor} value={s.valor}>{s.texto}</option>)}</select></label><label>A cargo de<select name="quien"><option>Teddy</option><option>Henry</option></select></label></>,
    enviar: async (d) => {
      const contacto = contratados.find((c) => Number(c.id) === numero(d, 'contacto')); const cliente = String(contacto?.nombre ?? texto(d, 'cliente')); if (!cliente) throw Error('Elija la consulta o escriba el cliente.');
      const anio = hoy.slice(0, 4); const n = Math.max(0, ...datos.casos.map((c) => Number(String(c.codigo).match(new RegExp(`^INV-${anio}-(\\d+)$`))?.[1] ?? 0))) + 1; const quien = texto(d, 'quien');
      await guardar(user, 'casos', { codigo: `INV-${anio}-${String(n).padStart(3, '0')}`, cliente, contacto_id: contacto?.id ?? null, servicio: texto(d, 'servicio'), responsable: quien, responsable_id: PRESENTACION ? (quien === 'Teddy' ? ID.teddy : ID.henry) : cuentas[quien as 'Teddy' | 'Henry'], estado: 'activo' }); listo('Proyecto abierto. Falta el contrato.');
    } });
  const nuevaConsulta = () => abrir({ titulo: 'Nueva consulta', boton: 'Guardar consulta', cuerpo: <><label>Nombre<input name="nombre" required maxLength={120} /></label><label>¿Por dónde escribió?<select name="canal">{TABLAS.contactos.campos.find((c) => c.key === 'canal')!.opciones!.map((o) => <option key={o.valor} value={o.valor}>{o.texto}</option>)}</select></label></>,
    enviar: async (d) => { await guardar(user, 'contactos', { nombre: texto(d, 'nombre'), canal: texto(d, 'canal'), fecha_contacto: new Date().toISOString(), meet_realizado: false, resultado: 'en_seguimiento' }); listo('Consulta guardada. Ahora respóndale.'); } });
  const nuevaCampana = () => abrir({ titulo: 'Nueva campaña', boton: 'Guardar plan', cuerpo: <><label>Nombre<input name="nombre" required maxLength={80} /></label><label>Objetivo<input name="objetivo" required maxLength={140} placeholder="Ej. Recibir 15 consultas" /></label>
    <div className="eq-dos"><label>Canal<select name="canal"><option>Facebook</option><option>Instagram</option><option>TikTok</option><option>WhatsApp</option></select></label><label>Presupuesto (S/)<input name="presupuesto" type="number" min="0" step=".01" required /></label></div><label>Hasta cuándo<input name="limite" type="date" required min={hoy} defaultValue={addDays(hoy, 15)} /></label></>,
    enviar: async (d) => { await crearCampana(user, datos, { nombre: texto(d, 'nombre'), objetivo: texto(d, 'objetivo'), canal: texto(d, 'canal'), presupuesto: numero(d, 'presupuesto'), limite: texto(d, 'limite') }); listo('Plan guardado. Ahora el diseño.'); } });
  const nuevo = { proyectos: gerente ? nuevoProyecto : null, consultas: nuevaConsulta, campanas: nuevaCampana }[vista]; const NUEVO = { proyectos: 'Nuevo proyecto', consultas: 'Nueva consulta', campanas: 'Nueva campaña' }[vista];

  return <div className="fl">
    <div className="fila"><h2>¿Qué paso sigue?</h2>
      {vistas.length > 1 && <div className="bt-tabs" role="group" aria-label="Elegir flujo">{vistas.map((v) => <button type="button" key={v} aria-pressed={v === vista} onClick={() => elegir(v)}>{VISTAS[v]}</button>)}</div>}
      {nuevo && <button type="button" className="linea" onClick={nuevo}>{vista === 'proyectos' ? <FolderPlus size={20} aria-hidden /> : vista === 'campanas' ? <Megaphone size={20} aria-hidden /> : <Plus size={20} aria-hidden />}{NUEVO}</button>}</div>
    <div className="fl-mapa" role="group" aria-label="Filtrar por paso">{Object.entries(nombres).map(([p, n], i) => { const k = cuantas(p); return <button type="button" key={p} aria-pressed={paso === p} disabled={!k} onClick={() => { filtrar(paso === p ? '' : p); mostrar(false); }}>
      <span className="col" aria-hidden><i style={{ height: `${k ? 12 + (88 * k) / mayor : 0}%` }} /></span><b>{k}</b><span>{i + 1}. {n}</span></button>; })}</div>
    {aviso && <p className="eq-nota ok" role="status">{aviso}</p>}
    {!elegidas.length ? <Vacio de="listo" titulo="No hay nada abierto aquí" /> : <ul className="fl-lista">{visibles.map((t) => <li key={t.id} className="fl-ficha" aria-label={t.titulo}>
      <div className="cab"><span><h3>{t.titulo}</h3><small>{t.detalle}</small></span>{t.boton ? <button type="button" className="linea" onClick={t.abrir}>{t.boton}</button> : t.espera && <Chip tono="alerta" icono={Clock}>{t.espera}</Chip>}</div>
      <Pasos avance={t.avance} /><p className="ahora">{t.ahora}</p>{t.alerta && <p className="eq-nota alerta">{t.alerta}</p>}{t.extra}</li>)}</ul>}
    <div className="acciones">{elegidas.length > visibles.length && <button type="button" className="linea" onClick={() => mostrar(true)}>Ver los {elegidas.length}</button>}{terminadas > 0 && <small>{plural(terminadas, 'terminado', 'terminados')}, no se muestran aquí.</small>}</div>
    {ventana && <Paso ventana={ventana} cerrar={() => abrir(null)} />}
  </div>;
}

function Paso({ ventana, cerrar }: { ventana: Ventana; cerrar: () => void }) {
  const [error, fallo] = useState(''); const [ocupado, bloquear] = useState(false);
  async function correr(f: FormData, hacer: Ventana['enviar']) { if (ocupado) return; bloquear(true); fallo(''); try { await hacer(f); cerrar(); } catch (e) { fallo((e as Error).message); bloquear(false); } }
  return <Modal abierto titulo={ventana.titulo} onCerrar={cerrar} ancho="max-w-lg"><form className="eq eq-form" onSubmit={(e: FormEvent<HTMLFormElement>) => { e.preventDefault(); void correr(new FormData(e.currentTarget), ventana.enviar); }}>
    {ventana.cuerpo}{error && <p role="alert" className="eq-error">{error}</p>}
    <div className="eq-acciones"><button className="eq-btn pri" disabled={ocupado}>{ventana.boton}</button>{ventana.otro && <button type="button" className="eq-btn" disabled={ocupado} onClick={(e) => void correr(new FormData(e.currentTarget.form!), ventana.otro!.enviar)}>{ventana.otro.texto}</button>}</div>
  </form></Modal>;
}
