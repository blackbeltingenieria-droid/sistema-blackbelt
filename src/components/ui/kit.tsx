// components/ui/kit.tsx — Kit de experiencia de BlackBelt (igual que en el Institute): ventana modal accesible, avisos flotantes y diálogos
// (confirmar, pedir un texto, pedir una contraseña) que reemplazan a alert/confirm/prompt del navegador.
//
// Uso:  const avisos = useAvisos();      avisos.ok('Pago registrado');  avisos.error('No se pudo…');
//       const dialogo = useDialogos();   if (await dialogo.confirmar({ titulo: '¿Desactivar?', peligro: true })) …
//                                        const motivo = await dialogo.pedirTexto({ titulo: 'Motivo', minimo: 5 });
//                                        const clave  = await dialogo.pedirClave({ titulo: 'Nueva contraseña' });
import { createContext, useCallback, useContext, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { AlertCircle, CheckCircle2, Eye, EyeOff, X } from 'lucide-react';

type TipoBoton = 'primario' | 'secundario' | 'peligro';
function Boton({ children, tipo = 'primario', ...props }: React.ButtonHTMLAttributes<HTMLButtonElement> & { tipo?: TipoBoton; 'data-autofocus'?: boolean }) {
  const estilos: Record<TipoBoton, string> = {
    primario: 'bg-ink text-paper hover:bg-ink-muted',
    secundario: 'bg-paper text-ink border border-line hover:bg-canvas',
    peligro: 'bg-peligro text-paper hover:brightness-110',
  };
  return (
    <button type="button" {...props}
      className={`inline-flex items-center justify-center gap-2 min-h-[44px] sm:min-h-[40px] px-4 py-2 rounded-[8px] text-sm font-medium transition-colors disabled:opacity-50 ${estilos[tipo]} ${props.className ?? ''}`}>
      {children}
    </button>
  );
}

// ───────────────────────────────────────────── Modal
export function Modal({ abierto, titulo, onCerrar, children, pie, ancho = 'max-w-md' }:
  { abierto: boolean; titulo: string; onCerrar: () => void; children: ReactNode; pie?: ReactNode; ancho?: string }) {
  const caja = useRef<HTMLDivElement>(null);
  const idTitulo = useId();
  useEffect(() => {
    if (!abierto) return;
    const antes = document.activeElement as HTMLElement | null;
    const scroll = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const enfocables = () => Array.from(caja.current?.querySelectorAll<HTMLElement>(
      'button:not([disabled]), [href], input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])') ?? []);
    (caja.current?.querySelector<HTMLElement>('[data-autofocus]') ?? enfocables()[0])?.focus();
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); onCerrar(); }
      if (e.key === 'Tab') {
        const l = enfocables(); if (!l.length) return;
        const [primero, ultimo] = [l[0], l[l.length - 1]];
        if (e.shiftKey && document.activeElement === primero) { e.preventDefault(); ultimo.focus(); }
        else if (!e.shiftKey && document.activeElement === ultimo) { e.preventDefault(); primero.focus(); }
      }
    };
    document.addEventListener('keydown', tecla);
    return () => { document.removeEventListener('keydown', tecla); document.body.style.overflow = scroll; antes?.focus?.(); };
  }, [abierto, onCerrar]);
  if (!abierto) return null;
  return (
    <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-ink/50 sm:p-4" onMouseDown={(e) => { if (e.target === e.currentTarget) onCerrar(); }}>
      <div ref={caja} role="dialog" aria-modal="true" aria-labelledby={idTitulo}
        className={`bb-aparecer w-full ${ancho} bg-paper shadow-flota rounded-t-2xl sm:rounded-card max-h-[92vh] flex flex-col bb-pie-seguro`}>
        <div className="flex items-center justify-between gap-3 px-5 pt-4 pb-2">
          <h2 id={idTitulo} className="bb-display text-lg font-semibold">{titulo}</h2>
          <button type="button" onClick={onCerrar} aria-label="Cerrar" className="w-10 h-10 -mr-2 rounded-full inline-flex items-center justify-center hover:bg-canvas"><X size={20} aria-hidden /></button>
        </div>
        <div className="px-5 pb-4 overflow-y-auto">{children}</div>
        {pie && <div className="px-5 py-3 border-t border-line flex flex-col-reverse sm:flex-row sm:justify-end gap-2">{pie}</div>}
      </div>
    </div>
  );
}

