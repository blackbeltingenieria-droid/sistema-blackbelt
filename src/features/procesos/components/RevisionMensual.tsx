import { BalanceObjetivos } from './BalanceObjetivos';
import { useEffect, useState } from 'react';
import { monthLabel } from '../../../lib/format';
import type { AuthUser } from '../../auth/types';
import type { Indicador } from '../domain/indicadores';
import { revisar, type Acta } from '../domain/revision';
import type { Registro } from '../domain/tablas';
import { guardarActa, listarActas, type cargarDatos } from '../services/procesos-service';
import { RegistroTabla } from './RegistroTabla';
import { COLOR, formato, textoMeta } from './presentacion';

interface Props {
  datos: Awaited<ReturnType<typeof cargarDatos>>;
  indicadores: Indicador[];
  mes: string;
  usuario: AuthUser;
  esAdmin: boolean;
  recargar: () => void;
}

type Fila = Acta['filas'][number];
type Formulario = { tabla: 'seguimiento' | 'mediciones' | 'metas'; valores: Registro };

export function RevisionMensual({ datos, indicadores, mes, usuario, esAdmin, recargar }: Props) {
  const [actas, setActas] = useState<Acta[]>([]);
  const [id, setId] = useState('');
  const [filtro, setFiltro] = useState('Sin acción');
  const [texto, setTexto] = useState('');
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(true);
  const [formulario, setFormulario] = useState<Formulario | null>(null);
  useEffect(() => {
    let vigente = true;
    listarActas(usuario, mes).then((lista) => { if (vigente) setActas(lista); })
      .catch((e) => { if (vigente) setError(e.message); })
      .finally(() => { if (vigente) setCargando(false); });
    return () => { vigente = false; };
  }, [mes, usuario]);

  const acta = actas.find((a) => a.id === id);
  const filas = acta?.filas ?? revisar(indicadores, datos.seguimiento, mes);
  const grupos = [
    { nombre: 'Sin acción', lista: filas.filter((i) => i.desvio && !i.acciones.length) },
    { nombre: 'Con seguimiento', lista: filas.filter((i) => i.acciones.length) },
    { nombre: 'Falta medir', lista: filas.filter((i) => i.pendiente) },
    { nombre: 'Sin meta', lista: filas.filter((i) => !i.meta) },
    { nombre: 'Todos', lista: filas },
  ];
  const visibles = grupos.find((g) => g.nombre === filtro)!.lista;
  const evaluables = filas.filter((i) => i.valor !== null && i.meta);
  const boton = 'min-h-10 rounded-lg border border-line px-3 text-sm hover:bg-canvas';
  function accion(i: Fila) {
    setFormulario({ tabla: 'seguimiento', valores: {
      tipo: 'accion', indicador: i.cod, periodo: mes, responsable: i.responsable === 'Por definir' ? '' : i.responsable,
      notas: monthLabel(mes) + ' · ' + formato(i) + ' · ' + textoMeta(i),
    } });
  }
  async function guardar() {
    setCargando(true);
    setError('');
    try {
      const nueva = await guardarActa(usuario, { id: crypto.randomUUID(), periodo: mes, autor: usuario.fullName, decisiones: texto.trim(), filas });
      setActas((previas) => [nueva, ...previas]);
      setId(nueva.id);
      setTexto('');
      setFiltro('Todos');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setCargando(false);
    }
  }
  return (
    <section className="mb-24 rounded-xl border border-line bg-paper p-4 lg:mb-0">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="bb-display text-xl font-semibold">Revisión de {monthLabel(mes)}</h2>
        <select className="bb-input max-w-full sm:!w-auto" aria-label="Versión de la revisión" value={id}
          onChange={(e) => { setId(e.target.value); setFiltro('Todos'); }}>
          <option value="">Datos actuales</option>
          {actas.map((a, posicion) => <option key={a.id} value={a.id}>Acta {actas.length - posicion} · {new Date(a.creada_en).toLocaleString('es-PE')}</option>)}
        </select>
      </div>
      <BalanceObjetivos mes={mes} resumen={filas.find(i=>i.cod==='E.01.I01')?.resumen} historico={!!acta}/>
      <p className="my-3 text-sm">
        {filas.filter((i) => i.semaforo === 'verde').length} de {evaluables.length} evaluables en meta · {filas.filter((i) => i.metaProvisional).length} metas provisionales
      </p>
      {acta && <div className="mb-4 rounded-lg bg-canvas p-3 text-sm">
        <strong>Acta guardada por {acta.autor} · Solo lectura</strong>
        <p className="whitespace-pre-wrap break-words">{acta.decisiones}</p>
      </div>}
      <div className="flex flex-wrap gap-2">
        {grupos.map((g) => <button key={g.nombre} type="button" aria-pressed={filtro === g.nombre}
          className={`rounded-lg border border-line px-3 py-2 text-sm ${filtro === g.nombre ? 'bg-ink text-paper' : 'hover:bg-canvas'}`}
          onClick={() => setFiltro(g.nombre)}>{g.nombre} · {g.lista.length}</button>)}
      </div>
      <p className="my-3 text-xs text-ink-soft">
        {filtro === 'Sin acción' ? 'Indicadores rojos o amarillos sin acción correctiva vinculada a este mes.' :
          filtro === 'Falta medir' ? 'Incluye mediciones mensuales. Los registros por evento se consultan en Todos.' :
          'El avance de una acción se registra por separado del resultado del indicador.'}
      </p>
      <div className="max-h-[55vh] overflow-y-auto">
        {!visibles.length && <p className="py-3 text-sm">Sin indicadores en esta categoría.</p>}
        {visibles.map((i) => <article key={i.cod} className="border-t border-line py-3 text-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <h3 className="font-semibold">{i.cod} · {i.nombre}</h3>
              <p className="text-xs text-ink-soft">{i.responsable} · {i.frecuencia} · {textoMeta(i)} {i.metaProvisional && '(provisional)'}</p>
            </div>
            <strong className={COLOR[i.semaforo].texto}>{formato(i)} · {COLOR[i.semaforo].etiqueta}</strong>
          </div>
          <p className="my-1 break-words text-xs text-ink-soft">{i.detalle}</p>
          {i.acciones.map((a) => <div key={a.id} className="my-2 rounded-lg bg-canvas p-3">
            <p className="break-words font-medium">{String(a.titulo)} · {String(a.avance_pct)} %</p>
            <p>{String(a.responsable)} · Plazo {String(a.fecha_limite)}</p>
            <p className="break-words">Causa registrada · {String(a.causa)}</p>
            {!!a.evidencia && <p className="break-words">Evidencia · {String(a.evidencia)}</p>}
            {!acta && <button className="mt-1 underline" onClick={() => setFormulario({ tabla: 'seguimiento', valores: a })}>Actualizar acción</button>}
          </div>)}
          {!acta && <div className="mt-2 flex flex-wrap gap-2">
            {i.desvio && !i.acciones.length && <button className={boton} onClick={() => accion(i)}>Asignar acción</button>}
            {i.origen === 'manual' && <button className={boton} onClick={() => setFormulario({ tabla: 'mediciones',
              valores: datos.mediciones?.find((m) => m.indicador === i.cod && m.periodo === mes) ?? { indicador: i.cod, periodo: mes } })}>
              {i.valor === null ? 'Registrar valor' : 'Editar valor'}</button>}
            {!i.meta && <button className={boton} onClick={() => setFormulario({ tabla: 'metas', valores: { indicador: i.cod, sentido: i.sentido } })}>Proponer meta</button>}
          </div>}
        </article>)}
      </div>
      {error && <p role="alert" className="text-peligro">{error}</p>}
      {esAdmin && !acta && <div className="mt-3 border-t border-line pt-3">
        <label className="text-sm font-semibold">Decisiones de la reunión
          <textarea className="bb-input mt-2" rows={2} value={texto} onChange={(e) => setTexto(e.target.value)} />
        </label>
        <p className="my-2 text-xs text-ink-soft">El acta conserva los {filas.length} indicadores, sus metas y acciones. El equipo puede continuar registrando avances.</p>
        <button type="button" disabled={!texto.trim() || cargando} onClick={guardar} className="rounded-lg bg-ink px-4 py-2 text-sm text-paper disabled:opacity-50">Guardar acta</button>
      </div>}
      {formulario && <RegistroTabla tabla={formulario.tabla} filas={datos[formulario.tabla] ?? []}
        casos={datos.casos} reuniones={datos.reuniones} esAdmin={esAdmin} abrirCon={formulario.valores}
        alCerrarFormulario={() => setFormulario(null)} onCambio={recargar} />}
    </section>
  );
}
