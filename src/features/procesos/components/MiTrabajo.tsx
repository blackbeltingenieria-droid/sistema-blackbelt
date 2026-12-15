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
  gerencia: { titular: 'henry', acciones: [['seguimiento', 'Objetivo'], ['acuerdos', 'Acuerdo'], ['contactos', 'Contacto'], ['casos', 'Caso']] },
  calidad: { titular: 'johann', acciones: [['reuniones', 'Reunión'], ['acuerdos', 'Acuerdo'], ['muestreos', 'Muestreo'], ['no_conformidades', 'No conformidad'], ['encuestas', 'Encuesta'], ['reclamos', 'Reclamo']] },
  investigacion: { titular: 'teddy', acciones: [['seguimiento', 'Actividad de alianzas'], ['partes', 'Planificar parte'], ['entregas', 'Registrar entrega']] },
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

const instrucciones: Record<Perfil, [string, string]> = {
  investigacion: ['Gestión de alianzas e investigación', 'Registre cada compromiso con un aliado y su plazo. En Mis casos activos, añada una parte antes de registrar su entrega. En junio y diciembre, divida los trabajos conformes entre el total con aliados y multiplique por 100.'],
  marketing: ['Marca y marketing', 'Registre cada consulta una sola vez con su canal de origen. Planifique las campañas como actividades. Al cierre del mes, divida el gasto en Ads entre los contratos de Ads. Si no hubo contratos, deje el costo sin dato y avise a Gerencia.'],
  gerencia: ['Gerencia', 'Asigne cada caso a un investigador y cada compromiso a un responsable. En Equipo revise las mediciones faltantes y los plazos por persona. En Indicadores compare los resultados con sus metas.'],
  calidad: ['Procesos y calidad', 'Registre primero la reunión y luego sus acuerdos con responsable y fecha. Documente los hallazgos del muestreo y revise las correcciones en Pendientes.'],
  general: ['Mis asignaciones', 'Abra Pendientes, seleccione su encargo y actualice el avance. Si falta un permiso, solicite a Gerencia que revise su perfil en Equipo.'],
};

interface Props {
  verPendientes: () => void;
  vista: string;
  datos: Datos;
  indicadores: Indicador[];
  mes: string;
  esAdmin: boolean;
  recargar: () => void;
}

