// features/procesos/components/RegistroTabla.tsx
// Un formato del portafolio = lista + formulario. La definición de campos sale de domain/tablas.ts.

import { useMemo, useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { Card } from '../../../components/ui/Card';
import { Modal, useAvisos, useDialogos } from '../../../components/ui/kit';
import { formatDateShort } from '../../../lib/format';
import { todayIso } from '../../../lib/autofill';
import { TABLAS, validar, type Campo, type NombreTabla, type Registro } from '../domain/tablas';
import { eliminar, guardar } from '../services/procesos-service';

interface Props {
  tabla: NombreTabla;
  filas: Registro[];
  casos: Registro[];
  reuniones: Registro[];
  esAdmin: boolean;
  onCambio: () => void;
}

const PORTAFOLIO = 'https://procesos.blackbeltcorp.com/#/p/';

function valorInicial(c: Campo): unknown {
  if (c.tipo === 'si_no') return false;
  if (c.tipo === 'fecha' && c.requerido) return todayIso();
  if (c.tipo === 'fechaHora' && c.requerido) { const d = new Date(); d.setSeconds(0, 0); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16); }
  if (c.key === 'ronda') return 1;
  if (c.key === 'plazo_dias') return 3;
  if (c.tipo === 'opcion' && c.requerido && c.opciones) return c.opciones[0].valor;
  return '';
}

