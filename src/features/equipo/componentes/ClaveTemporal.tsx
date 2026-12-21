// features/equipo/componentes/ClaveTemporal.tsx — muestra la clave una sola vez.
import { useState } from 'react';
import { crearAcceso, VIGENCIA_HORAS } from '../datos/servicio';
import { ErrorForm, useYo } from './comun';

export function ClaveTemporal({ clave, correo }: { clave: string; correo: string }) {
  const [copiada, copiar] = useState(false);
  return <div className="eq-nota ok" role="status"><p><b>Clave temporal de {correo}</b></p><p className="text-2xl font-mono my-2" data-testid="clave-temporal">{clave}</p>
    <p>Se muestra solo ahora. Vence en {VIGENCIA_HORAS} horas y se cambia en el primer ingreso.</p>
    <button type="button" className="eq-btn" onClick={() => { navigator.clipboard?.writeText(clave).then(() => copiar(true)).catch(() => copiar(false)); }}>{copiada ? 'Copiada' : 'Copiar clave'}</button></div>;
}
export function GenerarClave({ id, correo, texto }: { id: number; correo: string; texto: string }) {
  const { yo } = useYo(); const [clave, mostrar] = useState(''); const [error, fallar] = useState(''); const [ocupado, bloquear] = useState(false);
  if (clave) return <ClaveTemporal clave={clave} correo={correo} />;
  return <><button type="button" className="eq-btn" disabled={ocupado} onClick={async () => { bloquear(true); fallar(''); try { mostrar(await crearAcceso(yo.id, id)); } catch (err) { fallar((err as Error).message); } bloquear(false); }}>{ocupado ? 'Generando…' : texto}</button><ErrorForm>{error}</ErrorForm></>;
}