// ───────────────────────────────────────────── Avisos flotantes
interface Aviso { id: number; tipo: 'ok' | 'error'; texto: string }
interface Avisos { ok: (texto: string) => void; error: (texto: string) => void }
const AvisosCtx = createContext<Avisos | null>(null);

export function AvisosProvider({ children }: { children: ReactNode }) {
  const [lista, setLista] = useState<Aviso[]>([]);
  const quitar = useCallback((id: number) => setLista((l) => l.filter((a) => a.id !== id)), []);
  const poner = useCallback((tipo: Aviso['tipo'], texto: string) => {
    const id = Date.now() + Math.random();
    setLista((l) => [...l.slice(-2), { id, tipo, texto }]);
    setTimeout(() => quitar(id), tipo === 'ok' ? 4500 : 8000);
  }, [quitar]);
  const api = useRef<Avisos>({ ok: (t) => poner('ok', t), error: (t) => poner('error', t) });
  api.current = { ok: (t) => poner('ok', t), error: (t) => poner('error', t) };
  return (
    <AvisosCtx.Provider value={api.current}>
      {children}
      <div aria-live="polite" className="fixed z-[70] inset-x-3 bottom-[calc(5rem+env(safe-area-inset-bottom))] lg:inset-x-auto lg:right-5 lg:bottom-5 lg:w-96 flex flex-col gap-2 pointer-events-none">
        {lista.map((a) => {
          const I = a.tipo === 'ok' ? CheckCircle2 : AlertCircle;
          return (
            <div key={a.id} role={a.tipo === 'error' ? 'alert' : 'status'}
              className={`bb-aparecer pointer-events-auto flex items-start gap-2.5 rounded-card shadow-flota px-4 py-3 text-sm text-paper ${a.tipo === 'ok' ? 'bg-ink' : 'bg-peligro'}`}>
              <I size={18} className={`shrink-0 mt-px ${a.tipo === 'ok' ? 'text-gold' : ''}`} aria-hidden />
              <span className="flex-1">{a.texto}</span>
              <button type="button" onClick={() => quitar(a.id)} aria-label="Cerrar aviso" className="p-1 -m-1 rounded hover:bg-paper/10"><X size={16} aria-hidden /></button>
            </div>
          );
        })}
      </div>
    </AvisosCtx.Provider>
  );
}

export function useAvisos(): Avisos {
  const c = useContext(AvisosCtx);
  if (!c) throw new Error('useAvisos fuera de AvisosProvider');
  return c;
}

// ───────────────────────────────────────────── Diálogos
interface OpcConfirmar { titulo: string; texto?: string; boton?: string; peligro?: boolean }
interface OpcTexto { titulo: string; texto?: string; etiqueta?: string; minimo?: number; valor?: string; boton?: string; varias?: boolean; peligro?: boolean }
interface OpcClave { titulo: string; texto?: string; minimo?: number; boton?: string }
interface Dialogos {
  confirmar: (o: OpcConfirmar) => Promise<boolean>;
  pedirTexto: (o: OpcTexto) => Promise<string | null>;
  pedirClave: (o: OpcClave) => Promise<string | null>;
}
type Pendiente =
  | { tipo: 'confirmar'; o: OpcConfirmar; fin: (v: boolean) => void }
  | { tipo: 'texto'; o: OpcTexto; fin: (v: string | null) => void }
  | { tipo: 'clave'; o: OpcClave; fin: (v: string | null) => void };
const DialogosCtx = createContext<Dialogos | null>(null);

export function DialogosProvider({ children }: { children: ReactNode }) {
  const [p, setP] = useState<Pendiente | null>(null);
  const api = useRef<Dialogos>({
    confirmar: (o) => new Promise((fin) => setP({ tipo: 'confirmar', o, fin })),
    pedirTexto: (o) => new Promise((fin) => setP({ tipo: 'texto', o, fin })),
    pedirClave: (o) => new Promise((fin) => setP({ tipo: 'clave', o, fin })),
  });
  const cerrar = useCallback(() => { if (p) { if (p.tipo === 'confirmar') p.fin(false); else p.fin(null); setP(null); } }, [p]);
  return (
    <DialogosCtx.Provider value={api.current}>
      {children}
      {p?.tipo === 'confirmar' && (
        <Modal abierto titulo={p.o.titulo} onCerrar={cerrar} pie={<>
          <Boton tipo="secundario" onClick={cerrar}>Cancelar</Boton>
          <Boton tipo={p.o.peligro ? 'peligro' : 'primario'} data-autofocus onClick={() => { p.fin(true); setP(null); }}>{p.o.boton ?? 'Aceptar'}</Boton>
        </>}>
          {p.o.texto && <p className="text-sm text-ink-muted">{p.o.texto}</p>}
        </Modal>
      )}
      {p?.tipo === 'texto' && <DialogoTexto o={p.o} onFin={(v) => { p.fin(v); setP(null); }} />}
      {p?.tipo === 'clave' && <DialogoClave o={p.o} onFin={(v) => { p.fin(v); setP(null); }} />}
    </DialogosCtx.Provider>
  );
}