function mostrar(c: Campo, v: unknown, casos: Registro[], reuniones: Registro[]): string {
  if (v === null || v === undefined || v === '') return '—';
  if (c.tipo === 'si_no') return v === true ? 'Sí' : 'No';
  if (c.tipo === 'fecha') return formatDateShort(String(v));
  if (c.tipo === 'fechaHora') return new Date(String(v)).toLocaleString('es-PE', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
  if (c.tipo === 'opcion') return c.opciones?.find((o) => o.valor === v)?.texto ?? String(v);
  if (c.tipo === 'caso') return String(casos.find((x) => x.id === v)?.codigo ?? `#${v}`);
  if (c.tipo === 'reunion') { const r = reuniones.find((x) => x.id === v); return r ? `${formatDateShort(String(r.fecha))} (${r.tipo})` : `#${v}`; }
  if (c.key.endsWith('_pct')) return `${v} %`;
  const s = String(v); return s.length > 60 ? `${s.slice(0, 57)}…` : s;
}

export function RegistroTabla({ tabla, filas, casos, reuniones, esAdmin, onCambio }: Props) {
  const def = TABLAS[tabla];
  const avisos = useAvisos();
  const dialogo = useDialogos();
  const [editando, setEditando] = useState<Registro | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [filtro, setFiltro] = useState('');
  const columnas = def.campos.filter((c) => c.enLista);
  const soloAdmin = tabla === 'metas' && !esAdmin;

  const visibles = useMemo(() => {
    const q = filtro.trim().toLowerCase();
    if (!q) return filas;
    return filas.filter((f) => columnas.some((c) => mostrar(c, f[c.key], casos, reuniones).toLowerCase().includes(q)));
  }, [filas, filtro, columnas, casos, reuniones]);

  const nuevo = () => { setError(null); setEditando(Object.fromEntries(def.campos.map((c) => [c.key, valorInicial(c)]))); };
  const editar = (f: Registro) => {
    setError(null);
    setEditando({ ...f, ...(f.fecha_contacto ? { fecha_contacto: String(f.fecha_contacto).slice(0, 16) } : {}), ...(f.fecha_respuesta ? { fecha_respuesta: String(f.fecha_respuesta).slice(0, 16) } : {}) });
  };

  const enviar = async () => {
    if (!editando) return;
    const r: Registro = { ...editando };
    for (const c of def.campos) {
      if ((c.tipo === 'numero' || c.tipo === 'caso' || c.tipo === 'reunion') && r[c.key] !== '' && r[c.key] !== null && r[c.key] !== undefined) r[c.key] = Number(r[c.key]);
      if (c.tipo === 'fechaHora' && r[c.key]) r[c.key] = new Date(String(r[c.key])).toISOString();
    }
    const msg = validar(def, r);
    if (msg) { setError(msg); return; }
    setGuardando(true);
    try { await guardar(tabla, r); avisos.ok('Registro guardado'); setEditando(null); onCambio(); }
    catch (e) { setError((e as Error).message); }
    finally { setGuardando(false); }
  };

  const borrar = async (f: Registro) => {
    if (!(await dialogo.confirmar({ titulo: '¿Eliminar este registro?', texto: 'No se puede deshacer.', peligro: true }))) return;
    try { await eliminar(tabla, f); avisos.ok('Registro eliminado'); onCambio(); } catch (e) { avisos.error((e as Error).message); }
  };

  const set = (k: string, v: unknown) => setEditando((e) => ({ ...(e ?? {}), [k]: v }));

  return (
    <Card padding="p-0" className="overflow-hidden mb-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 pt-4 pb-3 border-b border-line">
        <div className="min-w-0">
          <p className="bb-label-xs text-ink-soft">{def.formato} · {def.proceso}</p>
          <h2 className="bb-display text-lg font-semibold">{def.titulo}</h2>
          <p className="bb-body text-sm text-ink-soft">{def.descripcion} <a className="underline" href={`${PORTAFOLIO}${def.proceso.slice(0, 4)}`} target="_blank" rel="noreferrer">Ver ficha</a></p>
        </div>
        <div className="flex gap-2 shrink-0">
          <input aria-label={`Buscar en ${def.titulo}`} className="bb-input !bg-paper w-40" placeholder="Buscar" value={filtro} onChange={(e) => setFiltro(e.target.value)} />
          {!soloAdmin && (
            <button type="button" onClick={nuevo} className="inline-flex items-center gap-2 min-h-[40px] px-4 rounded-[8px] bg-ink text-paper text-sm font-medium hover:bg-ink-muted">
              <Plus size={16} aria-hidden /> Registrar
            </button>
          )}
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-canvas text-left">
            <tr>{columnas.map((c) => <th key={c.key} className="px-4 py-2 bb-label-xs text-ink-soft whitespace-nowrap">{c.label}</th>)}<th className="px-4 py-2" aria-label="Acciones" /></tr>
          </thead>
          <tbody>
            {visibles.length === 0 && <tr><td colSpan={columnas.length + 1} className="px-4 py-6 text-center text-ink-soft">Sin registros todavía.</td></tr>}
            {visibles.map((f, i) => (
              <tr key={String(f[def.clave ?? 'id'] ?? i)} className="border-t border-line">
                {columnas.map((c) => <td key={c.key} className="px-4 py-2 align-top">{mostrar(c, f[c.key], casos, reuniones)}</td>)}
                <td className="px-2 py-1 whitespace-nowrap text-right">
                  {!soloAdmin && <button type="button" aria-label="Editar" onClick={() => editar(f)} className="w-9 h-9 inline-flex items-center justify-center rounded-full hover:bg-canvas"><Pencil size={16} aria-hidden /></button>}
                  {esAdmin && <button type="button" aria-label="Eliminar" onClick={() => void borrar(f)} className="w-9 h-9 inline-flex items-center justify-center rounded-full hover:bg-canvas text-peligro"><Trash2 size={16} aria-hidden /></button>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal abierto={!!editando} titulo={`${editando?.[def.clave ?? 'id'] !== undefined && editando?.id !== undefined ? 'Editar' : 'Registrar'} · ${def.titulo}`} onCerrar={() => setEditando(null)} ancho="max-w-xl"
        pie={<div className="flex justify-end gap-2">
          <button type="button" onClick={() => setEditando(null)} className="min-h-[40px] px-4 rounded-[8px] border border-line text-sm">Cancelar</button>
          <button type="button" disabled={guardando} onClick={() => void enviar()} className="min-h-[40px] px-4 rounded-[8px] bg-ink text-paper text-sm font-medium disabled:opacity-50">{guardando ? 'Guardando…' : 'Guardar'}</button>
        </div>}>
        {editando && (
          <form className="grid sm:grid-cols-2 gap-3" onSubmit={(e) => { e.preventDefault(); void enviar(); }}>
            {def.campos.map((c) => {
              const id = `${tabla}-${c.key}`;
              const v = editando[c.key];
              const ancho = c.tipo === 'textoLargo' ? 'sm:col-span-2' : '';
              const etiqueta = <label htmlFor={id} className="bb-label">{c.label}{c.requerido && c.tipo !== 'si_no' ? ' *' : ''}</label>;
              let control;
              if (c.tipo === 'si_no') {
                control = <label className="flex items-center gap-2 min-h-[40px]"><input id={id} type="checkbox" checked={v === true} onChange={(e) => set(c.key, e.target.checked)} /> <span className="text-sm">{c.label}</span></label>;
                return <div key={c.key} className={ancho}>{control}</div>;
              }
              if (c.tipo === 'textoLargo') control = <textarea id={id} rows={3} className="bb-input !bg-paper" value={String(v ?? '')} onChange={(e) => set(c.key, e.target.value)} />;
              else if (c.tipo === 'opcion') control = (
                <select id={id} className="bb-input !bg-paper" value={String(v ?? '')} onChange={(e) => set(c.key, e.target.value)}>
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
                const tipo = c.tipo === 'fecha' ? 'date' : c.tipo === 'fechaHora' ? 'datetime-local' : c.tipo === 'numero' ? 'number' : 'text';
                control = <input id={id} type={tipo} min={c.min} max={c.max} step={c.tipo === 'numero' ? 'any' : undefined} className="bb-input !bg-paper" value={String(v ?? '')} onChange={(e) => set(c.key, e.target.value)} />;
              }
              return <div key={c.key} className={ancho}>{etiqueta}{control}{c.ayuda && <p className="text-xs text-ink-soft mt-1">{c.ayuda}</p>}</div>;
            })}
            {error && <p role="alert" className="sm:col-span-2 text-sm text-peligro">{error}</p>}
          </form>
        )}
      </Modal>
    </Card>
  );
}
