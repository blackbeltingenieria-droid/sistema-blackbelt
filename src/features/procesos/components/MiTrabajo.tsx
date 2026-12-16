import { DEMO_MODE } from '../../../lib/demo-mode';
import { ResumenIndicador } from './ResumenIndicador';
import { efecto, siguienteParte } from '../domain/guia';
import { formatoValor } from './presentacion';
import { formatos, medicionAsignada } from '../domain/acceso';
import { TABLAS } from '../domain/tablas';
import { areas, asignarPerfil, consultarPerfiles, type Perfil, type Perfiles } from '../services/perfiles';
import { getUserRows, type UserRow } from '../../users/services/user-service';
import { useEffect, useState } from 'react';
import { ArrowUpRight, ArrowRight, CalendarDays, ClipboardCheck, FileText, ListChecks, MessageSquare, UserPlus, Target, ShieldCheck, BookOpen, Send, TriangleAlert, Gauge } from 'lucide-react';
import { useAuth } from '../../auth/hooks/useAuth';
import { monthLabel } from '../../../lib/format';
import { todayIso } from '../../../lib/autofill';
import type { cargarDatos } from '../services/procesos-service';
import type { Indicador } from '../domain/indicadores';
import type { NombreTabla, Registro } from '../domain/tablas';
import { corresponde } from '../domain/revision';
import { pendientes } from '../domain/avisos';
import { RegistroTabla } from './RegistroTabla';
import { COLOR, formato } from './presentacion';

type Datos = Awaited<ReturnType<typeof cargarDatos>>;
type Acceso = [keyof typeof accesos, string];

const perfiles: Record<Perfil, { titular: string; acciones: Acceso[] }> = {
  general: { titular: '', acciones: [] },
  gerencia: { titular: 'henry', acciones: [['seguimiento', 'Objetivo'], ['casos', 'Caso'], ['reuniones', 'Reunión'], ['acuerdos', 'Acuerdo']] },
  calidad: { titular: 'johann', acciones: [['reuniones', 'Reunión'], ['acuerdos', 'Acuerdo'], ['muestreos', 'Muestreo'], ['no_conformidades', 'No conformidad'], ['encuestas', 'Encuesta'], ['reclamos', 'Reclamo']] },
  investigacion: { titular: 'teddy', acciones: [['seguimiento', 'Actividad de alianzas']] },
  marketing: { titular: 'jeferson', acciones: [['contactos', 'Contacto'], ['seguimiento', 'Actividad de marca y marketing']] },
};

const accesos = {
  reuniones: [CalendarDays, 'Reunión', 'Fecha, asistentes y temas tratados'],
  acuerdos: [ListChecks, 'Acuerdo', 'Compromiso de una reunión y plazo'],
  muestreos: [ShieldCheck, 'Muestreo', 'Revisar un avance y anotar hallazgos'],
  no_conformidades: [TriangleAlert, 'No conformidad', 'Describir una falla y su corrección'],
  encuestas: [ClipboardCheck, 'Encuesta', 'Registrar la respuesta de un cliente'],
  reclamos: [MessageSquare, 'Reclamo', 'Anotar un reclamo y su atención'],
  partes: [BookOpen, 'Planificar parte', 'Definir el trabajo y la fecha de entrega'],
  entregas: [Send, 'Registrar entrega', 'Guardar un envío o una corrección'],
  contactos: [UserPlus, 'Contacto', 'Registrar una nueva consulta comercial'],
  casos: [FileText, 'Caso', 'Abrir un expediente y asignar investigador'],
  seguimiento: [Target, 'Objetivo', 'Definir una meta de trabajo y su plazo'],
} as const;

const recorrido: Record<Perfil, string> = {
  investigacion: 'Abra un caso, añada una parte y registre cada envío. Para un aliado, cree una actividad con plazo.',
  marketing: 'Registre cada consulta una vez. Actualice su resultado en la misma ficha y al cierre revise el costo por contrato.',
  gerencia: 'Defina un objetivo o asigne un caso. En Equipo verá qué falta registrar y en Indicadores podrá comparar resultados y metas.',
  calidad: 'Registre una reunión, asigne sus acuerdos y documente los hallazgos de calidad.',
  general: 'Abra sus pendientes y actualice cada encargo. Si necesita registrar actividades de un área, solicite el perfil a Gerencia.',
};

interface Props {
  cambiarMes: (mes: string) => void;
  ir: (vista: string) => void;
  vista: string;
  datos: Datos;
  indicadores: Indicador[];
  mes: string;
  esAdmin: boolean;
  recargar: () => void;
}

