-- Plan de trabajo por indicador. Requiere el esquema procesos.
CREATE TABLE IF NOT EXISTS procesos.seguimiento (
  id BIGSERIAL PRIMARY KEY,
  tipo TEXT NOT NULL CHECK (tipo IN ('objetivo','actividad','accion')),
  titulo TEXT NOT NULL CHECK (btrim(titulo) <> ''),
  indicador TEXT NOT NULL,
  responsable TEXT NOT NULL CHECK (btrim(responsable) <> ''),
  inicio DATE NOT NULL,
  fecha_limite DATE NOT NULL CHECK (fecha_limite >= inicio),
  avance_pct NUMERIC NOT NULL CHECK (avance_pct BETWEEN 0 AND 100),
  evidencia TEXT,
  causa TEXT,
  notas TEXT,
  registrado_por UUID DEFAULT auth.uid(),
  creado_en TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (tipo <> 'accion' OR btrim(coalesce(causa,'')) <> '')
);
ALTER TABLE procesos.seguimiento ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS usuarios_leen ON procesos.seguimiento;
DROP POLICY IF EXISTS usuarios_crean ON procesos.seguimiento;
DROP POLICY IF EXISTS usuarios_editan ON procesos.seguimiento;
DROP POLICY IF EXISTS admin_borra ON procesos.seguimiento;
CREATE POLICY usuarios_leen ON procesos.seguimiento FOR SELECT TO authenticated USING (public.is_app_user());
CREATE POLICY usuarios_crean ON procesos.seguimiento FOR INSERT TO authenticated WITH CHECK (public.is_app_user());
CREATE POLICY usuarios_editan ON procesos.seguimiento FOR UPDATE TO authenticated USING (public.is_app_user()) WITH CHECK (public.is_app_user());
CREATE POLICY admin_borra ON procesos.seguimiento FOR DELETE TO authenticated USING (public.is_app_admin());
GRANT SELECT, INSERT, UPDATE, DELETE ON procesos.seguimiento TO authenticated;
GRANT USAGE, SELECT ON SEQUENCE procesos.seguimiento_id_seq TO authenticated;
