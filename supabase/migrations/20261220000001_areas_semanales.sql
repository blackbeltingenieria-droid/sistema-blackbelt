BEGIN;
-- No se insertan datos de demostración. Cada ámbito es área/proceso.
CREATE TABLE procesos.semanas_area (
  id text NOT NULL, semana date NOT NULL CHECK(extract(isodow from semana)=1),
  usuario bigint NOT NULL REFERENCES public.users(id), horas numeric(6,2) NOT NULL CHECK(horas BETWEEN 0 AND 168),
  cantidad integer NOT NULL CHECK(cantidad>=0), gasto numeric(14,2) NOT NULL CHECK(gasto>=0),
  actividades jsonb NOT NULL CHECK(jsonb_typeof(actividades)='array' AND jsonb_array_length(actividades)<=10 AND octet_length(actividades::text)<=2000),
  nota text NOT NULL CHECK(length(nota)<=300), fecha date NOT NULL, version integer NOT NULL DEFAULT 1,
  PRIMARY KEY(id,semana,usuario)
);
CREATE TABLE procesos.parametros_semana (
  id text NOT NULL, mes text NOT NULL, meta integer NOT NULL CHECK(meta>0),
  tarifa numeric(12,2) NOT NULL CHECK(tarifa>0), autor bigint NOT NULL REFERENCES public.users(id),
  version integer NOT NULL DEFAULT 1, PRIMARY KEY(id,mes)
);
CREATE TABLE procesos.agenda_area (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, area text NOT NULL,
  asunto text NOT NULL CHECK(length(btrim(asunto)) BETWEEN 1 AND 100),
  dia date NOT NULL, hora time NOT NULL, invitados bigint[] NOT NULL CHECK(cardinality(invitados) BETWEEN 2 AND 4),
  autor bigint NOT NULL REFERENCES public.users(id), nota text NOT NULL CHECK(length(nota)<=2000),
  estado text NOT NULL CHECK(estado IN ('Programada','Cancelada','Realizada')), version integer NOT NULL DEFAULT 1
);
ALTER TABLE procesos.semanas_area ENABLE ROW LEVEL SECURITY;
ALTER TABLE procesos.parametros_semana ENABLE ROW LEVEL SECURITY;
ALTER TABLE procesos.agenda_area ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON procesos.semanas_area,procesos.parametros_semana,procesos.agenda_area FROM PUBLIC,anon,authenticated;

CREATE FUNCTION procesos.responsable_area(clave text) RETURNS bigint
LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT CASE
 WHEN clave IN ('DIR/E.01','FIN/S.01','U01-OPS/M.03','U01-MEJ/M.06','U02-DEV/M.03','U02-IMP/M.03','U03-TEC/M.03','U04-CAM/M.03','U05-CON/M.06','U05-CAP/M.08') THEN 1
 WHEN clave IN ('ADM/S.03','ADM/S.04','ADM/S.05','RRHH/S.02','CAL/E.02','CAL/M.07','U01-CAL/E.02','U03-REV/E.02') THEN 2
 WHEN clave IN ('DIR/E.04','U02-DAT/M.02','U03-MET/M.02','U03-MET/M.05','U04-INT/M.02','U05-INN/M.05') THEN 3
 WHEN clave IN ('MKT/E.03','MKT/M.01','U05-MER/E.03') THEN 4 END::bigint
