// Lecturas de la base para los correos. Solo consulta: no modifica ningún registro.
import postgres from 'postgres';
import { computeControl, computeMes } from '../src/features/movements/domain/movement-rules.js';
import type { Datos } from '../src/features/procesos/domain/indicadores.js';
import type { Objetivo } from '../src/features/procesos/domain/objetivos.js';
import type { Cuenta } from './informe.js';
import type { Fuente, Movimiento, Vencido } from './situacion.js';

/** Lo mínimo de `postgres` que se usa aquí; las pruebas lo sustituyen por una base local. */
export type Sql = { <T=Record<string,unknown>>(partes:TemplateStringsArray,...valores:(string|number|null)[]):PromiseLike<T[]>; end():Promise<void> };
export const conectar = () => postgres(process.env.POSTGRES_URL!,{max:1,prepare:false,ssl:'require',connect_timeout:8}) as unknown as Sql;

export const leerCuentas = (sql:Sql, ids:number[]) => sql<Cuenta>`
  select u.id::int as id,u.full_name as nombre,u.email,r.code='admin' as admin
  from public.users u join public.roles r on r.id=u.role_id
  where u.active and u.id::text = any(string_to_array(${ids.join(',')},',')) order by u.id`;

/** Objetivos de los últimos meses con su avance más reciente. */
export const leerPlan = async (sql:Sql, hoy:string) => (await sql<{meta:Objetivo}>`
  select to_jsonb(o) || jsonb_build_object('avances',coalesce((
    select jsonb_build_array(jsonb_build_object('valor',a.valor,'fecha',a.fecha))
    from procesos.avances_plan a where a.objetivo=o.id order by a.id desc limit 1
  ),'[]'::jsonb)) as meta from procesos.objetivos o
  where o.fin >= ${hoy}::date-130 and o.inicio <= ${hoy}::date+7`).map(f=>f.meta);

export type Pendiente = {responsable:number; titulo:string; detalle:string; limite:string};
export const leerCompromisos = (sql:Sql, hoy:string) => sql<Pendiente>`
  select responsable_id::int as responsable,titulo,detalle,fin::text as limite from (
    select responsable_id,titulo,'Seguimiento' as detalle,fecha_limite as fin from procesos.seguimiento
      where avance_pct < 100 and inicio<=${hoy}::date
    union all select responsable_id,descripcion,'Acuerdo',fecha_limite from procesos.acuerdos where fecha_cumplido is null
    union all select responsable_id,descripcion,'No conformidad',fecha_limite from procesos.no_conformidades where fecha_cierre is null
    union all select responsable_id,descripcion,'Reclamo',fecha+plazo_dias from procesos.reclamos where fecha_respuesta is null
  ) p where fin between ${hoy}::date-60 and ${hoy}::date+3 and responsable_id is not null order by fin`;

export type Observado = {usuario:number; concepto:string|null; motivo:string; dia:string};
export const leerObservados = (sql:Sql) => sql<Observado>`
  select g.usuario::int as usuario,m.detail as concepto,g.observacion as motivo,(g.revisado at time zone 'America/Lima')::date::text as dia
  from procesos.gastos g join public.movements m on m.id=g.movimiento
  where g.observacion is not null and m.status='BORRADOR' order by g.revisado`;

export const leerSemanas = (sql:Sql, desde:string) => sql<{id:string;semana:string}>`
  select id,semana::text as semana from procesos.semanas_area where semana >= ${desde}::date`;

