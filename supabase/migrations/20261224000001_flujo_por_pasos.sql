-- Aplicada en producción el 23/12/2026, con la aprobación de Henry.
-- Orden de trabajo: en Investigación, contrato → partes → revisión → similitud e IA → entrega → respuesta → cierre;
-- en Marketing, consulta → respuesta → reunión → resultado, y campañas con aprobación de Gerencia.
-- Lo ya guardado no se vuelve a juzgar: las reglas actúan solo sobre altas y cambios nuevos.
-- Reversión: supabase/borradores/revertir_20261224000001.sql
BEGIN;
SET LOCAL lock_timeout='5s';

-- Límite de cada contrato, según la universidad. Vacío equivale al provisional de 20 %.
ALTER TABLE procesos.casos ADD COLUMN IF NOT EXISTS sim_max numeric(5,2) CHECK (sim_max BETWEEN 0 AND 100);
ALTER TABLE procesos.casos ADD COLUMN IF NOT EXISTS ia_max numeric(5,2) CHECK (ia_max BETWEEN 0 AND 100);

CREATE TABLE IF NOT EXISTS procesos.preparaciones (
 caso_id bigint NOT NULL REFERENCES procesos.casos(id) ON DELETE CASCADE, parte_numero integer NOT NULL, ronda integer NOT NULL CHECK (ronda>=1),
 revision date NOT NULL, revisado_por bigint NOT NULL REFERENCES public.users(id), PRIMARY KEY (caso_id,parte_numero,ronda)
);
CREATE TABLE IF NOT EXISTS procesos.reportes_entrega (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, caso_id bigint NOT NULL, parte_numero integer NOT NULL, ronda integer NOT NULL,
 fecha date NOT NULL, sim numeric(5,2) NOT NULL CHECK (sim BETWEEN 0 AND 100), ia numeric(5,2) NOT NULL CHECK (ia BETWEEN 0 AND 100),
 archivado boolean NOT NULL, autor bigint NOT NULL REFERENCES public.users(id),
 FOREIGN KEY (caso_id,parte_numero,ronda) REFERENCES procesos.preparaciones ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS reportes_por_ronda ON procesos.reportes_entrega(caso_id,parte_numero,ronda,id DESC);
CREATE TABLE IF NOT EXISTS procesos.campanas (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, nombre text NOT NULL CHECK (length(btrim(nombre)) BETWEEN 1 AND 80),
 canal text NOT NULL CHECK (canal IN ('Facebook','Instagram','TikTok','WhatsApp')), objetivo text NOT NULL CHECK (length(btrim(objetivo)) BETWEEN 1 AND 140),
 presupuesto numeric(12,2) NOT NULL CHECK (presupuesto>=0 AND presupuesto<'Infinity'), limite date NOT NULL, creada date NOT NULL, autor bigint NOT NULL REFERENCES public.users(id),
 pieza text NOT NULL DEFAULT '' CHECK (length(pieza)<=500), observacion text NOT NULL DEFAULT '' CHECK (length(observacion)<=500),
 aprobada date, aprobado_por bigint REFERENCES public.users(id), publicada date,
 consultas integer CHECK (consultas>=0), gasto numeric(12,2) CHECK (gasto>=0 AND gasto<'Infinity'), aprendizaje text NOT NULL DEFAULT '' CHECK (length(aprendizaje)<=500), cerrada date
);
CREATE UNIQUE INDEX IF NOT EXISTS entrega_por_ronda ON procesos.entregas(caso_id,parte_numero,ronda);

ALTER TABLE procesos.preparaciones ENABLE ROW LEVEL SECURITY;
ALTER TABLE procesos.reportes_entrega ENABLE ROW LEVEL SECURITY;
ALTER TABLE procesos.campanas ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON procesos.preparaciones,procesos.reportes_entrega,procesos.campanas FROM PUBLIC,anon,authenticated;
GRANT SELECT ON procesos.preparaciones,procesos.reportes_entrega,procesos.campanas TO authenticated;
-- La subconsulta sobre casos aplica las políticas de casos: cada quien ve solo la preparación de los suyos.
DROP POLICY IF EXISTS consulta ON procesos.preparaciones;
CREATE POLICY consulta ON procesos.preparaciones FOR SELECT TO authenticated USING (EXISTS(SELECT 1 FROM procesos.casos c WHERE c.id=caso_id));
DROP POLICY IF EXISTS consulta ON procesos.reportes_entrega;
CREATE POLICY consulta ON procesos.reportes_entrega FOR SELECT TO authenticated USING (EXISTS(SELECT 1 FROM procesos.casos c WHERE c.id=caso_id));
DROP POLICY IF EXISTS consulta ON procesos.campanas;
CREATE POLICY consulta ON procesos.campanas FOR SELECT TO authenticated USING (procesos.es_gerente() OR procesos.mi_perfil()='marketing');

-- ───────── Investigación ─────────
CREATE OR REPLACE FUNCTION procesos.contrato_listo(c procesos.casos) RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT c.fecha_contrato IS NOT NULL AND c.contrato_cotizacion_cronograma
$$;
/* Primera parte que el cliente aún no acepta, y la ronda que toca. Sin fila: todo aceptado o sin partes. */
CREATE OR REPLACE FUNCTION procesos.parte_actual(caso bigint, OUT numero integer, OUT nombre text, OUT ronda integer, OUT estado text)
RETURNS SETOF record LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT p.numero,p.nombre,CASE WHEN u.resultado='pendiente' THEN u.ronda ELSE coalesce(u.ronda,0)+1 END,
  CASE WHEN u.resultado='pendiente' THEN 'espera' WHEN u.ronda IS NULL THEN 'en_curso' ELSE 'corregir' END
 FROM procesos.partes p LEFT JOIN LATERAL (SELECT e.ronda,e.resultado FROM procesos.entregas e
   WHERE e.caso_id=p.caso_id AND e.parte_numero=p.numero ORDER BY e.ronda DESC LIMIT 1) u ON true
 WHERE p.caso_id=caso AND u.resultado IS DISTINCT FROM 'aceptada' ORDER BY p.numero LIMIT 1
$$;

-- Los disparadores leen con los permisos de quien guarda: si el caso no es suyo, no revelan nada y lo rechaza su política.
CREATE OR REPLACE FUNCTION procesos.orden_partes() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
DECLARE c procesos.casos;
BEGIN
 IF TG_OP='UPDATE' THEN
  IF (NEW.caso_id,NEW.numero) IS DISTINCT FROM (OLD.caso_id,OLD.numero) AND EXISTS(SELECT 1 FROM procesos.entregas e WHERE e.caso_id=OLD.caso_id AND e.parte_numero=OLD.numero)
   THEN RAISE EXCEPTION 'Esta parte ya tiene entregas: no se puede cambiar su número.' USING ERRCODE='P4110'; END IF;
  RETURN NEW;
 END IF;
 SELECT * INTO c FROM procesos.casos WHERE id=NEW.caso_id;
 IF FOUND AND NOT procesos.contrato_listo(c) THEN RAISE EXCEPTION 'Primero el contrato: falta la firma con cotización y cronograma.' USING ERRCODE='P4110'; END IF;
 RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION procesos.orden_entregas() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
DECLARE c procesos.casos; p record; r procesos.reportes_entrega; s numeric; i numeric;
BEGIN
 IF TG_OP='UPDATE' THEN
  IF (NEW.caso_id,NEW.parte_numero,NEW.ronda) IS DISTINCT FROM (OLD.caso_id,OLD.parte_numero,OLD.ronda)
   THEN RAISE EXCEPTION 'Una entrega no cambia de proyecto, parte ni ronda.' USING ERRCODE='P4110'; END IF;
  IF (NEW.fecha_envio,NEW.revision_tecnica,NEW.sim_pct,NEW.ia_pct,NEW.reportes_archivados) IS NOT DISTINCT FROM
     (OLD.fecha_envio,OLD.revision_tecnica,OLD.sim_pct,OLD.ia_pct,OLD.reportes_archivados) THEN RETURN NEW; END IF;
 END IF;
 PERFORM pg_advisory_xact_lock(41271,NEW.caso_id::integer);
 SELECT * INTO c FROM procesos.casos WHERE id=NEW.caso_id;
 IF NOT FOUND THEN RETURN NEW; END IF;
 IF NOT procesos.contrato_listo(c) THEN RAISE EXCEPTION 'Primero el contrato: falta la firma con cotización y cronograma.' USING ERRCODE='P4110'; END IF;
 IF TG_OP='INSERT' THEN
  IF NOT EXISTS(SELECT 1 FROM procesos.partes x WHERE x.caso_id=NEW.caso_id AND x.numero=NEW.parte_numero)
   THEN RAISE EXCEPTION 'Primero agregue esta parte con su fecha.' USING ERRCODE='P4110'; END IF;
  SELECT * INTO p FROM procesos.parte_actual(NEW.caso_id);
  IF p.numero IS NULL OR NEW.parte_numero<p.numero THEN RAISE EXCEPTION 'El cliente ya aceptó esta parte.' USING ERRCODE='P4110'; END IF;
  IF NEW.parte_numero>p.numero THEN RAISE EXCEPTION 'Primero termine «%».',p.nombre USING ERRCODE='P4110'; END IF;
  IF p.estado='espera' THEN RAISE EXCEPTION 'Primero registre la respuesta del cliente a lo ya enviado.' USING ERRCODE='P4110'; END IF;
  IF NEW.ronda<>p.ronda THEN RAISE EXCEPTION 'La entrega que sigue es la ronda %.',p.ronda USING ERRCODE='P4110'; END IF;
 END IF;
 IF NEW.fecha_envio>(now() AT TIME ZONE 'America/Lima')::date THEN RAISE EXCEPTION 'La fecha de entrega no puede ser posterior a hoy.' USING ERRCODE='P4110'; END IF;
 IF NEW.fecha_envio<c.fecha_contrato THEN RAISE EXCEPTION 'La entrega no puede ser anterior al contrato.' USING ERRCODE='P4110'; END IF;
 IF NOT NEW.revision_tecnica THEN RAISE EXCEPTION 'Primero la revisión del documento.' USING ERRCODE='P4110'; END IF;
 IF c.servicio<>'SV-05' THEN
  s:=coalesce(c.sim_max,20); i:=coalesce(c.ia_max,20);
  IF NEW.sim_pct IS NULL OR NEW.ia_pct IS NULL OR NOT NEW.reportes_archivados
   THEN RAISE EXCEPTION 'Primero los dos reportes de esta entrega, similitud e IA, guardados en la carpeta.' USING ERRCODE='P4110'; END IF;
  IF NEW.sim_pct>s OR NEW.ia_pct>i THEN RAISE EXCEPTION 'Los reportes pasan el límite (% de similitud y % de IA). Corrija y mida otra vez.',trim_scale(s)||' %',trim_scale(i)||' %' USING ERRCODE='P4110'; END IF;
  SELECT * INTO r FROM procesos.reportes_entrega x WHERE x.caso_id=NEW.caso_id AND x.parte_numero=NEW.parte_numero AND x.ronda=NEW.ronda ORDER BY x.id DESC LIMIT 1;
  IF FOUND AND (r.sim,r.ia) IS DISTINCT FROM (NEW.sim_pct,NEW.ia_pct) THEN RAISE EXCEPTION 'Los porcentajes no coinciden con el último reporte guardado.' USING ERRCODE='P4110'; END IF;
 END IF;
 RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION procesos.orden_casos() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
 IF NEW.estado<>'cerrado' OR (TG_OP='UPDATE' AND OLD.estado='cerrado') THEN RETURN NEW; END IF;
 PERFORM pg_advisory_xact_lock(41271,NEW.id::integer);
 IF NOT EXISTS(SELECT 1 FROM procesos.partes WHERE caso_id=NEW.id) OR EXISTS(SELECT 1 FROM procesos.parte_actual(NEW.id))
  THEN RAISE EXCEPTION 'Para cerrar, el cliente debe haber aceptado todas las partes.' USING ERRCODE='P4110'; END IF;
 IF NOT NEW.conformidad_registrada THEN RAISE EXCEPTION 'Para cerrar falta la conformidad del cliente.' USING ERRCODE='P4110'; END IF;
 RETURN NEW;
END $$;

-- Deja constancia de la revisión o de una medición. Un resultado alto también se guarda: muestra que se corrigió.
CREATE OR REPLACE FUNCTION procesos.preparar_entrega(caso bigint, datos jsonb) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE c procesos.casos; p record; r procesos.reportes_entrega; hoy date:=(now() AT TIME ZONE 'America/Lima')::date; revisada boolean;
BEGIN
 PERFORM pg_advisory_xact_lock(41271,caso::integer);
 SELECT * INTO c FROM procesos.casos WHERE id=caso;
 IF NOT FOUND OR NOT (procesos.es_gerente() OR coalesce(procesos.mi_perfil()='investigacion' AND c.responsable_id=procesos.mi_id(),false))
  THEN RAISE EXCEPTION 'Este proyecto está a cargo de otra persona.' USING ERRCODE='42501'; END IF;
 IF c.estado<>'activo' THEN RAISE EXCEPTION 'Este proyecto ya no está activo.' USING ERRCODE='P4110'; END IF;
 IF NOT procesos.contrato_listo(c) THEN RAISE EXCEPTION 'Primero el contrato: falta la firma con cotización y cronograma.' USING ERRCODE='P4110'; END IF;
 SELECT * INTO p FROM procesos.parte_actual(caso);
 IF p.numero IS NULL THEN RAISE EXCEPTION 'No hay una parte por preparar.' USING ERRCODE='P4110'; END IF;
 IF p.estado='espera' THEN RAISE EXCEPTION 'Primero registre la respuesta del cliente a lo ya enviado.' USING ERRCODE='P4110'; END IF;
 revisada:=EXISTS(SELECT 1 FROM procesos.preparaciones x WHERE x.caso_id=caso AND x.parte_numero=p.numero AND x.ronda=p.ronda);
 IF datos->>'paso'='revision' THEN
  IF revisada THEN RAISE EXCEPTION 'La revisión de esta entrega ya está registrada.' USING ERRCODE='P4110'; END IF;
  INSERT INTO procesos.preparaciones VALUES(caso,p.numero,p.ronda,hoy,procesos.mi_id());
 ELSIF datos->>'paso'='reportes' THEN
  IF NOT revisada THEN RAISE EXCEPTION 'Primero la revisión del documento.' USING ERRCODE='P4110'; END IF;
  IF c.servicio='SV-05' THEN RAISE EXCEPTION 'Este servicio no lleva reportes.' USING ERRCODE='P4110'; END IF;
  SELECT * INTO r FROM procesos.reportes_entrega x WHERE x.caso_id=caso AND x.parte_numero=p.numero AND x.ronda=p.ronda ORDER BY x.id DESC LIMIT 1;
  IF r.archivado AND r.sim<=coalesce(c.sim_max,20) AND r.ia<=coalesce(c.ia_max,20) THEN RAISE EXCEPTION 'Los reportes ya están dentro del límite.' USING ERRCODE='P4110'; END IF;
  INSERT INTO procesos.reportes_entrega(caso_id,parte_numero,ronda,fecha,sim,ia,archivado,autor)
  VALUES(caso,p.numero,p.ronda,hoy,(datos->>'sim')::numeric,(datos->>'ia')::numeric,(datos->>'archivado')::boolean,procesos.mi_id());
 ELSE RAISE EXCEPTION 'Paso no válido' USING ERRCODE='22023'; END IF;
END $$;

-- ───────── Marketing ─────────
CREATE OR REPLACE FUNCTION procesos.orden_contactos() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
 IF NEW.meet_realizado AND NEW.fecha_respuesta IS NULL AND (TG_OP='INSERT' OR NOT OLD.meet_realizado)
  THEN RAISE EXCEPTION 'Primero registre cuándo se le respondió.' USING ERRCODE='P4110'; END IF;
 IF NEW.resultado='contratado' AND NOT NEW.meet_realizado AND (TG_OP='INSERT' OR OLD.resultado<>'contratado')
  THEN RAISE EXCEPTION 'Primero registre la reunión con el cliente.' USING ERRCODE='P4110'; END IF;
 RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION procesos.crear_campana(datos jsonb) RETURNS bigint LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE clave bigint; hoy date:=(now() AT TIME ZONE 'America/Lima')::date;
BEGIN
 IF NOT (procesos.es_gerente() OR coalesce(procesos.mi_perfil()='marketing',false)) THEN RAISE EXCEPTION 'Las campañas son de Marketing.' USING ERRCODE='42501'; END IF;
 IF (datos->>'limite')::date<hoy THEN RAISE EXCEPTION 'La fecha final ya pasó.' USING ERRCODE='22023'; END IF;
 INSERT INTO procesos.campanas(nombre,canal,objetivo,presupuesto,limite,creada,autor)
 VALUES(btrim(datos->>'nombre'),datos->>'canal',btrim(datos->>'objetivo'),(datos->>'presupuesto')::numeric,(datos->>'limite')::date,hoy,procesos.mi_id()) RETURNING id INTO clave;
 RETURN clave;
END $$;

/* Aplica un paso y solo ese. El bloqueo de la fila impide que dos personas den el mismo paso. */
CREATE OR REPLACE FUNCTION procesos.paso_campana(campana bigint, paso text, datos jsonb) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE c procesos.campanas; toca text; hoy date:=(now() AT TIME ZONE 'America/Lima')::date; t text; f date;
BEGIN
 IF NOT (procesos.es_gerente() OR coalesce(procesos.mi_perfil()='marketing',false)) THEN RAISE EXCEPTION 'Las campañas son de Marketing.' USING ERRCODE='42501'; END IF;
 SELECT * INTO c FROM procesos.campanas WHERE id=campana FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Campaña no disponible' USING ERRCODE='22023'; END IF;
 toca:=CASE WHEN c.cerrada IS NOT NULL THEN 'terminada' WHEN c.pieza='' THEN 'diseno' WHEN c.aprobada IS NULL THEN 'aprobacion' WHEN c.publicada IS NULL THEN 'publicacion'
  WHEN c.consultas IS NULL OR c.gasto IS NULL THEN 'medicion' ELSE 'cierre' END;
 IF paso IS DISTINCT FROM toca THEN RAISE EXCEPTION '%',CASE toca WHEN 'terminada' THEN 'Esta campaña ya se cerró.' ELSE 'Primero complete «'||
  CASE toca WHEN 'diseno' THEN 'Diseño' WHEN 'aprobacion' THEN 'Aprobación' WHEN 'publicacion' THEN 'Publicación' WHEN 'medicion' THEN 'Medición' ELSE 'Cierre' END||'».' END USING ERRCODE='P4110'; END IF;
 IF paso='diseno' THEN
  t:=btrim(datos->>'pieza'); IF coalesce(t,'')='' THEN RAISE EXCEPTION 'Pegue el enlace o el nombre de la pieza.' USING ERRCODE='22023'; END IF;
  UPDATE procesos.campanas SET pieza=t,observacion='' WHERE id=campana;
 ELSIF paso='aprobacion' THEN
  IF NOT procesos.es_gerente() THEN RAISE EXCEPTION 'La aprobación la da Gerencia.' USING ERRCODE='42501'; END IF;
  IF datos ? 'observacion' THEN
   t:=btrim(datos->>'observacion'); IF coalesce(length(t),0)<5 THEN RAISE EXCEPTION 'Explique qué debe cambiar.' USING ERRCODE='22023'; END IF;
   UPDATE procesos.campanas SET pieza='',observacion=t WHERE id=campana;
  ELSE UPDATE procesos.campanas SET aprobada=hoy,aprobado_por=procesos.mi_id() WHERE id=campana; END IF;
 ELSIF paso='publicacion' THEN
  f:=(datos->>'publicada')::date; IF f IS NULL OR f>hoy OR f<c.aprobada THEN RAISE EXCEPTION 'La publicación va entre la aprobación y hoy.' USING ERRCODE='22023'; END IF;
  UPDATE procesos.campanas SET publicada=f WHERE id=campana;
 ELSIF paso='medicion' THEN
  IF datos->>'consultas' IS NULL OR datos->>'gasto' IS NULL THEN RAISE EXCEPTION 'Revise las consultas y la inversión.' USING ERRCODE='22023'; END IF;
  UPDATE procesos.campanas SET consultas=(datos->>'consultas')::integer,gasto=(datos->>'gasto')::numeric WHERE id=campana;
 ELSE
  t:=btrim(datos->>'aprendizaje'); IF coalesce(t,'')='' THEN RAISE EXCEPTION 'Anote qué se hará en la próxima campaña.' USING ERRCODE='22023'; END IF;
  UPDATE procesos.campanas SET aprendizaje=t,cerrada=hoy WHERE id=campana;
 END IF;
END $$;

DO $$ DECLARE t text; BEGIN
 FOREACH t IN ARRAY ARRAY['partes','entregas','casos','contactos'] LOOP
  EXECUTE format('DROP TRIGGER IF EXISTS orden_de_pasos ON procesos.%I',t);
  EXECUTE format('CREATE TRIGGER orden_de_pasos BEFORE INSERT OR UPDATE ON procesos.%I FOR EACH ROW EXECUTE FUNCTION procesos.%I()',t,'orden_'||t);
 END LOOP;
END $$;
REVOKE ALL ON FUNCTION procesos.contrato_listo(procesos.casos),procesos.parte_actual(bigint),procesos.orden_partes(),procesos.orden_entregas(),procesos.orden_casos(),procesos.orden_contactos(),
 procesos.preparar_entrega(bigint,jsonb),procesos.crear_campana(jsonb),procesos.paso_campana(bigint,text,jsonb) FROM PUBLIC,anon,authenticated;
-- Los disparadores usan estas dos con los permisos de quien guarda; ambas respetan las políticas de casos, partes y entregas.
GRANT EXECUTE ON FUNCTION procesos.contrato_listo(procesos.casos),procesos.parte_actual(bigint),
 procesos.preparar_entrega(bigint,jsonb),procesos.crear_campana(jsonb),procesos.paso_campana(bigint,text,jsonb) TO authenticated;
NOTIFY pgrst,'reload schema';
COMMIT;
