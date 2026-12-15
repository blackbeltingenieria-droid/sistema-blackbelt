BEGIN;
-- Cuentas de gerencia verificadas en BLACKBELT. Se exige además el rol administrador activo.
CREATE OR REPLACE FUNCTION procesos.es_gerente() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT coalesce(public.is_app_admin() AND procesos.mi_id() IN (1, 2), false)
$$;

DO $prueba$
DECLARE
  cuenta record;
  verificadas int := 0;
BEGIN
  FOR cuenta IN SELECT u.id, u.email, a.id AS uid FROM public.users u
    JOIN auth.users a ON lower(a.email) = lower(u.email)
    WHERE (u.id = 1 AND u.full_name ILIKE '%Henry%Torres%')
       OR (u.id = 2 AND u.full_name ILIKE '%Johann%Herrera%Ramos%')
  LOOP
    PERFORM set_config('request.jwt.claims', json_build_object('email', cuenta.email, 'sub', cuenta.uid, 'role', 'authenticated')::text, true);
    IF NOT procesos.es_gerente() THEN RAISE EXCEPTION 'Fallo de acceso de gerencia'; END IF;
    verificadas := verificadas + 1;
  END LOOP;
  PERFORM set_config('request.jwt.claims', '{}', true);
  IF verificadas <> 2 OR procesos.es_gerente() THEN RAISE EXCEPTION 'Revise las cuentas de gerencia'; END IF;
END $prueba$;
COMMIT;
