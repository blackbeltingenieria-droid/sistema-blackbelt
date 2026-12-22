-- APLICADA en producción el 22/12/2026, con la aprobación de Henry comunicada por el usuario. Aplicar DESPUÉS de publicar la aplicación que lee `mis_proyectos()`.
-- Corrige T-01 (P0): `app_users_all` deja que cualquier cuenta activa lea y cambie todo `public`, incluido su propio rol.
-- Después: Administración conserva todo; un colaborador lee su cuenta, los catálogos, sus tareas y sus horas; mueve sus tareas y registra solo sus horas.
-- La aplicación usa `projects` si `mis_proyectos()` todavía no existe, de modo que no hay corte entre ambos pasos.
-- Excepción a la regla «un módulo no modifica public»: es un cambio transversal de seguridad, no del módulo.
-- Reversión: supabase/borradores/revertir_20261223000002.sql (reabre el riesgo).
BEGIN;
DO $$
DECLARE t text;
BEGIN
  FOR t IN SELECT tablename FROM pg_policies WHERE schemaname = 'public' AND policyname = 'app_users_all' LOOP
    EXECUTE format('DROP POLICY app_users_all ON public.%I', t);
    EXECUTE format('CREATE POLICY administracion ON public.%I FOR ALL TO authenticated USING (public.is_app_admin()) WITH CHECK (public.is_app_admin())', t);
  END LOOP;
END $$;

CREATE OR REPLACE FUNCTION public.mi_especialista() RETURNS integer LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT specialist_id FROM public.users WHERE active AND lower(email) = lower(auth.jwt()->>'email')
$$;
DROP POLICY IF EXISTS mi_cuenta ON public.users;
CREATE POLICY mi_cuenta ON public.users FOR SELECT TO authenticated USING (active AND lower(email) = lower(auth.jwt()->>'email'));
DROP POLICY IF EXISTS ver_roles ON public.roles;
CREATE POLICY ver_roles ON public.roles FOR SELECT TO authenticated USING (public.is_app_user());
DROP POLICY IF EXISTS mi_ficha ON public.specialists;
CREATE POLICY mi_ficha ON public.specialists FOR SELECT TO authenticated USING (id = public.mi_especialista());
DROP POLICY IF EXISTS mis_tareas ON public.tasks;
CREATE POLICY mis_tareas ON public.tasks FOR SELECT TO authenticated USING (assignee_id = public.mi_especialista());
DROP POLICY IF EXISTS mis_horas_ver ON public.work_hours;
CREATE POLICY mis_horas_ver ON public.work_hours FOR SELECT TO authenticated USING (specialist_id = public.mi_especialista());
-- Proyectos propios sin cliente ni importes.
CREATE OR REPLACE FUNCTION public.mis_proyectos() RETURNS TABLE (id integer, code text, name text, status text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT p.id, p.code::text, p.name::text, p.status::text FROM public.projects p
  WHERE EXISTS (SELECT 1 FROM public.tasks t WHERE t.project_id = p.id AND t.assignee_id = public.mi_especialista())
     OR EXISTS (SELECT 1 FROM public.work_hours h WHERE h.project_id = p.id AND h.specialist_id = public.mi_especialista())
$$;
DROP POLICY IF EXISTS mis_horas_crear ON public.work_hours;
CREATE POLICY mis_horas_crear ON public.work_hours FOR INSERT TO authenticated WITH CHECK (specialist_id = public.mi_especialista() AND project_id IN (SELECT id FROM public.mis_proyectos()));
DROP POLICY IF EXISTS mis_horas_cambiar ON public.work_hours;
CREATE POLICY mis_horas_cambiar ON public.work_hours FOR UPDATE TO authenticated USING (specialist_id = public.mi_especialista()) WITH CHECK (specialist_id = public.mi_especialista() AND project_id IN (SELECT id FROM public.mis_proyectos()));
DROP POLICY IF EXISTS mis_horas_quitar ON public.work_hours;
CREATE POLICY mis_horas_quitar ON public.work_hours FOR DELETE TO authenticated USING (specialist_id = public.mi_especialista());

-- Catálogos sin datos reservados: los usa «Mi semana» para nombrar áreas y clasificar un gasto.
DROP POLICY IF EXISTS leer_catalogo ON public.areas;
CREATE POLICY leer_catalogo ON public.areas FOR SELECT TO authenticated USING (public.is_app_user());
DROP POLICY IF EXISTS leer_catalogo ON public.business_units;
CREATE POLICY leer_catalogo ON public.business_units FOR SELECT TO authenticated USING (public.is_app_user());
DROP POLICY IF EXISTS leer_catalogo ON public.cost_categories;
CREATE POLICY leer_catalogo ON public.cost_categories FOR SELECT TO authenticated USING (public.is_app_user());
DROP POLICY IF EXISTS mis_sprints ON public.sprints;
CREATE POLICY mis_sprints ON public.sprints FOR SELECT TO authenticated USING (project_id IN (SELECT id FROM public.mis_proyectos()));

-- En el Kanban, un colaborador mueve sus tareas; lo demás lo cambia Administración.
DROP POLICY IF EXISTS mover_mis_tareas ON public.tasks;
CREATE POLICY mover_mis_tareas ON public.tasks FOR UPDATE TO authenticated USING (assignee_id = public.mi_especialista()) WITH CHECK (assignee_id = public.mi_especialista());
CREATE OR REPLACE FUNCTION public.proteger_tarea() RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF current_user = 'authenticated' AND public.is_app_admin() IS NOT TRUE AND to_jsonb(NEW) - ARRAY['status','updated_at'] IS DISTINCT FROM to_jsonb(OLD) - ARRAY['status','updated_at']
    THEN RAISE EXCEPTION 'Solo Administración cambia el contenido de una tarea' USING ERRCODE = '42501'; END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS proteger_tarea ON public.tasks;
CREATE TRIGGER proteger_tarea BEFORE UPDATE ON public.tasks FOR EACH ROW EXECUTE FUNCTION public.proteger_tarea();

REVOKE EXECUTE ON FUNCTION public.mi_especialista(), public.mis_proyectos() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mi_especialista(), public.mis_proyectos() TO authenticated;
NOTIFY pgrst, 'reload schema';
COMMIT;