export function MiTrabajo({ ir, cambiarMes, vista, datos, indicadores, mes, esAdmin, recargar }: Props) {
  const { user } = useAuth();
  const [formulario, setFormulario] = useState<{ tabla: NombreTabla; valores: Registro } | null>(null);
  const [medirAhora, setMedirAhora] = useState(false);
  const [confirmacion, setConfirmacion] = useState<{ tabla: NombreTabla; fila: Registro } | null>(null);
  const [busqueda, setBusqueda] = useState('');
  const [listado, setListado] = useState<NombreTabla | null>(null);
  const [revision, setRevision] = useState('');
  const [asignados, setAsignados] = useState<Perfiles>({});
  const [cuentas, setCuentas] = useState<UserRow[]>([]);
  const [aviso, setAviso] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [listo, setListo] = useState(false);
  useEffect(() => {
    let vigente = true;
    if (!user) return;
    consultarPerfiles(user).then((lista) => { if (vigente) setAsignados(lista); })
      .catch((e) => { if (vigente) setAviso(e.message); })
      .finally(() => { if (vigente) setListo(true); });
    if (esAdmin) void getUserRows().then((lista) => {
      if (vigente) setCuentas(lista.filter((u) => u.active && (!DEMO_MODE || /^(henry|johann|teddy|jeferson)@/.test(u.email))));
    }).catch(() => { if (vigente) setAviso('No se pudieron consultar las cuentas.'); });
    return () => { vigente = false; };
  }, [esAdmin, user]);
  async function cambiarPerfil(id: number, perfil: Perfil) {
    setGuardando(true);
    setAviso('');
    try {
      await asignarPerfil(user!, id, perfil);
      setAsignados((previos) => ({ ...previos, [id]: perfil }));
      setAviso('Perfil actualizado.');
    } catch (e) {
      setAviso((e as Error).message);
    } finally {
      setGuardando(false);
    }
  }
  if (!user || !listo) return null;
  const nombre = user.fullName.replace(/^DEMO - /, '');
  const rol = esAdmin ? 'gerencia' : asignados[user.id] === 'gerencia' ? 'general' : asignados[user.id] ?? 'general';
  const { titular: clave, acciones } = perfiles[rol];
  const misCasos = datos.casos.filter((c) => c.estado === 'activo' && c.responsable_id === user.id);
  const manuales = indicadores.filter((i) => i.origen === 'manual');
  const titular = /\bjohann\b/i.test(nombre) ? 'Johann' : 'Henry';
  const propias = manuales.filter((i) => esAdmin ? i.responsable.includes(titular) : medicionAsignada(rol, i.cod));
  const faltantes = propias.filter((i) => i.valor === null && corresponde(i.frecuencia, mes));
  const aparte = propias.filter((i) => i.valor === null && !corresponde(i.frecuencia, mes));
  const completas = propias.filter((i) => i.valor !== null);
  function listaMediciones(lista: Indicador[]) {
    return lista.map((i) => (
      <button type="button" key={i.cod} className="mt-1 flex w-full flex-wrap items-center justify-between gap-2 rounded-lg border border-line px-3 py-2 text-left hover:bg-canvas" onClick={() => medir(i)}>
        <span>{i.nombre}<span className="block text-xs text-ink-soft">{i.cod} · {i.frecuencia} · {i.responsable}</span></span>
        <span className={`inline-flex items-center gap-1 font-medium ${COLOR[i.semaforo].texto}`}>{i.valor === null ? 'Registrar' : formato(i) + ' · Editar'}<ArrowUpRight size={15} aria-hidden /></span>
      </button>
    ));
  }
  const alertas = pendientes(datos, todayIso());
  const encargos = alertas.filter(a => a.fila.responsable_id === user.id);
  const primero = encargos[0];
  const vencidos = alertas.filter((a) => a.dias < 0).length;
  const revisiones = [
    { titulo: 'En meta', lista: indicadores.filter(i => i.semaforo === 'verde') },
    { titulo: 'Atención', lista: indicadores.filter(i => i.semaforo === 'amarillo') },
    { titulo: 'Fuera de meta', lista: indicadores.filter((i) => i.semaforo === 'rojo') },
    { titulo: 'Sin datos', lista: indicadores.filter((i) => i.valor === null && corresponde(i.frecuencia, mes)) },
    { titulo: 'Metas provisionales', lista: indicadores.filter((i) => i.metaProvisional) },
    { titulo: 'Sin responsable', lista: indicadores.filter((i) => i.responsable === 'Por definir') },
  ];
  function abrir(tabla: NombreTabla, valores: Registro = {}) {
    setConfirmacion(null);
    setFormulario({ tabla, valores });
  }
  function iniciar(tabla: NombreTabla) {
    if (tabla === 'seguimiento') {
      abrir(tabla, { responsable_id: user?.id, responsable: nombre, tipo: clave === 'henry' ? 'objetivo' : 'actividad',
        ...(clave === 'teddy' ? { indicador: 'E.04.I01' } : {}),
        ...(clave === 'jeferson' ? { indicador: 'E.03.I02' } : {}) });
    } else if (tabla === 'acuerdos' && !datos.reuniones.length) {
      setAviso('Primero registre la reunión. Después podrá vincular el acuerdo.');
      abrir('reuniones');
    } else {
      abrir(tabla);
    }
  }
  function medir(i: Indicador) {
    abrir('mediciones', datos.mediciones?.find((m) => m.indicador === i.cod && m.periodo === mes) ?? { indicador: i.cod, periodo: mes });
  }
  const boton = 'inline-flex min-h-10 items-center gap-1 rounded-lg border border-line bg-paper px-3 text-sm font-medium hover:border-gold';
  const grupo = revisiones.find((r) => r.titulo === revision);
  const disponibles = esAdmin ? Object.keys(TABLAS) as NombreTabla[] : formatos[rol];
  const seleccion = listado ?? disponibles[0];
  const mediciones = esAdmin ? manuales : propias;
  const normalizar = (texto: string) => texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const programadas = propias.filter(i => corresponde(i.frecuencia, mes));
  const automaticos = indicadores.filter(i => ({
    marketing: ['E.03.I01','M.01.I01'], investigacion: ['M.02.I03','M.02.I05'],
    gerencia: ['E.01.I02','M.01.I03'], calidad: ['E.01.I02','E.02.I05'], general: [],
  } as Record<Perfil,string[]>)[rol].includes(i.cod));
  const contactos = datos.contactos.filter(c => c.resultado === 'en_seguimiento');
  const sinCuenta = datos.casos.filter(c => c.estado === 'activo' && !c.responsable_id);
  const anteriores = datos.mediciones?.filter(m => String(m.periodo) < mes && propias.some(i => i.cod === m.indicador))
    .sort((a,b) => String(b.periodo).localeCompare(String(a.periodo))) ?? [];
  const actual = confirmacion?.fila;
  const resultadoVisible = indicadores.find(i => i.cod === actual?.indicador);
  const resultados = [...faltantes, ...aparte, ...completas, ...mediciones.filter((i) => !propias.includes(i))]
    .filter((i) => normalizar(i.cod + ' ' + i.nombre).includes(normalizar(busqueda.trim())));
  return (
    <section aria-label="Mi trabajo">
      {vista === 'equipo' && esAdmin && <div className="rounded-xl border border-line bg-paper p-4">
      {esAdmin && <>
        <h2 className="mb-1 text-lg font-semibold">Cumplimiento de {monthLabel(mes)}</h2>
        <p className="mb-3 text-sm text-ink-soft">Elija un estado para ver resultados y metas. Las metas provisionales son referencias de prueba. Sin datos indica que aún falta información del período.</p>
        <div className="mb-2 grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
          {revisiones.map(({ titulo, lista }) => (
            <button type="button" key={titulo} aria-pressed={revision === titulo} onClick={() => setRevision(revision === titulo ? '' : titulo)}
              className={`rounded-lg border p-3 text-left text-sm ${revision === titulo ? 'border-ink bg-ink text-paper' : 'border-line bg-canvas hover:border-gold'}`}>
              <span className={'block text-xl font-semibold ' + (revision === titulo ? '' : titulo === 'En meta' ? 'text-ok' : titulo === 'Fuera de meta' ? 'text-peligro' : titulo === 'Atención' ? 'text-alerta' : '')}>{lista.length}</span>{titulo}
            </button>
          ))}
        </div>
        <p className="mb-3 text-xs text-ink-soft">Equipo · {vencidos} {vencidos === 1 ? 'compromiso vencido' : 'compromisos vencidos'} · {alertas.filter((a) => !a.fila.responsable_id).length} pendientes sin cuenta de correo vinculada</p>
        {grupo && <div className="mb-4 max-h-72 overflow-y-auto">
          {!grupo.lista.length && <p className="text-sm">Sin indicadores en esta categoría.</p>}
          {grupo.lista.map((i) => (
            <div key={i.cod} className="flex flex-wrap items-center justify-between gap-2 border-t border-line py-2 text-sm">
              <div className="min-w-0 flex-1"><ResumenIndicador indicador={i}/><p className="text-xs text-ink-soft">{i.responsable} · {i.detalle}</p></div>
              {revision === 'Metas provisionales' ?
                <button className={boton} onClick={() => abrir('metas', datos.metas.find((m) => m.indicador === i.cod))}>Revisar meta</button>
                : revision === 'Sin datos' && i.origen === 'manual' ?
                  <button className={boton} onClick={() => medir(i)}>Registrar valor</button>
                  : <button className={boton} onClick={() => abrir('seguimiento', { tipo: i.semaforo === 'rojo' ? 'accion' : 'actividad',
                    indicador: i.cod, periodo: mes, notas: monthLabel(mes) + ' · ' + formato(i) })}>Asignar seguimiento</button>}
            </div>
          ))}
        </div>}
      </>}
      {esAdmin && <section className="mb-4 border-y border-line py-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="mb-1 font-semibold">Seguimiento por responsable</h3>
          <button className="text-sm underline" type="button" onClick={recargar}>Actualizar datos</button>
        </div>
        <p className="mb-3 text-xs text-ink-soft">El resumen cuenta mediciones manuales programadas. Abra cada nombre para ver los resultados y los encargos. El costo de anuncios se comparte entre Henry y Jeferson y se registra una sola vez.</p>
        <div className="grid items-start gap-3 lg:grid-cols-2">
          {cuentas.filter((c) => c.role === 'admin' || c.id === user.id || (asignados[c.id] && asignados[c.id] !== 'general') ||
            alertas.some((a) => a.fila.responsable_id === c.id)).map((cuenta) => {
            const cargo = cuenta.role === 'admin' ? 'gerencia' : asignados[cuenta.id] ?? 'general';
            const encargado = /\bjohann\b/i.test(cuenta.fullName) ? 'Johann' : 'Henry';
            const medidas = manuales.filter((i) => corresponde(i.frecuencia, mes) &&
              (cargo === 'gerencia' ? i.responsable.includes(encargado) : medicionAsignada(cargo, i.cod)));
            const faltan = medidas.filter((i) => i.valor === null);
            const registradas = manuales.filter((i) => i.valor !== null &&
              (cargo === 'gerencia' ? i.responsable.includes(encargado) : medicionAsignada(cargo, i.cod)));
            const evaluables = medidas.filter(i => i.meta && i.valor !== null);
            const automaticas = indicadores.filter(i => i.origen === 'auto' && (
              cargo === 'gerencia' ? i.responsable.includes(encargado) :
              cargo === 'marketing' ? i.responsable.includes('Jeferson') :
              cargo === 'calidad' && i.responsable.includes('Johann')));
            const terminadas = datos.seguimiento.filter((f) => f.responsable_id === cuenta.id && Number(f.avance_pct) === 100 &&
              String(f.periodo || f.fecha_limite).startsWith(mes));
            const tareas = alertas.filter((a) => a.fila.responsable_id === cuenta.id);
            const partes = datos.partes.filter((parte) => String(parte.fecha_comprometida).startsWith(mes) &&
              datos.casos.some((c) => c.id === parte.caso_id && c.responsable_id === cuenta.id) &&
              !datos.entregas.some((e) => e.caso_id === parte.caso_id && e.parte_numero === parte.numero));
            return (
              <details key={cuenta.id} className="rounded-xl border border-line p-3 text-sm">
                <summary className="cursor-pointer">
                  <strong>{cuenta.fullName.replace(/^DEMO - /, '')}</strong> · {areas[cargo]}
                  {!!medidas.length && <span className="my-2 flex flex-wrap gap-2 text-xs font-semibold">
                    <span className="rounded bg-ok-bg px-2 py-1 text-ok">{evaluables.filter(i => i.semaforo === 'verde').length} en meta</span>
                    {evaluables.some(i => i.semaforo === 'amarillo') && <span className="rounded bg-alerta-bg px-2 py-1 text-alerta">{evaluables.filter(i => i.semaforo === 'amarillo').length} en atención</span>}
                    {evaluables.some(i => i.semaforo === 'rojo') && <span className="rounded bg-peligro-bg px-2 py-1 text-peligro">{evaluables.filter(i => i.semaforo === 'rojo').length} fuera de meta</span>}
                    {!!faltan.length && <span className="rounded bg-canvas px-2 py-1">{faltan.length} por registrar</span>}
                    {!!medidas.filter(i => !i.meta && i.valor !== null).length && <span>Hay resultados sin meta</span>}
                  </span>}
                  <span className="mt-1 block text-xs text-ink-soft">
                    {medidas.length > 0 && `${medidas.length - faltan.length}/${medidas.length} mediciones · `}
                    {!!partes.length && <>{partes.length} {partes.length === 1 ? 'entrega sin registrar' : 'entregas sin registrar'} · </>}{tareas.length} {tareas.length === 1 ? 'compromiso abierto' : 'compromisos abiertos'}
                  </span>
                </summary>
                {registradas.map(i => <div className="mt-2 border-t border-line py-2" key={i.cod}>
                  <ResumenIndicador indicador={i}/>
                  <div className="mt-1 flex flex-wrap gap-3">
                    <button className="text-xs underline" onClick={() => medir(i)}>Ver o corregir</button>
                    {tareas.some(a => a.fila.indicador === i.cod && a.fila.tipo === 'accion' && a.fila.periodo === mes)
                      ? <span className="text-xs font-semibold">Corrección en curso</span>
                      : (i.semaforo === 'rojo' || i.semaforo === 'amarillo') && <button className="text-xs font-semibold underline" onClick={() => abrir('seguimiento', {
                      tipo:'accion', indicador:i.cod, periodo:mes, responsable_id:cuenta.id, responsable:cuenta.fullName,
                      titulo:'Revisar ' + i.nombre, notas: monthLabel(mes) + ' · ' + formato(i),
                    })}>Asignar corrección</button>}
                  </div>
                </div>)}
                {!!automaticas.length && <details className="my-3"><summary className="cursor-pointer">Resultados automáticos · {automaticas.length}</summary>
                  {automaticas.map(i => <div key={i.cod} className="border-t border-line py-2"><ResumenIndicador indicador={i}/><p className="text-xs text-ink-soft">{i.detalle}</p></div>)}
                </details>}
                {faltan.map((i) => (
                  <div className="mt-2 border-t border-line pt-2" key={i.cod}>
                    <p>Falta registrar · {i.nombre}</p>
                    <button type="button" className="underline" onClick={() => abrir('seguimiento', {
                      tipo: 'actividad', responsable_id: cuenta.id, responsable: cuenta.fullName, indicador: i.cod,
                      titulo: 'Registrar ' + i.nombre + ' · ' + monthLabel(mes),
                    })}>Solicitar registro</button>
                  </div>
                ))}
                {partes.map((parte) => <p className="mt-2" key={parte.id}>
                  {String(datos.casos.find((c) => c.id === parte.caso_id)?.codigo)} · {String(parte.nombre)} · {String(parte.fecha_comprometida)}
                </p>)}
                {tareas.map((a) => (
                  <button type="button" className="mt-2 block w-full border-t border-line py-2 text-left" key={a.tabla + a.fila.id}
                    onClick={() => abrir(a.tabla, a.fila)}>
                    <span className={a.dias < 0 ? 'text-peligro' : 'text-ink-soft'}>{a.fecha} · </span>
                    {String(a.fila.titulo ?? a.fila.descripcion)} {a.tabla === 'seguimiento' && '· ' + String(a.fila.avance_pct ?? 0) + ' %'} ↗
                  </button>
                ))}
                {!!terminadas.length && <details className="my-3">
                  <summary className="cursor-pointer">Actividades completadas con plazo o periodo este mes · {terminadas.length}</summary>
                  {terminadas.map((f) => <button key={f.id} type="button" className="block py-2 text-left underline"
                    onClick={() => abrir('seguimiento', f)}>{String(f.titulo)}</button>)}
                </details>}
                {!faltan.length && !partes.length && !tareas.length && <p className="mt-2">Sin pendientes programados.</p>}
                <button type="button" className={boton} onClick={() => abrir('seguimiento', {
                  tipo: 'actividad', responsable_id: cuenta.id, responsable: cuenta.fullName,
                })}>Asignar actividad</button>
              </details>
            );
          })}
        </div>
      </section>}
      {esAdmin && <details className="mb-4 border-y border-line py-3 text-sm">
        <summary className="cursor-pointer font-medium">Configurar perfiles del equipo</summary>
        <p className="my-2 text-xs text-ink-soft">El perfil controla qué registros puede consultar y editar cada cuenta.</p>
        {cuentas.filter((cuenta) => cuenta.role !== 'admin' && cuenta.id !== user.id && asignados[cuenta.id] !== 'gerencia').map((cuenta) => (
          <label key={cuenta.id} className="grid items-center gap-2 py-1 sm:grid-cols-2">
            {cuenta.fullName}
            <select disabled={guardando} className="bb-input" value={asignados[cuenta.id] ?? 'general'}
              onChange={(e) => void cambiarPerfil(cuenta.id, e.target.value as Perfil)}>
              {Object.entries(areas).filter(([valor]) => valor !== 'gerencia').map(([valor, etiqueta]) => <option key={valor} value={valor}>{etiqueta}</option>)}
            </select>
          </label>
        ))}
      </details>}
      {aviso && <p role="status" className="mb-2 text-sm">{aviso}</p>}
      </div>}
      {vista === 'archivos' && <>
        <h2 className="bb-display mb-3 text-xl font-semibold">Consultar y editar registros</h2>
        {!!disponibles.length && <label className="mb-4 block max-w-md text-sm">Tipo de registro
          <select className="bb-input mt-1" value={seleccion} onChange={(e) => setListado(e.target.value as NombreTabla)}>
            {disponibles.map((t) => <option key={t} value={t}>{TABLAS[t].titulo}</option>)}
          </select>
        </label>}
        {seleccion && disponibles.includes(seleccion) && <RegistroTabla key={seleccion} tabla={seleccion} filas={datos[seleccion] ?? []}
          casos={datos.casos} reuniones={datos.reuniones} esAdmin={esAdmin} onCambio={recargar} />}
        {!esAdmin && !!completas.length && <div className="rounded-xl border border-line bg-paper p-4 text-sm">
          <h3 className="mb-2 font-semibold">Mis mediciones · {monthLabel(mes)}</h3>{listaMediciones(completas)}
        </div>}
        {!seleccion && <p>Encontrará sus encargos en Pendientes.</p>}
      </>}
      {vista === 'registro' && <>
        {aviso && <p role="status">{aviso}</p>}
        {confirmacion && actual && <div role="status" className="mb-4 rounded-xl border border-line bg-ok-bg p-4 text-sm">
          <strong className="text-ok">Guardado · {TABLAS[confirmacion.tabla].titulo}</strong>
          {confirmacion.tabla === 'mediciones' && resultadoVisible?.valor === Number(actual.valor) && resultadoVisible?.semaforo === 'rojo' &&
            <p className="text-peligro">El dato se guardó y está fuera de meta. Revise la fuente y acuerde con Gerencia cómo corregir el resultado.</p>}
          <p className="mt-1">{efecto[confirmacion.tabla] ?? 'Puede consultarlo en Registros.'}</p>
          <div className="mt-2 flex flex-wrap gap-3">
            <button className="font-semibold underline" onClick={() => abrir(confirmacion.tabla, actual)}>Ver o corregir</button>
            {confirmacion.tabla === 'reuniones' && <button className={boton} onClick={() => abrir('acuerdos',{reunion_id:actual.id})}>Añadir acuerdo a esta reunión</button>}
            {confirmacion.tabla === 'seguimiento' && <button className={boton} onClick={() => ir('avisos')}>Ver pendientes</button>}
            {confirmacion.tabla === 'partes' && !datos.entregas.some(e => e.caso_id === actual.caso_id && e.parte_numero === actual.numero) && <button className={boton} onClick={() => abrir('entregas',{caso_id:actual.caso_id,parte_numero:actual.numero,ronda:1,fecha_comprometida:actual.fecha_comprometida})}>Registrar primer envío</button>}
            {confirmacion.tabla === 'casos' && <button className={boton} onClick={() => ir('equipo')}>Ver equipo</button>}
            {confirmacion.tabla === 'mediciones' && indicadores.filter(i => i.cod === actual.indicador && i.valor === Number(actual.valor)).map(i => <ResumenIndicador indicador={i} key={i.cod}/> )}
            <button className="ml-auto underline" onClick={() => setConfirmacion(null)}>Listo</button>
          </div>
        </div>}
        {medirAhora ? <div className="rounded-xl border border-line bg-paper p-4 text-sm">
          <button type="button" onClick={() => setMedirAhora(false)} className="mb-3 underline">Volver al inicio</button>
          <h3 className="font-semibold">Mediciones de {monthLabel(mes)}</h3>
          <input className="bb-input my-3" type="search" aria-label="Buscar indicador" placeholder="Buscar por nombre o código" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
          {listaMediciones(resultados)}
          {!resultados.length && <p>Pruebe con otro nombre o código.</p>}
        </div> : <>
          <div className="mb-5 flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-ink p-5 text-paper">
            <div className="max-w-xl">
              <p className="text-xs font-semibold uppercase tracking-widest text-gold">{areas[rol]}</p>
              <h2 className="my-1 text-xl font-semibold">{nombre.split(' ')[0]}, {primero ? 'revise su próximo compromiso' : 'empiece aquí'}</h2>
              <p className="text-sm leading-relaxed">{primero ? String(primero.fila.titulo ?? primero.fila.descripcion ?? primero.tipo) + ' · ' + (primero.dias < 0 ? 'Venció ' : 'Vence ') + primero.fecha.split('-').reverse().join('/') : recorrido[rol]}</p>
            </div>
            {primero ? <button className="rounded-lg bg-gold px-4 py-3 text-sm font-semibold text-ink" onClick={() => abrir(primero.tabla, primero.fila)}>Actualizar {primero.tipo.toLowerCase()} →</button>
              : rol === 'marketing' ? <button className={boton + ' text-ink'} onClick={() => iniciar('contactos')}>Registrar consulta →</button>
              : rol === 'investigacion' && misCasos.length === 1 ? <button className={boton + ' text-ink'} onClick={() => document.getElementById('casos-activos')?.scrollIntoView({block:'center'})}>Ver mi caso ↓</button>
              : esAdmin ? <button className={boton + ' text-ink'} onClick={() => ir('equipo')}>Revisar equipo →</button> : null}
          </div>
          <div className="grid items-start gap-5 lg:grid-cols-[1.35fr_1fr]">
          <div className="min-w-0">
          <h2 className="mb-3 text-lg font-semibold">{acciones.length ? '1. Registre lo que hizo' : 'Mis encargos'}</h2>
          {primero && <p className="mb-3 text-sm text-ink-soft">{recorrido[rol]}</p>}
          {rol === 'general' && <button className={boton} onClick={() => ir('avisos')}>Ver mis pendientes ({encargos.length})</button>}
          <div className={acciones.length > 1 ? 'grid gap-2 sm:grid-cols-2' : 'grid gap-2'}>
            {acciones.map(([tabla, texto]) => {
              const [Icono, , ayuda] = accesos[tabla];
              return (
                <button type="button" key={tabla} onClick={() => iniciar(tabla)} aria-label={texto}
                  className="group flex items-center gap-3 rounded-xl border border-line bg-paper p-4 text-left transition hover:border-gold hover:shadow-sm sm:min-h-28">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-canvas text-ink"><Icono size={22} aria-hidden /></span>
                  <span className="flex-1"><strong className="block font-semibold">{texto}</strong>
                    <span className="mt-1 block text-sm text-ink-soft">{tabla === 'seguimiento' && !esAdmin ? rol === 'investigacion' ? 'Anotar el aliado, el compromiso y su plazo' : 'Planificar una tarea de campaña' : ayuda}</span>
                  </span>
                  <ArrowRight size={16} className="shrink-0 text-ink-soft transition group-hover:translate-x-1" aria-hidden />
                </button>
              );
            })}
          </div>
          {esAdmin && !!sinCuenta.length && <div className="mt-4 rounded-xl bg-alerta-bg p-4 text-sm">
            <strong>Casos sin cuenta asignada · {sinCuenta.length}</strong>
            {sinCuenta.map(c => <button className="block py-2 text-left underline" key={String(c.id)} onClick={() => abrir('casos',c)}>{String(c.codigo)} · Vincular cuenta</button>)}
          </div>}
          {rol === 'marketing' && !!contactos.length && <div className="mt-4 rounded-xl border border-line bg-paper p-4 text-sm">
            <strong>Consultas abiertas · {contactos.length}</strong>
            {contactos.slice(0,4).map(c => <button key={String(c.id)} onClick={() => abrir('contactos',c)} className="mt-2 flex w-full justify-between gap-2 border-t border-line py-2 text-left">
              <span>{String(c.nombre)} · {String(c.canal)}</span><span className="underline">{c.fecha_respuesta ? 'Actualizar resultado' : 'Anotar respuesta'}</span>
            </button>)}
            <button className="underline" onClick={() => ir('archivos')}>Buscar en todos los contactos</button>
          </div>}
          {esAdmin && <div className="mt-4 flex flex-wrap gap-2 text-sm">
            <button className={boton} onClick={() => ir('tablero')}>Ver cumplimiento y metas →</button>
            <button className={boton} onClick={() => ir('revision')}>Cerrar el mes →</button>
          </div>}
          {esAdmin && <details className="mt-4 text-sm">
            <summary className="cursor-pointer font-medium">Otros formularios</summary>
            <div className="mt-3 flex flex-wrap gap-2">
              {disponibles.filter((t) => t !== 'mediciones' && !acciones.some(([tabla]) => tabla === t)).map((t) =>
                <button key={t} type="button" className={boton} onClick={() => iniciar(t)}>{TABLAS[t].titulo}</button>)}
            </div>
          </details>}
      {clave === 'teddy' && <div className="mt-3">
        <h3 id="casos-activos" className="text-sm font-semibold">Mis casos activos</h3>
        {!misCasos.length && <p className="text-sm">Aún no tiene casos activos. Pida a Gerencia que vincule su cuenta al caso para poder añadir una parte.</p>}
        {misCasos.map((caso) => (
          <div key={caso.id} className="mt-2 rounded-lg bg-canvas p-3 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <strong>{String(caso.codigo)} · {String(caso.cliente)}</strong>
              <button className={boton} onClick={() => abrir('partes', { caso_id: caso.id, numero: siguienteParte(datos.partes, caso.id) })}>Añadir parte</button>
            </div>
            {datos.partes.filter((parte) => parte.caso_id === caso.id).map((parte) => {
              const envios = datos.entregas.filter((e) => e.caso_id === caso.id && e.parte_numero === parte.numero);
              const ronda = Math.max(0, ...envios.map((e) => Number(e.ronda)));
              const ultimo = envios.find((e) => e.ronda === ronda);
              return (
                <div key={parte.id} className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-2">
                  <span>{String(parte.nombre)} · {String(parte.fecha_comprometida ?? 'Sin plazo')}
                    <small className="block text-ink-soft">{ultimo ? 'Ronda ' + ronda + ' · ' + (ultimo.resultado === 'aceptada' ? 'Aceptada' : ultimo.resultado === 'con_observaciones' ? 'Corregir · ' + String(ultimo.observaciones ?? '') : 'Esperando respuesta') : 'Sin enviar'}</small>
                  </span>
                  <button className={boton} onClick={() => ultimo && ultimo.resultado !== 'con_observaciones'
                    ? abrir('entregas', ultimo)
                    : abrir('entregas', { caso_id: caso.id, parte_numero: parte.numero, ronda: ronda + 1,
                      fecha_comprometida: ronda ? '' : parte.fecha_comprometida })}>
                    {!ultimo ? 'Entregar' : ultimo.resultado === 'con_observaciones' ? 'Enviar corrección' : ultimo.resultado === 'aceptada' ? 'Revisar entrega aceptada' : 'Registrar respuesta'}
                  </button>
                </div>
              );
            })}
          </div>
        ))}
      </div>}
          {!!acciones.length && <button className="mt-4 text-sm underline" onClick={() => ir('archivos')}>Consultar o corregir registros →</button>}
          </div>
          {rol !== 'general' && <aside className="min-w-0 rounded-xl border border-line bg-paper p-4 text-sm">
            <h2 className="text-lg font-semibold">2. Revise sus indicadores</h2>
            <p className="mb-3 text-ink-soft">{monthLabel(mes)} · {rol === 'investigacion' ? 'Solo sus casos asignados' : areas[rol]}</p>
            {automaticos.map(i => <div key={i.cod} className="border-t border-line py-3">
              <ResumenIndicador indicador={i}/>
              <p className="mt-1 text-xs text-ink-soft">Automático · {i.valor !== null ? i.detalle : ({
                'E.03.I01':'Registre una consulta con su canal.', 'M.01.I01':'Actualice la reunión y el resultado del contacto.',
                'M.02.I03':'Registre el primer envío con su plazo.', 'M.02.I05':'Añada los reportes de sus entregas.',
                'E.01.I02':'Se calcula cuando vence un acuerdo.', 'M.01.I03':'Registre la firma y los documentos del contrato.',
                'E.02.I05':'Registre el reclamo y su respuesta.',
              } as Record<string,string>)[i.cod]}</p>
            </div>)}
            <div className="border-t border-line pt-3">
              <strong>{programadas.length ? 'Al cierre · ' + (programadas.length - faltantes.length) + ' de ' + programadas.length + ' mediciones registradas' : 'Sin mediciones programadas este mes'}</strong>
              {!!programadas.length && <progress aria-label="Mediciones registradas" className="mt-2 block h-2 w-full accent-emerald-700" max={programadas.length} value={programadas.length - faltantes.length} />}
              {!!programadas.length && <p className="my-2 text-xs text-ink-soft">Elija un indicador para registrar o corregir su resultado.</p>}
              {[...faltantes,...completas.filter(i => corresponde(i.frecuencia,mes))].map(i => <button key={i.cod} className="mb-2 block w-full rounded-lg bg-canvas p-3 text-left hover:ring-1 hover:ring-gold" onClick={() => medir(i)}>
                <span className="flex justify-between gap-2"><span>{i.nombre}</span><strong className="shrink-0">{i.valor === null ? 'Registrar →' : formato(i) + ' · Editar'}</strong></span>
                <span className={'mt-1 block text-xs ' + COLOR[i.semaforo].texto}>{i.frecuencia} · {i.meta ? (i.metaProvisional ? 'Meta provisional ' : 'Meta ') + (i.sentido === 'menor' ? '≤ ' : '≥ ') + formatoValor(i.meta.verde,i.unidad) : 'Sin meta definida'}{i.valor !== null && i.meta && ' · ' + COLOR[i.semaforo].etiqueta}</span>
              </button>)}
              {!!anteriores.length && <details className="my-3">
                <summary className="cursor-pointer font-medium">Comparar con registros anteriores</summary>
                {propias.map(i => {
                  const previa = anteriores.find(m => m.indicador === i.cod);
                  return previa && <button className="block w-full border-b border-line py-2 text-left" key={i.cod} onClick={() => cambiarMes(String(previa.periodo))}>
                    {i.nombre}<span className="block text-xs text-ink-soft">{monthLabel(String(previa.periodo))} · {formatoValor(Number(previa.valor),i.unidad)} → {monthLabel(mes)} · {formato(i)}</span>
                  </button>;
                })}
              </details>}
              {rol === 'investigacion' && !programadas.length && <p>La evaluación de aliados se registra en junio y diciembre. Cambie el mes para revisar esos cierres.</p>}
              {(esAdmin || rol === 'calidad') && <button className={boton} onClick={() => setMedirAhora(true)}><Gauge size={16}/> Buscar otros indicadores</button>}
            </div>
          </aside>}
          </div>
        </>}
      </>}
      {vista === 'equipo' && esAdmin && <details className="mt-4 border-t border-line pt-3 text-sm">
        <summary className="cursor-pointer font-medium">Mediciones del equipo · {manuales.filter((i) => i.valor !== null).length} de {manuales.length} con dato</summary>
        {listaMediciones(manuales)}
      </details>}
      {formulario && <RegistroTabla confirmacionEnPagina={vista === 'registro'} tabla={formulario.tabla} filas={datos[formulario.tabla] ?? []} casos={rol === 'investigacion' && !esAdmin ? misCasos : datos.casos}
        reuniones={datos.reuniones} esAdmin={esAdmin} abrirCon={formulario.valores} alCerrarFormulario={() => setFormulario(null)} onCambio={(fila) => {
          if (fila) {
            setConfirmacion({ tabla: formulario.tabla, fila });
            setAviso('');
            if (vista === 'registro') {
              if (formulario.tabla === 'mediciones' && fila.periodo && fila.periodo !== mes) cambiarMes(String(fila.periodo));
              document.querySelector('[aria-label="Mi trabajo"]')?.scrollIntoView({block:'start'});
            }
          }
          setBusqueda('');
          setMedirAhora(false);
          recargar();
        }} />}
    </section>
  );
}
