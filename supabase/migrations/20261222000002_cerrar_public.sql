-- BORRADOR. NO APLICADA: requiere la aprobación de Henry.
-- Corrige T-01 (P0): `app_users_all` deja que cualquier cuenta activa lea y cambie todo `public`, incluido su propio rol.
-- Después: Administración conserva todo; un colaborador lee su cuenta, sus tareas y sus horas, y registra solo sus horas.
-- ATENCIÓN: «Mis horas» y Kanban deben leer antes `mis_proyectos()` en lugar de `projects` (T-07); si no, esas listas quedarán vacías.
-- Excepción a la regla «un módulo no modifica public»: es un cambio transversal de seguridad, no del módulo.
-- Reversión: volver a crear `app_users_all` con el bloque final de 20261019000001 (reabre el riesgo).
BEGIN;
DO $$
DECLARE t text;
BEGIN
  FOR t IN SELECT tablename FROM pg_policies WHERE schemaname = 'public' AND policyname = 'app_users_all' LOOP
    EXECUTE format('DROP POLICY app_users_all ON public.%I', t);
    EXECUTE format('CREATE POLICY administracion ON public.%I FOR ALL TO authenticated USING (public.is_app_admin()) WITH CHECK (public.is_app_admin())', t);
  END LOOP;
END $$;

CREATE FUNCTION public.mi_especialista() RETURNS integer LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT specialist_id FROM public.users WHERE active AND lower(email) = lower(auth.jwt()->>'email')
$$;
CREATE POLICY mi_cuenta ON public.users FOR SELECT TO authenticated USING (active AND lower(email) = lower(auth.jwt()->>'email'));
CREATE POLICY ver_roles ON public.roles FOR SELECT TO authenticated USING (public.is_app_user());
CREATE POLICY mi_ficha ON public.specialists FOR SELECT TO authenticated USING (id = public.mi_especialista());
CREATE POLICY mis_tareas ON public.tasks FOR SELECT TO authenticated USING (assignee_id = public.mi_especialista());
CREATE POLICY mis_horas_ver ON public.work_hours FOR SELECT TO authenticated USING (specialist_id = public.mi_especialista());
CREATE POLICY mis_horas_crear ON public.work_hours FOR INSERT TO authenticated WITH CHECK (specialist_id = public.mi_especialista());
CREATE POLICY mis_horas_cambiar ON public.work_hours FOR UPDATE TO authenticated USING (specialist_id = public.mi_especialista()) WITH CHECK (specialist_id = public.mi_especialista());

-- Proyectos propios sin cliente ni importes.
CREATE FUNCTION public.mis_proyectos() RETURNS TABLE (id integer, code text, name text, status text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT p.id, p.code::text, p.name::text, p.status::text FROM public.projects p
  WHERE EXISTS (SELECT 1 FROM public.tasks t WHERE t.project_id = p.id AND t.assignee_id = public.mi_especialista())
     OR EXISTS (SELECT 1 FROM public.work_hours h WHERE h.project_id = p.id AND h.specialist_id = public.mi_especialista())
$$;
REVOKE EXECUTE ON FUNCTION public.mi_especialista(), public.mis_proyectos() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mi_especialista(), public.mis_proyectos() TO authenticated;
COMMIT;
