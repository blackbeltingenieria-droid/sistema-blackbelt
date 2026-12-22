// features/equipo/componentes/EntradaDemo.tsx — entrada de la demo: elegir una persona o probar el acceso con clave.
import { useState, type FormEvent } from 'react';
import { useAuth } from '../../auth/hooks/useAuth';
import { definirClave, entrarConClave, tieneFicha } from '../datos/servicio';
import { ErrorForm } from './comun';

export function EntradaDemo() {
  const { users, signIn, refresh } = useAuth(); const [error, fallar] = useState(''); const [ocupado, bloquear] = useState(false); const [cambio, pedir] = useState<{ correo: string; clave: string } | null>(null);
  const nombre = (s: string) => s.replace(/^DEMO - /, ''); const equipo = users.filter((u) => tieneFicha(u.id)); const otros = users.filter((u) => !tieneFicha(u.id));
  async function entrar(ev: FormEvent<HTMLFormElement>) {
    ev.preventDefault(); if (ocupado) return; const f = new FormData(ev.currentTarget); bloquear(true); fallar('');
    try {
      if (cambio) { const nueva = String(f.get('nueva')); if (nueva !== f.get('repite')) throw new Error('Las dos claves no coinciden.'); await refresh(await definirClave(cambio.correo, cambio.clave, nueva)); }
      else { const correo = String(f.get('correo')); const clave = String(f.get('clave')); const r = await entrarConClave(correo, clave); if (r.cambiar) pedir({ correo, clave }); else await refresh(r.id); }
    } catch (err) { fallar((err as Error).message); }
    bloquear(false);
  }
  return <div className="eq eq-form">
    <p className="eq-suave">Demostración con datos ficticios. Lo que registre se guarda solo en este navegador.</p>
    <form key={cambio ? 'cambio' : 'entrar'} className="eq-panel" onSubmit={entrar} data-testid="entrada-clave">{cambio ? <>
      <h2>Defina su clave personal</h2><p className="eq-suave">La clave temporal deja de servir. Use al menos 10 caracteres.</p>
      <label>Clave nueva<input name="nueva" type="password" required minLength={10} autoComplete="new-password" autoFocus /></label><label>Repítala<input name="repite" type="password" required autoComplete="new-password" /></label>
    </> : <><h2>Ingresar con correo y clave</h2><p className="eq-suave">Para las cuentas que cree en Colaboradores.</p>
      <label>Correo<input name="correo" type="email" required autoComplete="username" /></label><label>Clave<input name="clave" type="password" required autoComplete="current-password" /></label></>}
      <ErrorForm>{error}</ErrorForm><button className="eq-btn" disabled={ocupado}>{ocupado ? 'Comprobando…' : cambio ? 'Guardar e ingresar' : 'Ingresar'}</button></form>
    {!cambio && <><h2>O elija a quién representar</h2><ul className="eq-form list-none">{equipo.map((u) => <li key={u.id}><button type="button" className="eq-btn w-full !justify-start" onClick={() => signIn(u.id)}>{nombre(u.fullName)}</button></li>)}</ul>
      {!!otros.length && <details><summary>Otros usuarios de ejemplo del sistema anterior</summary><ul className="eq-form list-none">{otros.map((u) => <li key={u.id}><button type="button" className="eq-btn w-full !justify-start" onClick={() => signIn(u.id)}>{nombre(u.fullName)}</button></li>)}</ul></details>}</>}
  </div>;
}