$$;
CREATE FUNCTION procesos.panel_area(mes_consulta text, accion text DEFAULT 'leer', datos jsonb DEFAULT '{}'::jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
 actor bigint:=procesos.mi_id();
 gerente boolean:=coalesce(procesos.es_gerente(),false);
 ahora timestamp:=clock_timestamp() AT TIME ZONE 'America/Lima';
 clave text:=datos->>'id';
 lunes date;
 v integer:=coalesce((datos->>'version')::integer,0);
 cita procesos.agenda_area;
 previa procesos.agenda_area;
BEGIN
 IF actor IS NULL OR NOT (gerente OR coalesce(actor=3 AND procesos.mi_perfil()='investigacion',false)
      OR coalesce(actor=4 AND procesos.mi_perfil()='marketing',false)) THEN RAISE EXCEPTION 'Sin acceso al panel'; END IF;
 IF mes_consulta IS NULL OR mes_consulta !~ '^[0-9]{4}-(0[1-9]|1[0-2])$' THEN RAISE EXCEPTION 'Mes inválido'; END IF;
 IF accion='semana' THEN
   lunes:=(datos->>'semana')::date;
   IF procesos.responsable_area(clave) IS DISTINCT FROM actor OR lunes>ahora::date OR to_char(lunes,'YYYY-MM')<>mes_consulta
     OR NOT EXISTS(SELECT 1 FROM public.areas WHERE code=split_part(clave,'/',1)) THEN RAISE EXCEPTION 'Asignación o semana inválida'; END IF;
   PERFORM pg_advisory_xact_lock(41269,actor::integer);
   IF (SELECT coalesce(sum(horas),0) FROM procesos.semanas_area WHERE usuario=actor AND semana=lunes AND id<>clave)
     +(datos->>'horas')::numeric>168 THEN RAISE EXCEPTION 'Exceso de horas'; END IF;
   IF EXISTS(SELECT 1 FROM jsonb_array_elements(datos->'actividades') x WHERE jsonb_typeof(x)<>'string') THEN RAISE EXCEPTION 'Actividad inválida'; END IF;
   INSERT INTO procesos.semanas_area AS s(id,semana,usuario,horas,cantidad,gasto,actividades,nota,fecha)
   VALUES(clave,lunes,actor,(datos->>'horas')::numeric,(datos->>'cantidad')::integer,(datos->>'gasto')::numeric,datos->'actividades',datos->>'nota',ahora::date)
   ON CONFLICT(id,semana,usuario) DO UPDATE SET horas=excluded.horas,cantidad=excluded.cantidad,gasto=excluded.gasto,
     actividades=excluded.actividades,nota=excluded.nota,fecha=excluded.fecha,version=s.version+1 WHERE s.version=v;
   IF NOT FOUND THEN RAISE EXCEPTION 'Versión anterior' USING ERRCODE='40001'; END IF;
 ELSIF accion='parametros' AND gerente THEN
   IF procesos.responsable_area(clave) IS NULL THEN RAISE EXCEPTION 'Proceso desconocido'; END IF;
   INSERT INTO procesos.parametros_semana AS p(id,mes,meta,tarifa,autor)
    VALUES(clave,mes_consulta,(datos->>'meta')::integer,(datos->>'tarifa')::numeric,actor)
    ON CONFLICT(id,mes) DO UPDATE SET meta=excluded.meta,tarifa=excluded.tarifa,autor=actor,version=p.version+1 WHERE p.version=v;
   IF NOT FOUND THEN RAISE EXCEPTION 'Versión anterior' USING ERRCODE='40001'; END IF;
 ELSIF accion='agenda' AND gerente THEN
   PERFORM pg_advisory_xact_lock(41269,0);
   cita:=jsonb_populate_record(NULL::procesos.agenda_area,datos);
   IF cita.id IS NOT NULL THEN
     SELECT * INTO previa FROM procesos.agenda_area WHERE id=cita.id FOR UPDATE;
     IF NOT FOUND OR previa.estado<>'Programada' OR previa.version<>v THEN RAISE EXCEPTION 'Versión anterior' USING ERRCODE='40001'; END IF;
   END IF;
   IF cita.estado IN ('Cancelada','Realizada') THEN
     IF previa.id IS NULL OR (cita.estado='Realizada' AND previa.dia+previa.hora>ahora) THEN RAISE EXCEPTION 'Estado inválido'; END IF;
     UPDATE procesos.agenda_area SET estado=cita.estado,version=version+1 WHERE id=previa.id;
   ELSE
     IF cita.dia+cita.hora<=ahora OR extract(second from cita.hora)<>0 OR cita.hora='24:00'::time
       OR NOT EXISTS(SELECT 1 FROM public.areas WHERE code=cita.area)
       OR NOT actor=ANY(cita.invitados)
       OR cardinality(cita.invitados)<>(SELECT count(*) FROM public.users WHERE active AND id IN (1,2,3,4) AND id=ANY(cita.invitados))
       THEN RAISE EXCEPTION 'Reunión inválida'; END IF;
     IF EXISTS(SELECT 1 FROM procesos.agenda_area WHERE estado='Programada' AND id IS DISTINCT FROM cita.id
       AND dia=cita.dia AND hora=cita.hora AND invitados && cita.invitados) THEN RAISE EXCEPTION 'Horario ocupado' USING ERRCODE='23505'; END IF;
     IF cita.id IS NULL THEN
       INSERT INTO procesos.agenda_area(area,asunto,dia,hora,invitados,autor,nota,estado)
        VALUES(cita.area,cita.asunto,cita.dia,cita.hora,cita.invitados,actor,cita.nota,'Programada');
     ELSE
       UPDATE procesos.agenda_area SET area=cita.area,asunto=cita.asunto,dia=cita.dia,hora=cita.hora,
        invitados=cita.invitados,nota=cita.nota,version=version+1 WHERE id=cita.id;
     END IF;
   END IF;
 ELSIF accion IS DISTINCT FROM 'leer' THEN RAISE EXCEPTION 'Acción no autorizada'; END IF;
 RETURN jsonb_build_object('actor',actor,'gerente',gerente,
  'semanas',(SELECT coalesce(jsonb_agg(to_jsonb(s)-'usuario'),'[]'::jsonb) FROM procesos.semanas_area s
    WHERE (gerente OR usuario=actor) AND to_char(semana,'YYYY-MM')=mes_consulta),
  'parametros',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',id,'meta',meta,'version',version,'tarifa',CASE WHEN gerente THEN tarifa END)),'[]'::jsonb)
    FROM procesos.parametros_semana WHERE mes=mes_consulta AND (gerente OR procesos.responsable_area(id)=actor)),
  'reuniones',(SELECT coalesce(jsonb_agg(to_jsonb(r)||jsonb_build_object('hora',to_char(hora,'HH24:MI'))),'[]'::jsonb)
    FROM procesos.agenda_area r WHERE gerente OR actor=ANY(invitados)));
END $$;
REVOKE ALL ON FUNCTION procesos.responsable_area(text),procesos.panel_area(text,text,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION procesos.panel_area(text,text,jsonb) TO authenticated;
NOTIFY pgrst,'reload schema';
COMMIT;
