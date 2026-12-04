// features/procesos/ProcesosPage.tsx
// Página «Procesos y calidad»: los formatos del portafolio de procesos (procesos.blackbeltcorp.com)
// como registros, y el tablero de indicadores con semáforo que se lleva a la reunión mensual (E.01).

import { useCallback, useEffect, useMemo, useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { Cargando } from '../../components/ui/Cargando';
import { ErrorBanner } from '../../components/ui/ErrorBanner';
import { MonthSelect } from '../../components/ui/MonthSelect';
import { PageHeader } from '../../components/ui/PageHeader';
import { todayIso } from '../../lib/autofill';
import { currentMonth } from '../../lib/format';
import { ROLE_CODE } from '../../types/database';
import { useAuth } from '../auth/hooks/useAuth';
import { calcularIndicadores, mesesConDatos, type Indicador, type Semaforo } from './domain/indicadores';
import type { NombreTabla, Registro } from './domain/tablas';
import { RegistroTabla } from './components/RegistroTabla';
import { ProcesosNoDisponible, cargarDatos } from './services/procesos-service';

type Datos = Awaited<ReturnType<typeof cargarDatos>>;

const PESTANAS: { id: string; texto: string; tablas: NombreTabla[] }[] = [
  { id: 'tablero', texto: 'Tablero', tablas: [] },
  { id: 'comercial', texto: 'M.01 Comercial', tablas: ['contactos', 'casos'] },
  { id: 'investigacion', texto: 'M.02 Investigación', tablas: ['partes', 'entregas'] },
  { id: 'satisfaccion', texto: 'M.07 Satisfacción', tablas: ['encuestas'] },
  { id: 'calidad', texto: 'E.02 Calidad', tablas: ['muestreos', 'no_conformidades', 'reclamos', 'lecciones'] },
  { id: 'reuniones', texto: 'E.01 Reuniones', tablas: ['reuniones', 'acuerdos'] },
  { id: 'metas', texto: 'Metas', tablas: ['metas'] },
];

const COLOR: Record<Semaforo, { borde: string; texto: string; etiqueta: string }> = {
  verde: { borde: 'border-l-ok', texto: 'text-ok', etiqueta: 'En meta' },
  amarillo: { borde: 'border-l-alerta', texto: 'text-alerta', etiqueta: 'Atención' },
  rojo: { borde: 'border-l-peligro', texto: 'text-peligro', etiqueta: 'Fuera de meta' },
  sin_meta: { borde: 'border-l-line', texto: 'text-ink', etiqueta: 'Línea base (sin meta)' },
  sin_datos: { borde: 'border-l-line', texto: 'text-ink-soft', etiqueta: 'Sin datos este mes' },
};

const formato = (i: Indicador) => {
  if (i.valor === null) return '—';
  if (i.unidad === '%') return `${i.valor.toLocaleString('es-PE')} %`;
  return `${i.valor.toLocaleString('es-PE')} ${i.unidad}`;
};

function Tablero({ indicadores }: { indicadores: Indicador[] }) {
  const grupos = useMemo(() => {
    const m = new Map<string, Indicador[]>();
    for (const i of indicadores) m.set(i.proceso, [...(m.get(i.proceso) ?? []), i]);
    return [...m.entries()].sort(([a], [b]) => (a[0] === b[0] ? a.localeCompare(b) : 'MES'.indexOf(a[0]) - 'MES'.indexOf(b[0])));
  }, [indicadores]);
  const conteo = (s: Semaforo) => indicadores.filter((i) => i.semaforo === s).length;
  return (
    <>
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 mb-5">
        {(['verde', 'amarillo', 'rojo', 'sin_meta', 'sin_datos'] as Semaforo[]).map((s) => (
          <Card key={s} padding="p-3" className={`border-l-4 ${COLOR[s].borde}`}>
            <p className="bb-label-xs text-ink-soft">{COLOR[s].etiqueta}</p>
            <p className={`bb-mono text-2xl ${COLOR[s].texto}`}>{conteo(s)}</p>
          </Card>
        ))}
      </div>
      {grupos.map(([proceso, lista]) => (
        <section key={proceso} className="mb-5">
          <h2 className="bb-display text-lg font-semibold mb-2">{proceso}</h2>
          <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3">
            {lista.map((i) => (
              <Card key={i.cod} padding="p-4" className={`border-l-4 ${COLOR[i.semaforo].borde}`}>
                <div className="flex items-start justify-between gap-2">
                  <p className="bb-label-xs text-ink-soft">{i.cod}</p>
                  <a className="text-ink-soft hover:text-ink" href={`https://procesos.blackbeltcorp.com/#/i/${i.cod}`} target="_blank" rel="noreferrer" aria-label={`Ficha del indicador ${i.cod}`}><ExternalLink size={14} aria-hidden /></a>
                </div>
                <p className="bb-body font-medium">{i.nombre}</p>
                <p className={`bb-mono text-2xl mt-1 ${COLOR[i.semaforo].texto}`}>{formato(i)}</p>
                <p className="text-xs text-ink-soft mt-1">{i.detalle}</p>
                <p className={`text-xs mt-1 ${COLOR[i.semaforo].texto}`}>{COLOR[i.semaforo].etiqueta}{i.sentido === 'menor' ? ' · más bajo es mejor' : ''}</p>
              </Card>
            ))}
          </div>
        </section>
      ))}
      <p className="text-xs text-ink-soft">Los indicadores se calculan solos con los registros de las otras pestañas. El semáforo aparece cuando Henry fija la meta (pestaña Metas), después de 2 a 3 meses de línea base.</p>
    </>
  );
}

export function ProcesosPage() {
  const { user } = useAuth();
  const esAdmin = user?.role === ROLE_CODE.ADMIN;
  const [datos, setDatos] = useState<Datos | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [pestana, setPestana] = useState('tablero');
  const [mes, setMes] = useState(currentMonth());

  const cargar = useCallback(async () => {
    setError(null); setAviso(null);
    try { setDatos(await cargarDatos()); }
    catch (e) { if (e instanceof ProcesosNoDisponible) setAviso(e.message); else setError((e as Error).message); }
  }, []);
  useEffect(() => { void cargar(); }, [cargar]);

  const meses = useMemo(() => (datos ? mesesConDatos(datos, currentMonth()) : [currentMonth()]), [datos]);
  const indicadores = useMemo(() => (datos ? calcularIndicadores(datos, mes, todayIso()) : []), [datos, mes]);
  const actual = PESTANAS.find((p) => p.id === pestana)!;

  return (
    <div className="px-4 py-5 sm:px-6 lg:px-8 lg:py-7" data-testid="procesos">
      <PageHeader title="Procesos y calidad" subtitle="Formatos del portafolio de procesos e indicadores por proceso"
        actions={<a className="inline-flex items-center gap-2 min-h-[40px] px-4 rounded-[8px] border border-line text-sm bg-paper" href="https://procesos.blackbeltcorp.com" target="_blank" rel="noreferrer">Portafolio de procesos <ExternalLink size={14} aria-hidden /></a>} />
      {error && <ErrorBanner message={error} onRetry={() => void cargar()} />}
      {aviso && <Card className="mb-4"><p className="bb-body text-sm text-ink-soft">{aviso}</p></Card>}
      {!datos && !error && !aviso && <Cargando />}
      {datos && (
        <>
          <div role="tablist" aria-label="Secciones" className="flex gap-1 overflow-x-auto mb-4 border-b border-line">
            {PESTANAS.map((p) => (
              <button key={p.id} role="tab" type="button" aria-selected={pestana === p.id} onClick={() => setPestana(p.id)}
                className={`px-3 py-2 text-sm whitespace-nowrap border-b-2 -mb-px ${pestana === p.id ? 'border-gold font-semibold text-ink' : 'border-transparent text-ink-soft hover:text-ink'}`}>
                {p.texto}
              </button>
            ))}
          </div>
          {pestana === 'tablero' ? (
            <>
              <MonthSelect id="procesos-mes" value={mes} months={meses} onChange={setMes} className="max-w-xs mb-4" />
              <Tablero indicadores={indicadores} />
            </>
          ) : actual.tablas.map((t) => (
            <RegistroTabla key={t} tabla={t} filas={datos[t] as Registro[]} casos={datos.casos} reuniones={datos.reuniones} esAdmin={esAdmin} onCambio={() => void cargar()} />
          ))}
        </>
      )}
    </div>
  );
}
