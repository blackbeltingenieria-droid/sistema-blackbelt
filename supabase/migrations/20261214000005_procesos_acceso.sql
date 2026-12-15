BEGIN;
ALTER TABLE procesos.casos ADD COLUMN IF NOT EXISTS responsable_id BIGINT REFERENCES public.users(id) ON DELETE SET NULL;

CREATE OR REPLACE FUNCTION procesos.mi_id() RETURNS bigint
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT u.id FROM public.users u
  WHERE u.active AND lower(u.email) = lower(auth.jwt()->>'email')
$$;

CREATE OR REPLACE FUNCTION procesos.mi_perfil() RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT p.perfil FROM procesos.perfiles p WHERE p.usuario_id = procesos.mi_id()
$$;

-- Vincular únicamente la cuenta administradora existente, sin insertar perfiles.
DO $vinculo$
DECLARE gerente_id bigint;
BEGIN
  SELECT u.id INTO STRICT gerente_id FROM public.users u JOIN public.roles r ON r.id = u.role_id
    WHERE u.active AND r.code = 'admin' AND u.full_name ILIKE '%Henry%Torres%';
  EXECUTE format($funcion$
    CREATE OR REPLACE FUNCTION procesos.es_gerente() RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
      SELECT coalesce(public.is_app_admin() AND procesos.mi_id() = %L::bigint, false)
    $$
  $funcion$, gerente_id);
END $vinculo$;

CREATE OR REPLACE FUNCTION procesos.mide(codigo text) RETURNS boolean
LANGUAGE sql STABLE SET search_path = '' AS $$
  SELECT (procesos.mi_perfil() = 'calidad' AND codigo IN ('E.01.I03','E.02.I01','E.02.I02','S.03.I01'))
      OR (procesos.mi_perfil() = 'marketing' AND codigo = 'E.03.I02')
$$;
REVOKE EXECUTE ON FUNCTION procesos.mi_id(), procesos.mi_perfil(), procesos.es_gerente(), procesos.mide(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION procesos.mi_id(), procesos.mi_perfil(), procesos.es_gerente(), procesos.mide(text) TO authenticated;

-- Sustituir Ãºnicamente las polÃ­ticas del mÃ³dulo creadas por las migraciones anteriores.
DO $$
DECLARE t text; regla text;
BEGIN
  FOREACH t IN ARRAY ARRAY['contactos','casos','partes','entregas','encuestas','muestreos','no_conformidades',
    'reclamos','lecciones','reuniones','acuerdos','metas','mediciones','seguimiento','revisiones','perfiles']
  LOOP
    FOREACH regla IN ARRAY ARRAY['usuarios_leen','usuarios_crean','usuarios_editan','admin_borra',
      'usuarios_proponen_metas','usuarios_corrigen_metas','admin_crea_metas','admin_edita_metas',
      'leer_actas','crear_actas','ver_perfiles','asignar_perfiles','gerencia','area','asignacion','consulta']
    LOOP
      EXECUTE format('DROP POLICY IF EXISTS %I ON procesos.%I', regla, t);
    END LOOP;
    EXECUTE format('CREATE POLICY gerencia ON procesos.%I FOR ALL TO authenticated
      USING (procesos.es_gerente()) WITH CHECK (procesos.es_gerente())', t);
  END LOOP;
  FOREACH t IN ARRAY ARRAY['reuniones','acuerdos','muestreos','no_conformidades','reclamos','lecciones','encuestas']
  LOOP
    EXECUTE format('CREATE POLICY area ON procesos.%I FOR ALL TO authenticated
      USING (procesos.mi_perfil() = ''calidad'') WITH CHECK (procesos.mi_perfil() = ''calidad'')', t);
  END LOOP;
  FOREACH t IN ARRAY ARRAY['partes','entregas']
  LOOP
    EXECUTE format('CREATE POLICY area ON procesos.%I FOR ALL TO authenticated
      USING (procesos.mi_perfil() = ''investigacion'' AND EXISTS
        (SELECT 1 FROM procesos.casos c WHERE c.id = caso_id AND c.responsable_id = procesos.mi_id()))', t);
  END LOOP;
  FOREACH t IN ARRAY ARRAY['acuerdos','no_conformidades','reclamos']
  LOOP
    EXECUTE format('CREATE POLICY asignacion ON procesos.%I FOR SELECT TO authenticated USING (responsable_id = procesos.mi_id())', t);
    EXECUTE format('DROP POLICY IF EXISTS actualizar_asignacion ON procesos.%I',t);
    EXECUTE format('CREATE POLICY actualizar_asignacion ON procesos.%I FOR UPDATE TO authenticated
      USING (responsable_id = procesos.mi_id()) WITH CHECK (responsable_id = procesos.mi_id())', t);
  END LOOP;
  FOREACH t IN ARRAY ARRAY['contactos','casos','partes','entregas','encuestas','muestreos','no_conformidades',
    'reclamos','lecciones','reuniones','acuerdos','metas','mediciones','seguimiento']
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS solo_gerencia_borra ON procesos.%I',t);
    EXECUTE format('CREATE POLICY solo_gerencia_borra ON procesos.%I AS RESTRICTIVE FOR DELETE TO authenticated USING (procesos.es_gerente())', t);
  END LOOP;
END $$;
CREATE POLICY consulta ON procesos.perfiles FOR SELECT TO authenticated USING (usuario_id = procesos.mi_id());
CREATE POLICY consulta ON procesos.casos FOR SELECT TO authenticated USING (
  procesos.mi_perfil() = 'investigacion' AND responsable_id = procesos.mi_id());
CREATE POLICY area ON procesos.contactos FOR ALL TO authenticated USING (procesos.mi_perfil() = 'marketing');
CREATE POLICY area ON procesos.mediciones FOR ALL TO authenticated USING (procesos.mide(indicador));
CREATE POLICY consulta ON procesos.metas FOR SELECT TO authenticated USING (procesos.mide(indicador));
CREATE POLICY asignacion ON procesos.seguimiento FOR ALL TO authenticated USING (responsable_id = procesos.mi_id());
-- Calidad necesita elegir el caso en sus formatos, sin consultar sus datos contractuales.
CREATE OR REPLACE FUNCTION procesos.referencias_casos()
RETURNS TABLE(id bigint, codigo text, cliente text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT c.id,c.codigo,c.cliente FROM procesos.casos c
  WHERE procesos.mi_perfil() = 'calidad' ORDER BY c.codigo
$$;
REVOKE EXECUTE ON FUNCTION procesos.referencias_casos() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION procesos.referencias_casos() TO authenticated;

CREATE OR REPLACE FUNCTION procesos.proteger_encargo() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF NOT procesos.es_gerente() AND
    (to_jsonb(NEW) - ARRAY['avance_pct','notas','evidencia']) IS DISTINCT FROM
    (to_jsonb(OLD) - ARRAY['avance_pct','notas','evidencia']) THEN
    RAISE EXCEPTION 'Solo gerencia puede modificar el encargo o su plazo';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS proteger_encargo ON procesos.seguimiento;
CREATE TRIGGER proteger_encargo BEFORE UPDATE ON procesos.seguimiento
  FOR EACH ROW EXECUTE FUNCTION procesos.proteger_encargo();
COMMIT;
