import { cierreMensual } from '../services/plan-demo';
import { cantidades, efecto, resultado } from '../domain/guia';
import { useAuth } from '../../auth/hooks/useAuth';
// features/procesos/components/RegistroTabla.tsx
// Un formato del portafolio = lista + formulario. La definición de campos sale de domain/tablas.ts.

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { Card } from '../../../components/ui/Card';
import { Modal, useAvisos, useDialogos } from '../../../components/ui/kit';
import { currentMonth, formatDateShort, monthLabel } from '../../../lib/format';
import { todayIso } from '../../../lib/autofill';
import { getUserRows, type UserRow } from '../../users/services/user-service';
import { CATALOGO_POR_COD } from '../domain/catalogo';
import { TABLAS, costoPorContrato, validar, type Campo, type NombreTabla, type Registro } from '../domain/tablas';
import { eliminar, guardar } from '../services/procesos-service';

interface Props {
  tabla: NombreTabla;
  filas: Registro[];
  casos: Registro[];
  reuniones: Registro[];
  esAdmin: boolean;
  confirmacionEnPagina?: boolean;
  onCambio: (guardado?: Registro) => void;
  /** Abre el formulario de un registro nuevo con estos valores (p. ej. el indicador elegido en el tablero). */
  proceso?: string;
  alCerrarFormulario?: () => void;
  abrirCon?: Registro | null;
  onAbierto?: () => void;
}

const extras: Partial<Record<NombreTabla, { titulo: string; campos: string[] }>> = {
  contactos: { titulo: 'Respuesta, reunión y diagnóstico', campos: ['fecha_respuesta', 'meet_realizado', 'fecha_meet', 'carrera', 'universidad', 'nivel', 'investigacion', 'problematica', 'viabilidad', 'servicio'] },
  casos: { titulo: 'Contrato, rondas y cierre del caso', campos: ['contrato_cotizacion_cronograma', 'anexo_rondas_cambios', 'rondas_acordadas', 'fecha_cierre', 'conformidad_registrada'] },
  entregas: { titulo: 'Revisión técnica y reportes de similitud e IA', campos: ['revision_tecnica', 'sim_pct', 'ia_pct', 'reportes_archivados'] },
};

const PORTAFOLIO = 'https://procesos.blackbeltcorp.com/#/p/';

function valorInicial(c: Campo): unknown {
  if (c.tipo === 'si_no') return false;
  if (c.tipo === 'fecha' && c.requerido) return todayIso();
  if (c.tipo === 'mes') return currentMonth();
  if (c.tipo === 'fechaHora' && c.requerido) { const d = new Date(); d.setSeconds(0, 0); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16); }
  if (c.key === 'avance_pct') return 0;
  if (c.key === 'ronda') return 1;
  if (c.key === 'plazo_dias') return 3;
  if (c.tipo === 'opcion' && c.requerido && c.opciones) return c.opciones[0].valor;
  return '';
}