type Fila = Omit<Movimiento,'mes'|'control'> & {movement_code:string; unidad:string; business_unit_id:number; cost_category_id:number; expense_class:never};
export async function leerFuente(sql:Sql, hoy:string, plan:Objetivo[], semanas:{id:string;semana:string}[]):Promise<Fuente> {
  const filas=await sql<Fila>`
    select m.id::int as id,m.movement_code,m.movement_date::text as movement_date,m.record_type::text as record_type,m.amount::float8 as amount,
      m.business_unit_id::int as business_unit_id,m.area_id::int as area_id,m.cost_category_id::int as cost_category_id,m.expense_class::text as expense_class,
      m.detail,m.status::text as status,(m.created_at at time zone 'America/Lima')::date::text as creado,b.code as unidad,
      g.movimiento is not null as "deProcesos",g.observacion,o.motivo as justificacion
    from public.movements m join public.business_units b on b.id=m.business_unit_id
    left join procesos.gastos g on g.movimiento=m.id left join procesos.operaciones_bancarias o on o.movimiento=m.id
    where m.movement_date >= ${hoy}::date-400 or m.status='BORRADOR'`;
  const presupuestos=await sql<Fuente['presupuestos'][number]>`
    select month,area_id::int as area_id,cost_target::float8 as cost_target from public.budgets where month >= to_char(${hoy}::date-70,'YYYY-MM')`;
  const areas=await sql<Fuente['areas'][number]>`select id::int as id,code from public.areas`;
  const [t]=await sql<{d:Omit<Datos,'plan'>}>`
    select jsonb_build_object(
      'contactos',(select coalesce(jsonb_agg(to_jsonb(x)),'[]') from procesos.contactos x),
      'casos',(select coalesce(jsonb_agg(to_jsonb(x)),'[]') from procesos.casos x),
      'partes',(select coalesce(jsonb_agg(to_jsonb(x)),'[]') from procesos.partes x),
      'entregas',(select coalesce(jsonb_agg(to_jsonb(x)),'[]') from procesos.entregas x),
      'encuestas',(select coalesce(jsonb_agg(to_jsonb(x)),'[]') from procesos.encuestas x),
      'muestreos',(select coalesce(jsonb_agg(to_jsonb(x)),'[]') from procesos.muestreos x),
      'no_conformidades',(select coalesce(jsonb_agg(to_jsonb(x)),'[]') from procesos.no_conformidades x),
      'reclamos',(select coalesce(jsonb_agg(to_jsonb(x)),'[]') from procesos.reclamos x),
      'acuerdos',(select coalesce(jsonb_agg(to_jsonb(x)),'[]') from procesos.acuerdos x),
      'metas',(select coalesce(jsonb_agg(to_jsonb(x)),'[]') from procesos.metas x),
      'mediciones',(select coalesce(jsonb_agg(to_jsonb(x)),'[]') from procesos.mediciones x)) as d`;
  const acuerdos=await sql<Vencido>`
    select id::int as id,descripcion as texto,fecha_limite::text as limite,responsable from procesos.acuerdos where fecha_cumplido is null`;
  const reclamos=await sql<Vencido>`
    select id::int as id,descripcion as texto,(fecha+plazo_dias)::text as limite,responsable from procesos.reclamos where fecha_respuesta is null`;
  return {presupuestos,areas,semanas,acuerdos,reclamos,procesos:{...t.d,plan},
    movimientos:filas.map(m=>({...m,mes:computeMes(m.movement_date),control:computeControl(m,m.unidad)}))};
}

export type Envio = {clave:string; tipo:string; dia:string; criticos:string[]; estado:string};
/** null = la tabla todavía no existe en esta base. */
export async function leerEnvios(sql:Sql, hoy:string, usuario:number):Promise<Envio[]> {
  return await sql<Envio>`select clave,tipo,dia::text as dia,to_jsonb(criticos) as criticos,estado
    from procesos.envios_correo where usuario=${usuario} and dia >= ${hoy}::date-45`;
}
export async function hayRegistro(sql:Sql) {
  const [r]=await sql<{si:boolean}>`select to_regclass('procesos.envios_correo') is not null as si`;
  return r?.si===true;
}
export async function anotarEnvio(sql:Sql, e:{clave:string;usuario:number;tipo:string;dia:string;asunto:string;criticos:string[];estado:string;intentos:number;error:string|null}) {
  await sql`insert into procesos.envios_correo(clave,usuario,tipo,dia,asunto,criticos,estado,intentos,error)
    values (${e.clave},${e.usuario},${e.tipo},${e.dia}::date,${e.asunto},
      array(select jsonb_array_elements_text(${JSON.stringify(e.criticos)}::text::jsonb)),${e.estado},${e.intentos}::int,${e.error})
    on conflict (clave) do update set estado=excluded.estado,intentos=envios_correo.intentos+excluded.intentos,error=excluded.error,
      criticos=excluded.criticos,asunto=excluded.asunto,fecha=now()`;
}
