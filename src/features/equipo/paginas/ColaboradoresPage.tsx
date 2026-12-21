// features/equipo/paginas/ColaboradoresPage.tsx — lista del equipo y sus accesos.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { estructura, grupoDe } from '../../procesos/areas/modelo';
import { perfilDe } from '../dominio/permisos';
import type { Persona } from '../dominio/tipos';
import { Chip, dia, nombreDe, Pagina, useYo } from '../componentes/comun';

export function ChipAcceso({ p, hoy }: { p: Persona; hoy: string }) {
  if (!p.activo) return <Chip>Desactivado</Chip>;
  if (p.fin && p.fin < hoy) return <Chip tono="peligro">Período terminado</Chip>;
  if (p.ingreso > hoy) return <Chip>Ingresa el {dia(p.ingreso)}</Chip>;
  if (p.acceso.estado === 'sin_acceso') return <Chip tono="alerta">Falta crear su acceso</Chip>;
  if (p.acceso.estado === 'clave_temporal') return <Chip tono="alerta">Aún no ingresa</Chip>;
  return <Chip tono="ok">Activo</Chip>;
}

export function ColaboradoresPage() {
  const { e, hoy } = useYo(); const [busca, buscar] = useState(''); const [area, filtrar] = useState(''); const [cuales, elegir] = useState<'vigentes' | 'otros'>('vigentes');
  const lista = e.personas.filter((p) => (cuales === 'vigentes') === (p.activo && (!p.fin || p.fin >= hoy)) && (!area || grupoDe(p.area) === area) && `${p.nombre} ${p.cargo} ${p.correo}`.toLowerCase().includes(busca.trim().toLowerCase()));
  return <Pagina titulo="Colaboradores" bajada="Quién trabaja en BLACKBELT, qué hace y a qué puede acceder." acciones={<Link className="eq-btn pri" to="/colaboradores/nuevo">Nuevo colaborador</Link>}>
    <section className="eq-panel" aria-label="Lista de colaboradores">
      <div className="eq-filtros"><label>Buscar<input type="search" value={busca} onChange={(ev) => buscar(ev.target.value)} placeholder="Nombre, cargo o correo" /></label><label>Área<select value={area} onChange={(ev) => filtrar(ev.target.value)}><option value="">Todas</option>{estructura.map((g) => <option key={g.code} value={g.code}>{g.name}</option>)}</select></label><label>Mostrar<select value={cuales} onChange={(ev) => elegir(ev.target.value as typeof cuales)}><option value="vigentes">Vigentes</option><option value="otros">Retirados o vencidos</option></select></label></div>
      {!lista.length ? <p className="eq-vacio">Nadie coincide con la búsqueda.</p> : <table className="eq-tabla"><thead><tr><th>Persona</th><th>Perfil</th><th>Supervisor</th><th>Acceso</th></tr></thead><tbody>{lista.map((p) => <tr key={p.id}><th scope="row"><Link to={`/colaboradores/${p.id}`}>{p.nombre}</Link><small>{p.cargo}</small></th><td data-t="Perfil"><span>{perfilDe(p.perfil).nombre}</span></td><td data-t="Supervisor"><span>{p.supervisorId ? nombreDe(e, p.supervisorId) : 'No aplica'}</span></td><td data-t="Acceso"><ChipAcceso p={p} hoy={hoy} /></td></tr>)}</tbody></table>}
    </section>
  </Pagina>;
}
