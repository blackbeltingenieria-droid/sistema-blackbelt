import { useValidaGastos } from '../../equipo/datos/servicio';
import { useAuth } from '../../auth/hooks/useAuth';
import type { DatosBanco } from '../types';
export function DatosOperacion({v,patch,error,bloqueada}:{v:DatosBanco;patch:(c:DatosBanco)=>void;error:string|null;bloqueada:boolean}){
  const {user}=useAuth(),gerencia=useValidaGastos(user?.id);
  return <div className="space-y-2">
    <label className="bb-label">Número de operación bancaria
      <input className="bb-input" maxLength={60} value={v.operacion??''} readOnly={bloqueada}
        placeholder="Opcional · conserve los ceros iniciales" onChange={e=>patch({operacion:e.target.value})}/>
    </label>
    {gerencia&&<details open={!!v.justificacion||error?.includes('coincidente')||undefined}>
      <summary className="cursor-pointer text-sm">Justificar un gasto coincidente</summary>
      <label className="bb-label">¿Qué distingue esta operación?
        <textarea className="bb-input" maxLength={400} value={v.justificacion??''}
          placeholder="Ej. Comisión por la transferencia al proveedor de diseño" onChange={e=>patch({justificacion:e.target.value})}/>
      </label>
      <small>Verifique el extracto. Quedarán registrados el motivo, la fecha y su usuario.</small>
    </details>}
  </div>;
}