function mostrar(c: Campo, v: unknown, casos: Registro[], reuniones: Registro[]): string {
  if (v === null || v === undefined || v === '') return '—';
  if (c.tipo === 'si_no') return v === true ? 'Sí' : 'No';
  if (c.tipo === 'fecha') return formatDateShort(String(v));
  if (c.tipo === 'mes') return monthLabel(String(v));
  if (c.tipo === 'fechaHora') return new Date(String(v)).toLocaleString('es-PE', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
  if (c.tipo === 'opcion') return c.opciones?.find((o) => o.valor === v)?.texto ?? String(v);
  if (c.tipo === 'caso') return String(casos.find((x) => x.id === v)?.codigo ?? `#${v}`);
  if (c.tipo === 'reunion') { const r = reuniones.find((x) => x.id === v); return r ? `${formatDateShort(String(r.fecha))} (${r.tipo})` : `#${v}`; }
  if (c.key.endsWith('_pct')) return `${v} %`;
  const s = String(v); return s.length > 60 ? `${s.slice(0, 57)}…` : s;
}

export function RegistroTabla({ confirmacionEnPagina, tabla, filas, casos, reuniones, esAdmin, onCambio, proceso, alCerrarFormulario, abrirCon, onAbierto }: Props) {
  const { user } = useAuth();
  const def = useMemo(() => {
    const base = TABLAS[tabla];
    if (!proceso) return base;
    return { ...base, proceso, campos: base.campos.map((campo) => campo.key === 'indicador'
      ? { ...campo, opciones: campo.opciones?.filter((o) => o.valor.startsWith(proceso + '.')) }
      : campo) };
  }, [tabla, proceso]);
  const avisos = useAvisos();
  const dialogo = useDialogos();
  const [editando, setEditando] = useState<Registro | null>(null);
  const [error, setError] = useState<string | null>(null);
  const admiteCorreo = esAdmin && ['casos', 'seguimiento', 'acuerdos', 'reclamos', 'no_conformidades'].includes(tabla);
  const [cuentas, setCuentas] = useState<UserRow[]>([]);
  const [falloCuentas, setFalloCuentas] = useState(false);
  const abierto = !!editando;
  useEffect(() => {
    if (!abierto || !admiteCorreo) return;
    setFalloCuentas(false);
    void getUserRows().then((usuarios) => setCuentas(usuarios.filter((u) => u.active)))
      .catch(() => setFalloCuentas(true));
  }, [abierto, admiteCorreo]);
  const [fijarIndicador, setFijarIndicador] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [filtro, setFiltro] = useState('');
  const columnas = def.campos.filter((c) => c.enLista);
  const estadoPlan = (fila: Registro) => {
    if (Number(fila.avance_pct) === 100) return 'Completado';
    return String(fila.fecha_limite) < todayIso() ? 'Vencido' : 'En curso';
  };
  // Una meta aprobada solo la cambia el Administrador; las provisionales, cualquiera.
  const puedeEditar = (f: Registro) => esAdmin || !(tabla === 'metas' && f.estado === 'aprobada');

  const visibles = useMemo(() => {
    const q = filtro.trim().toLowerCase();
    if (!q) return filas;
    return filas.filter((f) => columnas.some((c) => mostrar(c, f[c.key], casos, reuniones).toLowerCase().includes(q)));
  }, [filas, filtro, columnas, casos, reuniones]);

  const nuevo = (con?: Registro) => { setFijarIndicador(!!con?.indicador); setError(null); setEditando({ ...Object.fromEntries(def.campos.map((c) => [c.key, valorInicial(c)])), ...con }); };
  useEffect(() => {
    if (abrirCon?.id && tabla === 'contactos') { editar(abrirCon); onAbierto?.(); }
    else if (abrirCon) { nuevo(tabla === 'seguimiento' && abrirCon.id && !abrirCon.periodo ? { ...abrirCon, periodo: '' } : abrirCon); onAbierto?.(); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [abrirCon]);
  const editar = (f: Registro) => {
    setFijarIndicador(tabla === 'metas');
    setError(null);
    const valores = { ...f };
    for (const campo of def.campos) {
      if (campo.tipo !== 'fechaHora' || !f[campo.key]) continue;
      const fecha = new Date(String(f[campo.key]));
      valores[campo.key] = new Date(fecha.getTime() - fecha.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    }
    setEditando(valores);
  };

  const cerrar = useCallback(() => {
    setEditando(null);
    alCerrarFormulario?.();
  }, [alCerrarFormulario]);

  const enviar = async () => {
    if (!editando || !user) return;
    const r: Registro = { ...editando };
    if (!esAdmin && ['acuerdos', 'no_conformidades', 'reclamos'].includes(tabla) && !r.id) {
      r.responsable_id = user.id;
      r.responsable = user.fullName;
    }
    if (tabla === 'seguimiento' && r.tipo !== 'accion') {
      r.periodo = null;
      r.causa = null;
    }
    for (const c of def.campos) {
      if ((c.tipo === 'numero' || c.tipo === 'caso' || c.tipo === 'reunion') && r[c.key] !== '' && r[c.key] !== null && r[c.key] !== undefined) r[c.key] = Number(r[c.key]);
      if (c.tipo === 'fechaHora' && r[c.key]) r[c.key] = new Date(String(r[c.key])).toISOString();
    }
    if (!esAdmin) for (const c of def.campos) if (c.soloAdmin) r[c.key] = valorInicial(c);
    if (tabla === 'metas' && !esAdmin && filas.some((f) => f.indicador === r.indicador && f.estado === 'aprobada')) {
      setError('La meta de ese indicador ya está aprobada; solo el Administrador la cambia.'); return;
    }
    if (par && [r.numerador,r.denominador].some(v => v != null && v !== '')) {
      if (resultado(r) === '') { setError('Complete las dos cantidades con un total mayor que cero. Si no hubo actividad, deje la medición pendiente.'); return; }
      r.valor = resultado(r);
    }
    const msg = validar(def, r);
    if (msg) {
      setError(msg);
      requestAnimationFrame(() => document.querySelector('[role="dialog"] [role="alert"]')?.scrollIntoView({ block: 'nearest' }));
      return;
    }
    setGuardando(true);
    try {
      const guardado = await guardar(user, tabla, r);
      if (!confirmacionEnPagina) avisos.ok('Registro guardado');
      cerrar();
      onCambio(guardado);
    }
    catch (e) { setError((e as Error).message); }
    finally { setGuardando(false); }
  };

  const borrar = async (f: Registro) => {
    if (!(await dialogo.confirmar({ titulo: '¿Eliminar este registro?', texto: 'No se puede deshacer.', peligro: true }))) return;
    try { await eliminar(user!, tabla, f); avisos.ok('Registro eliminado'); onCambio(); } catch (e) { avisos.error((e as Error).message); }
  };

  const set = (k: string, v: unknown) => setEditando((e) => {
    const sig: Registro = { ...(e ?? {}), [k]: v };
    if (tabla === 'mediciones' && k === 'indicador' && v !== e?.indicador) {
      sig.numerador = '';
      sig.denominador = '';
      sig.valor = '';
    }
    if (tabla === 'mediciones' && cantidades[String(sig.indicador)] && (k === 'numerador' || k === 'denominador')) {
      sig.valor = resultado(sig);
    }
    if (sig.indicador === 'E.03.I02' && (k === 'numerador' || k === 'denominador')) {
      sig.valor = sig.numerador != null && sig.numerador !== '' && Number(sig.denominador) > 0
        ? costoPorContrato(Number(sig.numerador), Number(sig.denominador)) : '';
    }
    if (admiteCorreo && tabla !== 'casos' && k === 'responsable') sig.responsable_id = null;
    // Al elegir el indicador de una meta nueva se propone su sentido del catálogo.
    if (tabla === 'metas' && k === 'indicador' && e?.verde === '') { const cat = CATALOGO_POR_COD.get(String(v)); if (cat) sig.sentido = cat.sentido; }
    return sig;
  });
  const cierre = tabla === 'mediciones' && esAdmin && editando?.indicador === 'E.01.I01' ? cierreMensual(String(editando.periodo)) : null;
  const elegido = editando?.indicador ? CATALOGO_POR_COD.get(String(editando.indicador)) : undefined;

  const ayuda = tabla === 'contactos' ? 'Guarde la consulta inicial. Podrá añadir la respuesta y la reunión después.'
    : tabla === 'mediciones' && elegido
    ? `${elegido.nombre} · Ingrese el valor en ${elegido.unidad} para el mes seleccionado.`
    : tabla === 'seguimiento' ? 'Indique qué se hará, quién lo hará y para cuándo.' : def.descripcion;
  const par = tabla === 'mediciones' && elegido ? cantidades[elegido.cod] : undefined;
  const calculable = tabla === 'mediciones' && (par || elegido?.cod === 'E.03.I02');
  const camposExtra = extras[tabla]?.campos ?? [];
  const principales = def.campos.filter((campo) => !camposExtra.includes(campo.key));
  if (calculable) {
    const orden = ['indicador', 'periodo', 'numerador', 'denominador', 'valor', 'comentario'];
    principales.sort((a, b) => orden.indexOf(a.key) - orden.indexOf(b.key));
  }
  if (tabla === 'contactos') {
    const orden = ['nombre', 'canal', 'fecha_contacto', 'resultado', 'motivo_no_cierre'];
    principales.sort((a, b) => orden.indexOf(a.key) - orden.indexOf(b.key));
  }
  const opcionales = def.campos.filter((campo) => camposExtra.includes(campo.key));
  function renderCampo(campo: Campo) {
    if (!editando) return null;
    if (tabla === 'contactos' && campo.key === 'motivo_no_cierre' && editando.resultado !== 'no_cerrado') return null;
    if (!esAdmin && tabla === 'seguimiento' && editando.id && !['avance_pct', 'notas', 'evidencia'].includes(campo.key)) {
      return <div key={campo.key} className="text-sm"><p className="bb-label">{campo.label}</p>
        <p className="break-words">{mostrar(campo, editando[campo.key], casos, reuniones)}</p></div>;
    }
    if (!esAdmin && campo.key === 'responsable' && !editando.id && tabla !== 'casos') return null;
    const anuncios = tabla === 'mediciones' && editando.indicador === 'E.03.I02';
    const c = par && campo.key === 'numerador' ? { ...campo, label: par[0], ayuda: undefined }
      : par && campo.key === 'denominador' ? { ...campo, label: par[1], ayuda: undefined }
      : par && campo.key === 'valor' ? { ...campo, label: 'Resultado (' + elegido?.unidad + ')' }
      : anuncios && campo.key === 'numerador' ? { ...campo, label: 'Inversión en anuncios (S/)', ayuda: 'Opcional. Complete ambos campos para calcular el costo.' }
      : anuncios && campo.key === 'denominador' ? { ...campo, label: 'Contratos por anuncios', ayuda: 'Solo contratos atribuidos a la campaña.' }
      : anuncios && campo.key === 'valor' ? { ...campo, label: 'Costo por contrato (S/)' } : campo;
    if (tabla === 'seguimiento' && ['causa', 'periodo'].includes(c.key) && editando.tipo !== 'accion') return null;
    const id = `${tabla}-${c.key}`;
    const v = editando[c.key];
    const ancho = c.tipo === 'textoLargo' ? 'sm:col-span-2' : '';
    if ((fijarIndicador || (!esAdmin && tabla === 'mediciones')) && c.key === 'indicador' && elegido) {
      return <div key={c.key} className="sm:col-span-2 rounded-lg bg-canvas px-3 py-2 text-sm font-medium">{elegido.cod} · {elegido.nombre}</div>;
    }
    const etiqueta = <label htmlFor={id} className="bb-label">{c.label}{c.requerido && c.tipo !== 'si_no' ? ' *' : ''}</label>;
    let control;
    if (c.tipo === 'si_no') {
      control = <label className="flex items-center gap-2 min-h-[40px]"><input id={id} type="checkbox" checked={v === true} onChange={(e) => set(c.key, e.target.checked)} /> <span className="text-sm">{c.label}</span></label>;
      return <div key={c.key} className={ancho}>{control}</div>;
    }
    if (c.tipo === 'textoLargo') control = <textarea id={id} rows={3} className="bb-input !bg-paper" value={String(v ?? '')} onChange={(e) => set(c.key, e.target.value)} />;
    else if (c.tipo === 'opcion') control = (
      <select id={id} className="bb-input !bg-paper disabled:opacity-60" value={String(v ?? '')} disabled={(c.soloAdmin && !esAdmin) || (c.key === 'indicador' && fijarIndicador)} onChange={(e) => set(c.key, e.target.value)}>
        {!c.requerido && <option value="">—</option>}
        {c.opciones?.map((o) => <option key={o.valor} value={o.valor}>{o.texto}</option>)}
      </select>);
    else if (c.tipo === 'caso' || c.tipo === 'reunion') {
      const lista = c.tipo === 'caso' ? casos : reuniones;
      control = (
        <select id={id} className="bb-input !bg-paper" value={String(v ?? '')} onChange={(e) => set(c.key, e.target.value)}>
          <option value="">{c.tipo === 'caso' ? 'Elegir caso' : 'Elegir reunión'}</option>
          {lista.map((x) => <option key={String(x.id)} value={String(x.id)}>{c.tipo === 'caso' ? `${x.codigo} · ${x.cliente}` : `${formatDateShort(String(x.fecha))} (${x.tipo})`}</option>)}
        </select>);
    } else {
      const tipo = c.tipo === 'fecha' ? 'date' : c.tipo === 'fechaHora' ? 'datetime-local' : c.tipo === 'mes' ? 'month' : c.tipo === 'numero' ? 'number' : 'text';
      control = <input id={id} type={tipo} readOnly={!!calculable && c.key === 'valor' && Number(editando.denominador) > 0 && editando.numerador != null && editando.numerador !== ''} min={c.min} max={c.max} step={c.tipo === 'numero' ? 'any' : undefined} className="bb-input !bg-paper" value={String(v ?? '')} onChange={(e) => set(c.key, e.target.value)} />;
    }
    return <div key={c.key} className={ancho}>{etiqueta}{control}{c.ayuda && <p className="text-xs text-ink-soft mt-1">{c.ayuda}</p>}</div>;
  }

  return (
    <>
      {!alCerrarFormulario && <Card padding="p-0" className="overflow-hidden mb-5">
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 px-5 pt-4 pb-3 border-b border-line">
        <div className="min-w-0">
          <p className="bb-label-xs text-ink-soft">{def.formato} · {def.proceso}</p>
          <h2 className="bb-display text-lg font-semibold">{def.titulo}</h2>
          <p className="bb-body text-sm text-ink-soft">{def.descripcion} <a className="underline" href={`${PORTAFOLIO}${def.proceso.slice(0, 4)}`} target="_blank" rel="noreferrer">Ver ficha</a></p>
        </div>
        <div className="flex flex-wrap gap-2">
          <input aria-label={`Buscar en ${def.titulo}`} className="bb-input !bg-paper w-40" placeholder="Buscar" value={filtro} onChange={(e) => setFiltro(e.target.value)} />
          <button type="button" onClick={() => nuevo()} className="inline-flex items-center gap-2 min-h-[40px] px-4 rounded-[8px] bg-ink text-paper text-sm font-medium hover:bg-ink-muted">
            <Plus size={16} aria-hidden /> Registrar
          </button>
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-canvas text-left">
            <tr>{tabla === 'seguimiento' && <th className="px-4 text-left">Estado</th>}{columnas.map((c) => <th key={c.key} className="px-4 py-2 bb-label-xs text-ink-soft whitespace-nowrap">{c.label}</th>)}<th className="px-4 py-2" aria-label="Acciones" /></tr>
          </thead>
          <tbody>
            {visibles.length === 0 && <tr><td colSpan={columnas.length + (tabla === 'seguimiento' ? 2 : 1)} className="px-4 py-6 text-center text-ink-soft">Sin registros todavía.</td></tr>}
            {visibles.map((f, i) => (
              <tr key={String(f[def.clave ?? 'id'] ?? i)} className="border-t border-line">
                {tabla === 'seguimiento' && <td className="px-4 py-2 whitespace-nowrap font-medium">{estadoPlan(f)}</td>}
                {columnas.map((c) => <td key={c.key} className="px-4 py-2 align-top">{mostrar(c, f[c.key], casos, reuniones)}</td>)}
                <td className="px-2 py-1 whitespace-nowrap text-right">
                  {puedeEditar(f) && <button type="button" aria-label="Editar" onClick={() => editar(f)} className="w-9 h-9 inline-flex items-center justify-center rounded-full hover:bg-canvas"><Pencil size={16} aria-hidden /></button>}
                  {esAdmin && <button type="button" aria-label="Eliminar" onClick={() => void borrar(f)} className="w-9 h-9 inline-flex items-center justify-center rounded-full hover:bg-canvas text-peligro"><Trash2 size={16} aria-hidden /></button>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      </Card>}
      <Modal abierto={!!editando} titulo={`${editando?.[def.clave ?? 'id'] !== undefined && editando?.id !== undefined ? 'Editar' : 'Registrar'} · ${def.titulo}`} onCerrar={cerrar} ancho="max-w-xl"
        pie={<div className="flex justify-end gap-2">
          <button type="button" onClick={cerrar} className="min-h-[40px] px-4 rounded-[8px] border border-line text-sm">Cancelar</button>
          <button type="button" disabled={guardando} onClick={() => void enviar()} className="min-h-[40px] px-4 rounded-[8px] bg-ink text-paper text-sm font-medium disabled:opacity-50">{guardando ? 'Guardando…' : 'Guardar'}</button>
        </div>}>
        {editando && (
          <form className="grid sm:grid-cols-2 gap-3 [&>*]:min-w-0" onSubmit={(e) => { e.preventDefault(); void enviar(); }}>
            {cierre && cierre.denominador > 0 && <div className="sm:col-span-2 rounded-lg bg-canvas p-3 text-sm">
              {cierre.numerador} de {cierre.denominador} objetivos mensuales en meta · {cierre.pendientes} sin dato. No incluye semanas.
              <button type="button" className="block underline" onClick={() => {
                const r = { ...editando, numerador:cierre.numerador, denominador:cierre.denominador };
                setEditando({ ...r, valor:resultado(r) });
              }}>Usar estas cantidades</button>
            </div>}
            <p className="sm:col-span-2 text-sm text-ink-soft">{tabla === 'mediciones' && elegido ? <>
                <strong className="block text-ink">{elegido.frecuencia} · {elegido.fuente}</strong>
                {calculable ? 'Complete las dos cantidades para calcular el resultado o escriba directamente el valor si ya lo conoce.' : elegido.formula}
                {(elegido.cod === 'S.01.I01' || elegido.cod === 'M.02.I06') && ' Hay un único valor mensual. Identifique el caso o servicio en el comentario.'}
              </> : ayuda} Los campos con * son obligatorios.</p>
            {principales.map(renderCampo)}
            {calculable && editando.denominador !== '' && editando.denominador != null && Number(editando.denominador) === 0 &&
              <p className="sm:col-span-2 text-sm text-alerta">Con un total de cero no se puede calcular el resultado. Revise el período.</p>}
            {!!opcionales.length && (
              <details className="sm:col-span-2 rounded-lg border border-line p-3 text-sm" open={!!editando.id}>
                <summary className="cursor-pointer font-medium">{extras[tabla]?.titulo}</summary>
                <div className="mt-3 grid gap-3 sm:grid-cols-2 [&>*]:min-w-0">{opcionales.map(renderCampo)}</div>
              </details>
            )}
            {admiteCorreo && !editando.responsable_id && <p className="sm:col-span-2 text-sm text-alerta">Seleccione una cuenta para que la persona vea este registro en su panel. Escribir su nombre no basta.</p>}
            {efecto[tabla] && <p className="sm:col-span-2 rounded-lg bg-canvas p-3 text-sm">{efecto[tabla]}</p>}
            {admiteCorreo && (
              <label className="sm:col-span-2 text-sm">{tabla === 'casos' ? 'Cuenta de investigación asignada' : 'Cuenta que verá el pendiente'}
                <select className="bb-input !bg-paper" value={String(editando.responsable_id ?? '')}
                  onChange={(e) => {
                    const cuenta = cuentas.find((u) => String(u.id) === e.target.value);
                    setEditando({ ...editando, responsable_id: cuenta?.id ?? null, responsable: tabla === 'casos' ? editando.responsable : cuenta?.fullName ?? editando.responsable });
                  }}>
                  <option value="">{tabla === 'casos' ? 'Sin asignar' : 'Sin cuenta vinculada'}</option>
                  {editando.responsable_id != null && !cuentas.some((u) => u.id === editando.responsable_id) &&
                    <option value={String(editando.responsable_id)}>Cuenta vinculada no disponible</option>}
                  {cuentas.map((u) => <option key={u.id} value={u.id}>{u.fullName} · {u.email}</option>)}
                </select>
                {falloCuentas && <span role="alert">No se pudieron cargar las cuentas.</span>}
              </label>
            )}
            {elegido && (
              <details className="sm:col-span-2 rounded-[8px] bg-canvas p-3 text-xs text-ink-soft">
                <summary className="cursor-pointer font-medium text-ink">Cómo se calcula y quién lo registra</summary>
                <p><span className="font-medium text-ink">Fórmula:</span> {elegido.formula}</p>
                <p><span className="font-medium text-ink">Unidad:</span> {elegido.unidad} · <span className="font-medium text-ink">Frecuencia:</span> {elegido.frecuencia} · <span className="font-medium text-ink">Fuente:</span> {elegido.fuente} · <span className="font-medium text-ink">Responsable:</span> {elegido.responsable}</p>
              </details>
            )}
            {error && <p role="alert" className="sm:col-span-2 text-sm text-peligro">{error}</p>}
          </form>
        )}
      </Modal>
    </>
  );
}