function DialogoTexto({ o, onFin }: { o: OpcTexto; onFin: (v: string | null) => void }) {
  const [v, setV] = useState(o.valor ?? '');
  const [error, setError] = useState<string | null>(null);
  const minimo = o.minimo ?? 1;
  const aceptar = () => {
    if (v.trim().length < minimo) return setError(minimo > 1 ? `Escribe al menos ${minimo} caracteres.` : 'Este dato es obligatorio.');
    onFin(v.trim());
  };
  const comun = { className: 'bb-input', value: v, 'data-autofocus': true, onChange: (e: { target: { value: string } }) => { setV(e.target.value); setError(null); } };
  return (
    <Modal abierto titulo={o.titulo} onCerrar={() => onFin(null)} pie={<>
      <Boton tipo="secundario" onClick={() => onFin(null)}>Cancelar</Boton>
      <Boton tipo={o.peligro ? 'peligro' : 'primario'} onClick={aceptar}>{o.boton ?? 'Guardar'}</Boton>
    </>}>
      <form onSubmit={(e) => { e.preventDefault(); aceptar(); }} className="space-y-3">
        {o.texto && <p className="text-sm text-ink-muted">{o.texto}</p>}
        <label className="block">
          <span className="bb-label">{o.etiqueta ?? 'Texto'}</span>
          {o.varias ? <textarea rows={3} {...comun} /> : <input {...comun} />}
          {error && <span role="alert" className="block text-xs text-peligro mt-1">{error}</span>}
        </label>
      </form>
    </Modal>
  );
}

function DialogoClave({ o, onFin }: { o: OpcClave; onFin: (v: string | null) => void }) {
  const [a, setA] = useState('');
  const [b, setB] = useState('');
  const [ver, setVer] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const minimo = o.minimo ?? 8;
  const aceptar = () => {
    if (a.length < minimo) return setError(`La contraseña debe tener al menos ${minimo} caracteres.`);
    if (a !== b) return setError('Las contraseñas no coinciden.');
    onFin(a);
  };
  return (
    <Modal abierto titulo={o.titulo} onCerrar={() => onFin(null)} pie={<>
      <Boton tipo="secundario" onClick={() => onFin(null)}>Cancelar</Boton>
      <Boton onClick={aceptar}>{o.boton ?? 'Guardar contraseña'}</Boton>
    </>}>
      <form onSubmit={(e) => { e.preventDefault(); aceptar(); }} className="space-y-3">
        {o.texto && <p className="text-sm text-ink-muted">{o.texto}</p>}
        <label className="block">
          <span className="bb-label">Nueva contraseña</span>
          <div className="relative">
            <input className="bb-input pr-12" type={ver ? 'text' : 'password'} autoComplete="new-password" data-autofocus
              value={a} onChange={(e) => { setA(e.target.value); setError(null); }} />
            <button type="button" onClick={() => setVer((x) => !x)} aria-label={ver ? 'Ocultar contraseña' : 'Mostrar contraseña'}
              className="absolute right-1 top-1/2 -translate-y-1/2 w-10 h-10 inline-flex items-center justify-center text-ink-soft hover:text-ink">
              {ver ? <EyeOff size={18} aria-hidden /> : <Eye size={18} aria-hidden />}
            </button>
          </div>
          <span className="block text-xs text-ink-soft mt-1">Mínimo {minimo} caracteres.</span>
        </label>
        <label className="block">
          <span className="bb-label">Repite la contraseña</span>
          <input className="bb-input" type={ver ? 'text' : 'password'} autoComplete="new-password" value={b} onChange={(e) => { setB(e.target.value); setError(null); }} />
        </label>
        {error && <p role="alert" className="text-sm text-peligro">{error}</p>}
      </form>
    </Modal>
  );
}

export function useDialogos(): Dialogos {
  const c = useContext(DialogosCtx);
  if (!c) throw new Error('useDialogos fuera de DialogosProvider');
  return c;
}
