import { enviarCorreo, ultimosEnvios, useCorreo, type EnvioCorreo } from '../services/correo';
import { useEffect, useState } from 'react';
import { Bell, ChevronDown } from 'lucide-react';
import { useAuth } from '../../auth/hooks/useAuth';
import { DEMO_MODE } from '../../../lib/demo-mode';
import { todayIso } from '../../../lib/autofill';
import { pendientes, plazo, resumenes } from '../domain/avisos';
import { getUserRows, type UserRow } from '../../users/services/user-service';
import type { cargarDatos } from '../services/procesos-service';
import { RegistroTabla } from './RegistroTabla';

type Datos = Awaited<ReturnType<typeof cargarDatos>>;
export function Recordatorios({ datos, esAdmin, recargar }: { datos: Datos; esAdmin: boolean; recargar: () => void }) {
  const { user } = useAuth();
  const correo=useCorreo(esAdmin);
  const [estadoPrueba,resultado]=useState('');
  const [personal, setPersonal] = useState(!esAdmin);
  const [cuentas, setCuentas] = useState<UserRow[]>([]);
  const [errorCorreo, setErrorCorreo] = useState(false);
  const [envios, setEnvios] = useState<EnvioCorreo[]>([]);
  useEffect(() => {
    if (esAdmin) void ultimosEnvios().then(setEnvios);
    if (esAdmin) void getUserRows().then(setCuentas).catch(() => setErrorCorreo(true));
  }, [esAdmin]);
  const [hoy, setHoy] = useState(todayIso());
  const [margen, setMargen] = useState(Infinity);
  const [seleccion, setSeleccion] = useState<ReturnType<typeof pendientes>[number] | null>(null);
  useEffect(() => {
    const actualizar = () => setHoy(todayIso());
    const reloj = window.setInterval(actualizar, 60000);
    window.addEventListener('focus', actualizar);
    return () => {
      window.clearInterval(reloj);
      window.removeEventListener('focus', actualizar);
    };
  }, []);
  const lista = pendientes(datos, hoy);
  const correos = resumenes(lista, cuentas);
  const visibles = lista.filter((a) => a.dias <= margen && (!personal || a.fila.responsable_id === user?.id));
  const vencidos = visibles.filter((a) => a.dias < 0).length;
  const delDia = visibles.filter((a) => a.dias === 0).length;
  return (
    <>
      <details open className="group mb-4 rounded-xl border border-line bg-paper">
        <summary className="flex cursor-pointer list-none flex-wrap items-center gap-3 p-4 text-sm">
          <span className="flex items-center gap-2 font-semibold"><Bell size={18} aria-hidden /> {personal ? 'Mis recordatorios' : 'Recordatorios del equipo'}</span>
          <span className="rounded-md bg-peligro-bg px-2 py-1 text-peligro">{vencidos} vencidos</span>
          <span className="rounded-md bg-alerta-bg px-2 py-1 text-alerta">{delDia} para hoy</span>
          <span>{visibles.length - vencidos - delDia} próximos</span>
          <ChevronDown className="ml-auto group-open:rotate-180" size={18} aria-hidden />
        </summary>
        <div className="border-t border-line p-4">
          {esAdmin && <div className="mb-3 text-sm">
            {correo.automatico?'Correo a las 8 a. m., de lunes a viernes y solo si hay algo por atender. Los lunes, Gerencia recibe el informe de dinero, indicadores y equipo; entre semana, solo alertas críticas nuevas.':'El correo automático al equipo está desactivado.'}
            {correo.prueba && user?.id===2 && <button className="ml-2 underline" disabled={!!estadoPrueba} onClick={async()=>{
              resultado('Enviando…');
              resultado(await enviarCorreo({prueba:true})?'Resend aceptó la prueba de hoy. Revise su bandeja.':'No se confirmó el envío. Revise la configuración.');
            }}>Enviar prueba a mi correo</button>}
            <p role="status">{estadoPrueba}</p>
            {envios.length>0 && <details className="mt-2"><summary className="cursor-pointer underline">Últimos correos</summary><ul className="mt-2 grid gap-1">
              {envios.map(e=><li key={e.clave}><b className={e.estado==='enviado'?'':'text-peligro'}>{e.estado==='enviado'?'Enviado':'No salió'}</b> · {e.dia.split('-').reverse().join('/')} · {cuentas.find(c=>c.id===e.usuario)?.fullName??'Cuenta retirada'} · {e.asunto.replace('BLACKBELT · ','')}</li>)}
            </ul></details>}
          </div>}
          {esAdmin && <button type="button" className="mb-3 text-sm underline" onClick={() => setPersonal(!personal)}>
            {personal ? 'Ver pendientes del equipo' : 'Ver solo mis pendientes'}
          </button>}
          <label className="flex flex-wrap items-center gap-2 text-sm">Mostrar vencidos y compromisos
            <select className="bb-input !w-auto" value={margen} onChange={(e) => setMargen(Number(e.target.value))}>
              <option value="0">Hasta hoy</option>
              {[3, 7, 15, 30].map((n) => <option key={n} value={n}>Hasta dentro de {n} días</option>)}
              <option value="Infinity">De cualquier fecha</option>
            </select>
          </label>
          {esAdmin && (
            <details className="my-3 rounded-lg bg-canvas p-3 text-sm">
              <summary className="cursor-pointer font-medium">Resumen de compromisos a 7 días · {correos.length} destinatarios</summary>
              {DEMO_MODE && <p className="mt-2 text-sm">Simulación local. Los correos no se envían.</p>}
              <p className="my-2 text-ink-soft">El resumen incluye vencidos y próximos 7 días. Esta vista agrupa los registros por cuenta y no realiza envíos.</p>
              {errorCorreo && <p role="alert">No se pudieron consultar las cuentas.</p>}
              {correos.map((correo) => (
                <details key={correo.id} className="border-t border-line py-2">
                  <summary className="cursor-pointer break-words">{correo.destinatario} · {correo.asunto}</summary>
                  <p className="whitespace-pre-line break-words py-2">{correo.texto}</p>
                </details>
              ))}
            </details>
          )}
          {!visibles.length && <p className="mt-3 text-sm">No hay pendientes con vencimiento en este plazo.</p>}
          <ul className="mt-3 max-h-96 overflow-y-auto">
            {visibles.map((aviso) => {
              const { tabla, fila, dias, fecha, tipo } = aviso;
              return (
                <li key={tabla + fila.id} className="flex flex-wrap items-center gap-3 border-t border-line py-3 text-sm">
                  <div className="w-40">
                    <p className={dias < 0 ? 'text-peligro' : dias === 0 ? 'text-alerta' : 'text-ink'}>{plazo(dias)}</p>
                    <time className="text-xs text-ink-soft" dateTime={fecha}>{fecha.split('-').reverse().join('/')}</time>
                  </div>
                  <div className="min-w-0 flex-auto basis-52 break-words">
                    <p className="font-medium">{String(fila.titulo ?? fila.descripcion)}</p>
                    <p className="text-xs text-ink-soft">{tipo} · {String(fila.indicador ?? fila.proceso ?? (tabla === 'acuerdos' ? 'E.01' : 'E.02'))} · {String(fila.responsable || 'Sin responsable')}</p>
                    {!fila.responsable_id && <p className="text-xs text-alerta">Sin cuenta vinculada</p>}
                  </div>
                  <button type="button"  className="rounded-lg border border-line px-3 py-2 hover:bg-canvas" onClick={() => setSeleccion(aviso)}>Actualizar</button>
                </li>
              );
            })}
          </ul>
        </div>
      </details>
      {seleccion && <RegistroTabla tabla={seleccion.tabla} filas={datos[seleccion.tabla]}
        casos={datos.casos} reuniones={datos.reuniones} esAdmin={esAdmin} abrirCon={seleccion.fila}
        alCerrarFormulario={() => setSeleccion(null)} onCambio={recargar} />}
    </>
  );
}
