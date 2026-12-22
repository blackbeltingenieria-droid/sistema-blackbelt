-- Reversión de 20261223000002_cerrar_public.sql. ATENCIÓN: vuelve a dejar toda la base abierta a cualquier cuenta activa.
BEGIN;
DO $$ DECLARE t text; BEGIN
  FOR t IN SELECT tablename FROM pg_policies WHERE schemaname='public' AND policyname='administracion' LOOP
    EXECUTE format('DROP POLICY administracion ON public.%I',t);
    EXECUTE format('CREATE POLICY app_users_all ON public.%I FOR ALL TO authenticated USING (public.is_app_user()) WITH CHECK (public.is_app_user())',t);
  END LOOP;
END $$;
DROP TRIGGER IF EXISTS proteger_tarea ON public.tasks;
COMMIT;
