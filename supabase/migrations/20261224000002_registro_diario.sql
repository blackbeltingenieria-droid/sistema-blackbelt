-- Aplicada en producción el 23/12/2026, con la aprobación de Henry.
-- Registro por día: cada día se guarda aparte y la semana es su suma, así metas, costos, gastos e historial siguen leyendo semanas_area.
-- Una semana que ya tenía solo el total lo conserva en «sin_dia» y se suma a los días nuevos: no se pierde ni se reparte.
-- Además, Teddy y Jeferson pueden leer, sin editar, las metas de sus propios indicadores.
-- Reversión: supabase/borradores/revertir_20261224000002.sql
BEGIN;
SET LOCAL lock_timeout='5s';
ALTER TABLE procesos.semanas_area ADD COLUMN IF NOT EXISTS sin_dia jsonb;
CREATE TABLE IF NOT EXISTS procesos.dias_area (
 id text NOT NULL, dia date NOT NULL, usuario bigint NOT NULL REFERENCES public.users(id), horas numeric(4,2) NOT NULL CHECK (horas BETWEEN 0 AND 24),
 cantidad integer NOT NULL CHECK (cantidad>=0), actividades jsonb NOT NULL CHECK (jsonb_typeof(actividades)='array' AND jsonb_array_length(actividades)<=10 AND octet_length(actividades::text)<=2000),
 nota text NOT NULL CHECK (length(nota)<=300), anotado date NOT NULL, corregido timestamptz, version integer NOT NULL DEFAULT 1, PRIMARY KEY (id,dia,usuario)
);
CREATE INDEX IF NOT EXISTS dias_por_persona ON procesos.dias_area(usuario,dia);
CREATE TABLE IF NOT EXISTS procesos.dias_libres (usuario bigint NOT NULL REFERENCES public.users(id), dia date NOT NULL, PRIMARY KEY (usuario,dia));
ALTER TABLE procesos.dias_area ENABLE ROW LEVEL SECURITY;
ALTER TABLE procesos.dias_libres ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON procesos.dias_area,procesos.dias_libres FROM PUBLIC,anon,authenticated;

-- La versión anterior de la aplicación guarda la semana entera: con días registrados, solo puede enviarla sin cambiar la suma (para adjuntar gastos).
CREATE OR REPLACE FUNCTION procesos.semana_es_suma() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
 IF coalesce(current_setting('procesos.por_dia',true),'')='1' OR NOT EXISTS(SELECT 1 FROM procesos.dias_area d
   WHERE d.id=OLD.id AND d.usuario=OLD.usuario AND d.dia BETWEEN OLD.semana AND OLD.semana+6) THEN RETURN NEW; END IF;
 IF (NEW.horas,NEW.cantidad) IS DISTINCT FROM (OLD.horas,OLD.cantidad) THEN RAISE EXCEPTION 'La semana se registra por día' USING ERRCODE='40001'; END IF;
 NEW.actividades:=OLD.actividades; NEW.nota:=OLD.nota; NEW.sin_dia:=OLD.sin_dia;
 RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS semana_es_suma ON procesos.semanas_area;
CREATE TRIGGER semana_es_suma BEFORE UPDATE ON procesos.semanas_area FOR EACH ROW EXECUTE FUNCTION procesos.semana_es_suma();

