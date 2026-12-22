// features/equipo/paginas/ColaboradoresPage.tsx — lista del equipo y sus accesos.
import { useState } from 'react';
import { UserPlus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Cara, Vacio } from '../../../components/ui/visual';
import { estructura, grupoDe } from '../../procesos/areas/modelo';
import type { Persona } from '../dominio/tipos';
import { Chip, dia, nombreDe, Pagina, primerNombre, useYo } from '../componentes/comun';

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
  return <Pagina titulo="Colaboradores" acciones={<Link className="eq-btn pri" to="/colaboradores/nuevo"><UserPlus size={20} aria-hidden />Nuevo colaborador</Link>}>
    <section className="eq-panel" aria-label="Lista de colaboradores">
      <div className="eq-filtros"><label>Buscar<input type="search" value={busca} onChange={(ev) => buscar(ev.target.value)} placeholder="Nombre, cargo o correo" /></label><label>Área<select value={area} onChange={(ev) => filtrar(ev.target.value)}><option value="">Todas</option>{estructura.map((g) => <option key={g.code} value={g.code}>{g.name}</option>)}</select></label><label>Mostrar<select value={cuales} onChange={(ev) => elegir(ev.target.value as typeof cuales)}><option value="vigentes">Vigentes</option><option value="otros">Retirados o vencidos</option></select></label></div>
      {!lista.length ? <Vacio de="colaboradores" titulo="Nadie coincide con la búsqueda" /> : <ul className="fichas">{lista.map((p) => <li key={p.id}><Cara nombre={p.nombre} /><div><Link className="todo" to={`/colaboradores/${p.id}`}>{p.nombre}</Link><small>{p.cargo}</small></div>
        <span className="pie"><ChipAcceso p={p} hoy={hoy} />{p.supervisorId && <small>Con {primerNombre(nombreDe(e, p.supervisorId))}</small>}</span></li>)}</ul>}
    </section>
  </Pagina>;
}
