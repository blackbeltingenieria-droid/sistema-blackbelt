import { SEED_COST_CATEGORIES } from '../../catalogs/services/seed-data';
import type { EnrichedMovement } from '../../movements/types';
import { addDays } from '../../../lib/autofill';
import { useState } from 'react';
import { Link2, Receipt } from 'lucide-react';
import { disponible, estado, leerAdjunto, vinculado, type Gasto } from './gastosDemo';
import { fecha, soles, type Encargo } from './modelo';

type Props={a:Encargo;semana:string;hoy:string;movimientos:EnrichedMovement[];gastos:Gasto[];cambiar:(g:Gasto[])=>void};
export function GastosSemanaDemo({a,semana,hoy,movimientos,gastos,cambiar}:Props){
  const actuales=movimientos.filter(m=>vinculado(m,a.id,semana));
  const opciones=movimientos.filter(m=>disponible(m,a,semana)).sort((x,y)=>y.status.localeCompare(x.status));
  const mes=semana.slice(0,7);
  const ultimo=new Date(Date.UTC(+mes.slice(0,4),+mes.slice(5),0)).toISOString().slice(0,10);
  const finSemana=addDays(semana,6);
  const tope=finSemana>ultimo?finSemana:ultimo;
  const max=hoy<tope?hoy:tope;
  const [aviso,avisar]=useState('');
  const nuevo=()=>cambiar([...gastos,{concepto:'',importe:'',fecha:hoy>=semana&&hoy<=max&&Date.parse(hoy)-Date.parse(semana)<7*86400000?hoy:semana,categoria:0,metodo:'',numero:''}]);
  return <section className="gastos-semana">
    <h3>¿Hubo gastos?</h3>
    {actuales.map(m=><div className="gasto-ficha" key={m.id}><b>{m.detail} · {soles(m.amount)}</b>
      <small>{estado(m)}</small>
      {m.status==='BORRADOR'&&m.procesoDemo?.observacion&&<p>{m.procesoDemo.observacion}</p>}</div>)}
    {gastos.map((g,i)=>{
      const editar=(c:Partial<Gasto>)=>cambiar(gastos.map((x,j)=>i===j?{...x,...c}:x));
      return <div key={i} className="gasto-ficha">
        <div className="fila"><b>{'id' in g?'Gasto ya registrado':'Gasto nuevo'}</b>
          <button type="button" className="enlace" onClick={()=>cambiar(gastos.filter((_,j)=>i!==j))}>Quitar</button></div>
        {'id' in g?<label>¿Cuál es?
          <select aria-label="Gasto de Finanzas" required value={g.id||''} onChange={e=>editar({id:+e.target.value})}>
            <option value="">Seleccione un movimiento</option>
            {opciones.filter(m=>m.id===g.id||!gastos.some(x=>'id' in x&&x.id===m.id)).map(m=>
              <option key={m.id} value={m.id}>{soles(m.amount)} · {m.detail} · {fecha(m.movement_date)} · {estado(m)} · {m.movement_code}{m.operacion&&' · Op. '+m.operacion}</option>)}
          </select></label>:<><div className="gasto-campos">
          <label>Concepto<input required maxLength={140} value={g.concepto} onChange={e=>editar({concepto:e.target.value})} placeholder="Ej. Publicidad en Facebook"/></label>
          <label>Monto (S/)<input type="number" required step=".01" min=".01" value={g.importe} onChange={e=>editar({importe:e.target.value})}/></label>
          <label>Fecha del gasto<input type="date" required min={mes+'-01'} max={max} value={g.fecha} onChange={e=>editar({fecha:e.target.value})}/></label>
          <label>Categoría<select aria-label="Categoría" required value={g.categoria||''} onChange={e=>editar({categoria:+e.target.value})}>
            <option value="">Seleccione la categoría</option>{SEED_COST_CATEGORIES.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
          <label>Método de pago<select value={g.metodo} onChange={e=>editar({metodo:e.target.value})}>
            <option value="">Sin especificar</option>{['Transferencia','Efectivo','Yape','Tarjeta','Plin'].map(m=><option key={m} value={m.toUpperCase()}>{m}</option>)}</select></label>
          <label>Número de operación bancaria (opcional)<input maxLength={60} value={g.operacion??''} onChange={e=>editar({operacion:e.target.value})} placeholder="Tal como figura en el banco"/></label>
          <label>Número de comprobante (opcional)<input maxLength={50} value={g.numero} onChange={e=>editar({numero:e.target.value})}/></label></div>
          <label>Adjuntar comprobante (opcional)<input type="file" accept=".pdf,.jpg,.jpeg,.png" onChange={async e=>{const f=e.target.files?.[0];e.target.value='';if(!f)return;try{const archivo=await leerAdjunto(f);avisar('');editar({archivo})}catch(err){avisar((err as Error).message)}}}/></label>
          {g.archivo&&<button type="button" className="enlace" onClick={()=>editar({archivo:undefined})}>Quitar archivo</button>}
          {aviso&&<p role="alert">{aviso}</p>}
          <small>{g.archivo?.nombre||'PDF, JPG o PNG de hasta 5 MB'}</small>
        </>}
      </div>;
    })}
    <div className="acciones"><button type="button" className="linea" onClick={nuevo}><Receipt size={20} aria-hidden/>Nuevo gasto</button>
      <button type="button" className="linea" disabled={!opciones.length} onClick={()=>cambiar([...gastos,{id:0}])}><Link2 size={20} aria-hidden/>Vincular existente</button></div>
    {gastos.length>0&&<small>Al guardar, Gerencia recibirá los gastos nuevos para validarlos.</small>}
  </section>;
}
