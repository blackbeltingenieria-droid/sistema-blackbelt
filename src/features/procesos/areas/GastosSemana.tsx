import { useEffect, useState } from 'react';
import { getCostCategories } from '../../catalogs/services/catalog-service';
import type { CostCategory } from '../../catalogs/types';
import { type GastoPanel, disponible, estado, vinculado, type Gasto } from './gastos';
import { fecha, soles, type Encargo } from './modelo';

type Props={a:Encargo;semana:string;hoy:string;movimientos:GastoPanel[];gastos:Gasto[];cambiar:(g:Gasto[])=>void};
export function GastosSemana({a,semana,hoy,movimientos,gastos,cambiar}:Props){
  const [categorias,cargar]=useState<CostCategory[]>([]);
  const [error,fallo]=useState(false);
  useEffect(()=>{getCostCategories().then(c=>{cargar(c);fallo(!c.length)}).catch(()=>fallo(true))},[]);
  const actuales=movimientos.filter(m=>vinculado(m,a.id,semana));
  const opciones=movimientos.filter(m=>disponible(m,a,semana)).sort((x,y)=>y.status.localeCompare(x.status));
  const mes=semana.slice(0,7);
  const ultimo=new Date(Date.UTC(+mes.slice(0,4),+mes.slice(5),0)).toISOString().slice(0,10);
  const max=hoy<ultimo?hoy:ultimo;
  const nuevo=()=>cambiar([...gastos,{concepto:'',importe:'',fecha:hoy>=semana&&hoy<=max&&Date.parse(hoy)-Date.parse(semana)<7*86400000?hoy:semana,categoria:0,metodo:'',numero:''}]);
  return <section className="gastos-semana">
    <h3>Gastos de la semana</h3>{error&&<small role="alert">No se pudieron cargar las categorías.</small>}
    {actuales.map(m=><div className="gasto-ficha" key={m.id}><b>{m.detail} · {soles(m.amount)}</b>
      <small>{m.movement_code} · {estado(m)}{m.operacion&&' · Op. '+m.operacion}</small>
      {m.status==='BORRADOR'&&m.vinculo?.observacion&&<p>{m.vinculo.observacion}</p>}</div>)}
    {gastos.map((g,i)=>{
      const editar=(c:Partial<Gasto>)=>cambiar(gastos.map((x,j)=>i===j?{...x,...c}:x));
      return <div key={i} className="gasto-ficha">
        <div className="fila"><b>{'id' in g?'Vincular sin duplicar':'Nuevo borrador'}</b>
          <button type="button" className="enlace" onClick={()=>cambiar(gastos.filter((_,j)=>i!==j))}>Quitar</button></div>
        {'id' in g?<label>Gasto del área en Finanzas · mismo mes
          <select aria-label="Gasto de Finanzas" required value={g.id||''} onChange={e=>editar({id:+e.target.value})}>
            <option value="">Seleccione un movimiento</option>
            {opciones.filter(m=>m.id===g.id||!gastos.some(x=>'id' in x&&x.id===m.id)).map(m=>
              <option key={m.id} value={m.id}>{soles(m.amount)} · {m.detail} · {fecha(m.movement_date)} · {estado(m)} · {m.movement_code}{m.operacion&&' · Op. '+m.operacion}</option>)}
          </select></label>:<>
          <label>Concepto<input required maxLength={140} value={g.concepto} onChange={e=>editar({concepto:e.target.value})} placeholder="Ej. Publicidad en Facebook"/></label>
          <label>Monto (S/)<input type="number" required step=".01" min=".01" value={g.importe} onChange={e=>editar({importe:e.target.value})}/></label>
          <label>Fecha del gasto<input type="date" required min={mes+'-01'} max={max} value={g.fecha} onChange={e=>editar({fecha:e.target.value})}/></label>
          <label>Categoría<select aria-label="Categoría" required value={g.categoria||''} onChange={e=>editar({categoria:+e.target.value})}>
            <option value="">Seleccione la categoría</option>{categorias.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
          <label>Método de pago<select value={g.metodo} onChange={e=>editar({metodo:e.target.value})}>
            <option value="">Sin especificar</option>{['Transferencia','Efectivo','Yape','Tarjeta','Plin'].map(m=><option key={m} value={m.toUpperCase()}>{m}</option>)}</select></label>
          <label>Número de operación bancaria (opcional)<input maxLength={60} value={g.operacion??''} onChange={e=>editar({operacion:e.target.value})} placeholder="Tal como figura en el banco"/></label>
          <small>Si coinciden la fecha, el concepto y el importe, indique una operación distinta para que Henry la revise.</small>
          <label>Número de comprobante (opcional)<input maxLength={50} value={g.numero} onChange={e=>editar({numero:e.target.value})}/></label>
          <label>Adjuntar comprobante (opcional)<input type="file" accept=".pdf,.jpg,.jpeg,.png" onChange={e=>{editar({archivo:e.target.files?.[0]});e.target.value=''}}/></label>
          {g.archivo&&<button type="button" className="enlace" onClick={()=>editar({archivo:undefined})}>Quitar archivo</button>}
          <small>{g.archivo?.name||'PDF, JPG o PNG hasta 5 MB'} · Acceso privado de Gerencia</small>
        </>}
      </div>;
    })}
    <div className="acciones"><button type="button" className="linea" onClick={nuevo}>+ Nuevo gasto</button>
      <button type="button" className="linea" disabled={!opciones.length} onClick={()=>cambiar([...gastos,{id:0}])}>Vincular existente</button></div>
    <small>{!opciones.length?'No hay gastos disponibles del área este mes. ':''}{gastos.length?'Al guardar la semana, Finanzas recibirá los gastos nuevos para revisión.':'Si no tuvo gastos, continúe con la meta.'}</small>
  </section>;
}