export function MiTrabajo({ verPendientes, vista, datos, indicadores, mes, esAdmin, recargar }: Props) {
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
      if (vigente) setCuentas(lista.filter((u) => u.active));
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
  const propias = manuales.filter((i) => esAdmin ? i.responsable.includes('Henry') : medicionAsignada(rol, i.cod));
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
  const resultados = [...faltantes, ...aparte, ...completas, ...mediciones.filter((i) => !propias.includes(i))]
    .filter((i) => normalizar(i.cod + ' ' + i.nombre).includes(normalizar(busqueda.trim())));
  return (
    <section aria-label="Mi trabajo">
      {vista === 'equipo' && esAdmin && <div className="rounded-xl border border-line bg-paper p-4">
      {esAdmin && <>
        <div className="mb-2 grid grid-cols-2 gap-2 lg:grid-cols-4">
          {revisiones.map(({ titulo, lista }) => (
            <button type="button" key={titulo} aria-pressed={revision === titulo} onClick={() => setRevision(revision === titulo ? '' : titulo)}
              className={`rounded-lg border p-3 text-left text-sm ${revision === titulo ? 'border-ink bg-ink text-paper' : 'border-line bg-canvas hover:border-gold'}`}>
              <span className="block text-xl font-semibold">{lista.length}</span>{titulo}
            </button>
          ))}
        </div>
        <p className="mb-3 text-xs text-ink-soft">Equipo · {vencidos} {vencidos === 1 ? 'compromiso vencido' : 'compromisos vencidos'} · {alertas.filter((a) => !a.fila.responsable_id).length} pendientes sin cuenta de correo vinculada</p>
        {grupo && <div className="mb-4 max-h-72 overflow-y-auto">
          {!grupo.lista.length && <p className="text-sm">Sin indicadores en esta categoría.</p>}
          {grupo.lista.map((i) => (
            <div key={i.cod} className="flex flex-wrap items-center justify-between gap-2 border-t border-line py-2 text-sm">
              <div>{i.cod} · {i.nombre}<p className="text-xs text-ink-soft">{i.responsable} · {i.frecuencia} · {formato(i)}</p></div>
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
        <p className="mb-3 text-xs text-ink-soft">Mediciones programadas para {monthLabel(mes)}, entregas del mes y compromisos abiertos de cualquier fecha.</p>
        <div className="grid items-start gap-3 lg:grid-cols-2">
          {cuentas.filter((c) => c.id === user.id || (asignados[c.id] && asignados[c.id] !== 'general') ||
            alertas.some((a) => a.fila.responsable_id === c.id)).map((cuenta) => {
            const cargo = asignados[cuenta.id] ?? 'general';
            const medidas = manuales.filter((i) => corresponde(i.frecuencia, mes) &&
              (cargo === 'gerencia' ? i.responsable.includes('Henry') : medicionAsignada(cargo, i.cod)));
            const faltan = medidas.filter((i) => i.valor === null);
            const registradas = manuales.filter((i) => i.valor !== null &&
              (cargo === 'gerencia' ? i.responsable.includes('Henry') : medicionAsignada(cargo, i.cod)));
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
                  <span className="mt-1 block text-xs text-ink-soft">
                    {medidas.length > 0 && `${medidas.length - faltan.length}/${medidas.length} mediciones · `}
                    {partes.length} {partes.length === 1 ? 'entrega sin registrar' : 'entregas sin registrar'} · {tareas.length} {tareas.length === 1 ? 'compromiso abierto' : 'compromisos abiertos'}
                  </span>
                </summary>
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
                    {String(a.fila.titulo ?? a.fila.descripcion)} ↗
                  </button>
                ))}
                {!!registradas.length && <details className="my-3">
                  <summary className="cursor-pointer">Mediciones registradas · {registradas.length}</summary>
                  {listaMediciones(registradas)}
                </details>}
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
        {cuentas.filter((cuenta) => cuenta.id !== user.id && asignados[cuenta.id] !== 'gerencia').map((cuenta) => (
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
        <p className="mb-1 text-sm text-ink-soft">{nombre.split(' ')[0]} · {areas[rol]}</p>
        {!medirAhora && <div className="mb-5 rounded-xl border border-line bg-paper p-4 text-sm">
          <h2 className="mb-1 text-lg font-semibold">{nombre.split(' ')[0]} · {instrucciones[rol][0]}</h2>
          <p className="max-w-3xl text-ink-soft">{instrucciones[rol][1]}</p>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <button className={boton} onClick={verPendientes}>Mis compromisos ({encargos.length}) {primero && ' · ' + primero.tipo + ' · ' + (primero.dias < 0 ? 'Venció ' : 'Vence ') + primero.fecha}</button>
            {!!faltantes.length && <button className="font-medium underline" onClick={() => medir(faltantes[0])}>Registrar {faltantes[0].nombre} · {monthLabel(mes)}</button>}
          </div>
        </div>}
        <h2 className="bb-display mb-4 text-2xl font-semibold">{medirAhora ? 'Elija el indicador' : acciones.length ? '¿Qué desea registrar?' : 'Mis asignaciones'}</h2>
        {confirmacion && <p role="status" className="mb-4 flex flex-wrap items-center gap-3 rounded-lg bg-ok-bg p-3 text-sm text-ok">
          {TABLAS[confirmacion.tabla].titulo} · Registro guardado
          <button type="button" className="font-semibold underline" onClick={() => abrir(confirmacion.tabla, confirmacion.fila)}>Ver o corregir</button>
        </p>}

        {medirAhora ? <div className="rounded-xl border border-line bg-paper p-4 text-sm">
          <button type="button" onClick={() => setMedirAhora(false)} className="mb-3 underline">Volver a los tipos de registro</button>
          <h3 className="font-semibold">Mediciones de {monthLabel(mes)}</h3>
          <input className="bb-input my-3" type="search" aria-label="Buscar indicador" placeholder="Buscar por nombre o código" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
          {listaMediciones(resultados)}
          {!resultados.length && <p>Pruebe con otro nombre o código.</p>}
        </div> : <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {acciones.filter(([t]) => (t !== 'partes' || misCasos.length > 0) && (t !== 'entregas' || datos.partes.length > 0)).map(([tabla, texto]) => {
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
            {!!mediciones.length && (esAdmin || (!faltantes.length && !!completas.length)) && <button type="button" aria-label={mediciones.length === 1 ? mediciones[0].nombre : 'Medir un indicador'} onClick={() => mediciones.length === 1 ? medir(mediciones[0]) : setMedirAhora(true)}
              className="order-first flex items-center gap-3 rounded-xl bg-ink p-4 text-left text-paper hover:bg-ink-muted sm:min-h-28">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/10"><Gauge size={22} aria-hidden /></span>
              <span className="flex-1"><strong className="block font-semibold">{mediciones.length === 1 ? mediciones[0].nombre : 'Medir un indicador'}</strong>
                <span className="mt-1 block text-sm opacity-90">Ingresar o corregir el valor de {monthLabel(mes)}</span>
              </span><ArrowRight size={16} aria-hidden />
            </button>}
          </div>
          {faltantes.length > 1 && <div className="mt-5 rounded-xl border border-line bg-paper p-4 text-sm">
            <h3 className="font-semibold">Falta registrar este mes · {faltantes.length}</h3>{listaMediciones(faltantes)}
          </div>}
          {esAdmin && <details className="mt-4 text-sm">
            <summary className="cursor-pointer font-medium">Otros formularios</summary>
            <div className="mt-3 flex flex-wrap gap-2">
              {disponibles.filter((t) => t !== 'mediciones' && !acciones.some(([tabla]) => tabla === t)).map((t) =>
                <button key={t} type="button" className={boton} onClick={() => iniciar(t)}>{TABLAS[t].titulo}</button>)}
            </div>
          </details>}
        </>}
      {clave === 'teddy' && <div className="mt-3">
        <h3 className="text-sm font-semibold">Mis casos activos</h3>
        {!misCasos.length && <p className="text-sm">Sin casos activos asignados.</p>}
        {misCasos.map((caso) => (
          <div key={caso.id} className="mt-2 rounded-lg bg-canvas p-3 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <strong>{String(caso.codigo)} · {String(caso.cliente)}</strong>
              <button className={boton} onClick={() => abrir('partes', { caso_id: caso.id })}>Añadir parte</button>
            </div>
            {datos.partes.filter((parte) => parte.caso_id === caso.id).map((parte) => {
              const envios = datos.entregas.filter((e) => e.caso_id === caso.id && e.parte_numero === parte.numero);
              const ronda = Math.max(0, ...envios.map((e) => Number(e.ronda)));
              const ultimo = envios.find((e) => e.ronda === ronda);
              return (
                <div key={parte.id} className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-2">
                  <span>{String(parte.nombre)} · {String(parte.fecha_comprometida ?? 'Sin plazo')}</span>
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
      </>}
      {vista === 'equipo' && esAdmin && <details className="mt-4 border-t border-line pt-3 text-sm">
        <summary className="cursor-pointer font-medium">Mediciones del equipo · {manuales.filter((i) => i.valor !== null).length} de {manuales.length} con dato</summary>
        {listaMediciones(manuales)}
      </details>}
      {formulario && <RegistroTabla tabla={formulario.tabla} filas={datos[formulario.tabla] ?? []} casos={rol === 'investigacion' && !esAdmin ? misCasos : datos.casos}
        reuniones={datos.reuniones} esAdmin={esAdmin} abrirCon={formulario.valores} alCerrarFormulario={() => setFormulario(null)} onCambio={(fila) => {
          if (fila) setConfirmacion({ tabla: formulario.tabla, fila });
          setBusqueda('');
          setMedirAhora(false);
          recargar();
        }} />}
    </section>
  );
}
