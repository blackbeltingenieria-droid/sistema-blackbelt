ALTER TABLE procesos.seguimiento ADD COLUMN IF NOT EXISTS periodo TEXT
  CHECK (periodo ~ '^[0-9]{4}-(0[1-9]|1[0-2])$');
CREATE TABLE IF NOT EXISTS procesos.revisiones (
  id UUID PRIMARY KEY,
  periodo TEXT NOT NULL CHECK (periodo ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
  creada_en TIMESTAMPTZ NOT NULL DEFAULT now(),
  creada_por UUID NOT NULL DEFAULT auth.uid(),
  autor TEXT NOT NULL,
  decisiones TEXT NOT NULL CHECK (btrim(decisiones) <> ''),
  filas JSONB NOT NULL CHECK (jsonb_typeof(filas) = 'array')
);
CREATE INDEX IF NOT EXISTS revisiones_periodo ON procesos.revisiones(periodo, creada_en DESC);
ALTER TABLE procesos.revisiones ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON procesos.revisiones FROM anon, authenticated;
GRANT SELECT, INSERT ON procesos.revisiones TO authenticated;
DROP POLICY IF EXISTS leer_actas ON procesos.revisiones;
DROP POLICY IF EXISTS crear_actas ON procesos.revisiones;
CREATE POLICY leer_actas ON procesos.revisiones FOR SELECT TO authenticated USING (public.is_app_user());
CREATE POLICY crear_actas ON procesos.revisiones FOR INSERT TO authenticated
  WITH CHECK (public.is_app_admin() AND creada_por = auth.uid());