CREATE OR REPLACE FUNCTION procesos.registrar_dia(datos jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
 actor bigint:=procesos.mi_id(); clave text:=datos->>'id'; d date:=(datos->>'dia')::date; lunes date; hoy date:=(clock_timestamp() AT TIME ZONE 'America/Lima')::date;
 h numeric:=(datos->>'horas')::numeric; v integer:=coalesce((datos->>'version')::integer,0); s procesos.semanas_area; base jsonb; otras numeric;
 th numeric; tc integer; ta jsonb; tn text;
BEGIN
 IF actor IS NULL OR procesos.responsable_area(clave) IS DISTINCT FROM actor OR NOT EXISTS(SELECT 1 FROM public.areas WHERE code=split_part(clave,'/',1))
  OR NOT (procesos.es_gerente() OR coalesce(procesos.mi_perfil() IN ('investigacion','marketing'),false)) THEN RAISE EXCEPTION 'Este proceso está a cargo de otra persona.' USING ERRCODE='42501'; END IF;
 IF clave IN ('U05-MER/E.03','U01-CAL/E.02','U03-REV/E.02','U02-DEV/M.03','U02-IMP/M.03','U03-TEC/M.03','U04-CAM/M.03','U05-CON/M.06','U03-MET/M.02','U04-INT/M.02','U05-INN/M.05')
  THEN RAISE EXCEPTION 'Seleccione el proceso principal' USING ERRCODE='22023'; END IF;
 IF d IS NULL OR d>hoy THEN RAISE EXCEPTION 'Elija un día que ya llegó.' USING ERRCODE='22023'; END IF;
 IF jsonb_typeof(datos->'actividades') IS DISTINCT FROM 'array' OR EXISTS(SELECT 1 FROM jsonb_array_elements(datos->'actividades') x WHERE jsonb_typeof(x)<>'string')
  THEN RAISE EXCEPTION 'Actividad inválida' USING ERRCODE='22023'; END IF;
 lunes:=d-(extract(isodow FROM d)::integer-1);
 PERFORM pg_advisory_xact_lock(41269,actor::integer);
 SELECT coalesce(sum(horas),0) INTO otras FROM procesos.dias_area WHERE usuario=actor AND dia=d AND id<>clave;
 IF h+otras>24 THEN RAISE EXCEPTION 'Ese día ya tiene % h en otros procesos: no puede pasar de 24.',trim_scale(otras) USING ERRCODE='22023'; END IF;
 SELECT * INTO s FROM procesos.semanas_area WHERE id=clave AND semana=lunes AND usuario=actor FOR UPDATE;
 base:=s.sin_dia;
 IF s.id IS NOT NULL AND base IS NULL AND NOT EXISTS(SELECT 1 FROM procesos.dias_area WHERE id=clave AND usuario=actor AND dia BETWEEN lunes AND lunes+6)
  THEN base:=jsonb_build_object('horas',s.horas,'cantidad',s.cantidad,'actividades',s.actividades,'nota',s.nota); END IF;
 INSERT INTO procesos.dias_area AS x(id,dia,usuario,horas,cantidad,actividades,nota,anotado) VALUES(clave,d,actor,h,(datos->>'cantidad')::integer,datos->'actividades',coalesce(btrim(datos->>'nota'),''),hoy)
 ON CONFLICT (id,dia,usuario) DO UPDATE SET horas=excluded.horas,cantidad=excluded.cantidad,actividades=excluded.actividades,nota=excluded.nota,corregido=now(),version=x.version+1 WHERE x.version=v;
 IF NOT FOUND THEN RAISE EXCEPTION 'Versión anterior' USING ERRCODE='40001'; END IF;
 DELETE FROM procesos.dias_libres WHERE usuario=actor AND dia=d;
 SELECT sum(horas),sum(cantidad),coalesce(string_agg(nota,' · ' ORDER BY dia) FILTER (WHERE nota<>''),'') INTO th,tc,tn
  FROM procesos.dias_area WHERE id=clave AND usuario=actor AND dia BETWEEN lunes AND lunes+6;
 SELECT coalesce(jsonb_agg(a),'[]') INTO ta FROM (SELECT DISTINCT a FROM (SELECT jsonb_array_elements(actividades) a FROM procesos.dias_area WHERE id=clave AND usuario=actor AND dia BETWEEN lunes AND lunes+6
  UNION ALL SELECT jsonb_array_elements(base->'actividades')) q ORDER BY a LIMIT 10) z;
 PERFORM set_config('procesos.por_dia','1',true);
 INSERT INTO procesos.semanas_area AS w(id,semana,usuario,horas,cantidad,gasto,actividades,nota,fecha,sin_dia)
 VALUES(clave,lunes,actor,th+coalesce((base->>'horas')::numeric,0),tc+coalesce((base->>'cantidad')::integer,0),0,ta,left(concat_ws(' · ',nullif(base->>'nota',''),nullif(tn,'')),300),hoy,base)
 ON CONFLICT (id,semana,usuario) DO UPDATE SET horas=excluded.horas,cantidad=excluded.cantidad,actividades=excluded.actividades,nota=excluded.nota,fecha=excluded.fecha,sin_dia=excluded.sin_dia,version=w.version+1
 RETURNING * INTO s;
 PERFORM set_config('procesos.por_dia','',true);
 -- Los gastos van en la misma operación: si uno se rechaza, tampoco se guarda el día.
 IF jsonb_typeof(datos->'gastos')='array' AND jsonb_array_length(datos->'gastos')>0 THEN
  PERFORM procesos.panel_finanzas(to_char(lunes,'YYYY-MM'),'semana',jsonb_build_object('id',clave,'semana',lunes,'horas',s.horas,'cantidad',s.cantidad,'gasto',s.gasto,
   'actividades',s.actividades,'nota',s.nota,'version',s.version,'gastos',datos->'gastos'));
  SELECT * INTO s FROM procesos.semanas_area WHERE id=clave AND semana=lunes AND usuario=actor;
 END IF;
 RETURN jsonb_build_object('semana',to_jsonb(s)-'usuario','dia',(SELECT to_jsonb(x)-'usuario' FROM procesos.dias_area x WHERE id=clave AND dia=d AND usuario=actor));
END $$;

CREATE OR REPLACE FUNCTION procesos.marcar_libre(fecha date, libre boolean) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE actor bigint:=procesos.mi_id();
BEGIN
 IF actor IS NULL OR NOT (procesos.es_gerente() OR coalesce(procesos.mi_perfil() IN ('investigacion','marketing'),false)) THEN RAISE EXCEPTION 'Sin acceso' USING ERRCODE='42501'; END IF;
 IF fecha IS NULL OR libre IS NULL OR fecha>(clock_timestamp() AT TIME ZONE 'America/Lima')::date THEN RAISE EXCEPTION 'Elija un día que ya llegó.' USING ERRCODE='22023'; END IF;
 PERFORM pg_advisory_xact_lock(41269,actor::integer);
 IF NOT libre THEN DELETE FROM procesos.dias_libres WHERE usuario=actor AND dia=fecha; RETURN; END IF;
 IF EXISTS(SELECT 1 FROM procesos.dias_area WHERE usuario=actor AND dia=fecha) THEN RAISE EXCEPTION 'Ese día ya tiene trabajo registrado.' USING ERRCODE='22023'; END IF;
 INSERT INTO procesos.dias_libres VALUES(actor,fecha) ON CONFLICT DO NOTHING;
END $$;

CREATE OR REPLACE FUNCTION procesos.leer_dias(desde date, hasta date) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE actor bigint:=procesos.mi_id(); gerente boolean:=procesos.es_gerente();
BEGIN
 IF actor IS NULL OR NOT (gerente OR coalesce(procesos.mi_perfil() IN ('investigacion','marketing'),false)) THEN RAISE EXCEPTION 'Sin acceso' USING ERRCODE='42501'; END IF;
 IF desde IS NULL OR hasta IS NULL OR hasta<desde OR hasta-desde>400 THEN RAISE EXCEPTION 'Periodo inválido' USING ERRCODE='22023'; END IF;
 -- «inicio»: antes de ese día nadie registraba por día, así que no cuenta como falta.
 RETURN jsonb_build_object(
  'inicio',(SELECT min(anotado) FROM procesos.dias_area),
  'dias',(SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY x.dia,x.usuario,x.id),'[]') FROM procesos.dias_area x WHERE x.dia BETWEEN desde AND hasta AND (gerente OR x.usuario=actor)),
  'libres',(SELECT coalesce(jsonb_agg(to_jsonb(l) ORDER BY l.dia,l.usuario),'[]') FROM procesos.dias_libres l WHERE l.dia BETWEEN desde AND hasta AND (gerente OR l.usuario=actor)));
END $$;

-- ───────── Metas propias, solo lectura (mismos códigos que src/features/procesos/domain/investigacion.ts) ─────────
CREATE OR REPLACE FUNCTION procesos.lleva(codigo text) RETURNS boolean LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT coalesce((procesos.mi_perfil()='investigacion' AND codigo IN ('M.02.I01','M.02.I02','M.02.I03','M.02.I05'))
  OR (procesos.mi_perfil()='marketing' AND codigo IN ('E.03.I01','E.03.I02','M.01.I01')),false)
$$;
DROP POLICY IF EXISTS metas_propias ON procesos.metas;
CREATE POLICY metas_propias ON procesos.metas FOR SELECT TO authenticated USING (procesos.lleva(indicador));

REVOKE ALL ON FUNCTION procesos.semana_es_suma(),procesos.registrar_dia(jsonb),procesos.marcar_libre(date,boolean),procesos.leer_dias(date,date),procesos.lleva(text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION procesos.registrar_dia(jsonb),procesos.marcar_libre(date,boolean),procesos.leer_dias(date,date),procesos.lleva(text) TO authenticated;
NOTIFY pgrst,'reload schema';
COMMIT;
