-- ==============================================================================
-- Procesos y calidad (2): avance manual de indicadores y metas provisionales.
-- Requiere 20261204000001_procesos_calidad.sql. Se puede correr otra vez.
--
-- QUÉ HACE (no toca public, pucallpa ni consolidado):
--   1. Crea procesos.mediciones: el valor de cada indicador del portafolio que no se calcula
--      solo (p. ej. M.01.I04, S.01.I02), uno por indicador y periodo (AAAA-MM).
--      Usuarios del sistema leen, crean y editan; solo Administrador borra.
--   2. Agrega a procesos.metas el estado «provisional» / «aprobada»:
--      cualquier usuario propone o corrige metas PROVISIONALES; solo el Administrador las aprueba,
--      cambia una meta aprobada o borra. Al aprobar se guarda quién y cuándo.
-- ==============================================================================

-- ---------------------------------------------------------------- 1. Mediciones manuales
CREATE TABLE IF NOT EXISTS procesos.mediciones (
  id             BIGSERIAL PRIMARY KEY,
  indicador      TEXT NOT NULL,                       -- código del portafolio, p. ej. S.01.I02
  periodo        TEXT NOT NULL CHECK (periodo ~ '^\d{4}-(0[1-9]|1[0-2])$'),  -- AAAA-MM (trimestral: mes de cierre)
  valor          NUMERIC NOT NULL,
  numerador      NUMERIC,
  denominador    NUMERIC,
  comentario     TEXT,
  registrado_por UUID DEFAULT auth.uid(),
  creado_en      TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (indicador, periodo)
);
CREATE INDEX IF NOT EXISTS mediciones_periodo_idx ON procesos.mediciones (periodo);

ALTER TABLE procesos.mediciones ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS usuarios_leen   ON procesos.mediciones;
DROP POLICY IF EXISTS usuarios_crean  ON procesos.mediciones;
DROP POLICY IF EXISTS usuarios_editan ON procesos.mediciones;
DROP POLICY IF EXISTS admin_borra     ON procesos.mediciones;
CREATE POLICY usuarios_leen   ON procesos.mediciones FOR SELECT TO authenticated USING (public.is_app_user());
CREATE POLICY usuarios_crean  ON procesos.mediciones FOR INSERT TO authenticated WITH CHECK (public.is_app_user());
CREATE POLICY usuarios_editan ON procesos.mediciones FOR UPDATE TO authenticated USING (public.is_app_user()) WITH CHECK (public.is_app_user());
CREATE POLICY admin_borra     ON procesos.mediciones FOR DELETE TO authenticated USING (public.is_app_admin());
GRANT SELECT, INSERT, UPDATE, DELETE ON procesos.mediciones TO authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA procesos TO authenticated;

-- ---------------------------------------------------------------- 2. Metas provisionales
ALTER TABLE procesos.metas ADD COLUMN IF NOT EXISTS estado TEXT NOT NULL DEFAULT 'provisional';
ALTER TABLE procesos.metas ADD COLUMN IF NOT EXISTS aprobada_por UUID;
ALTER TABLE procesos.metas ADD COLUMN IF NOT EXISTS aprobada_en TIMESTAMPTZ;
ALTER TABLE procesos.metas DROP CONSTRAINT IF EXISTS metas_estado_check;
ALTER TABLE procesos.metas ADD CONSTRAINT metas_estado_check CHECK (estado IN ('provisional','aprobada'));

-- Al aprobar se anota quién y cuándo; al volver a provisional se limpia.
CREATE OR REPLACE FUNCTION procesos.metas_al_guardar() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  NEW.actualizado := now();
  IF NEW.estado = 'aprobada' AND (TG_OP = 'INSERT' OR OLD.estado IS DISTINCT FROM 'aprobada') THEN
    NEW.aprobada_por := auth.uid();
    NEW.aprobada_en  := now();
  ELSIF NEW.estado = 'provisional' THEN
    NEW.aprobada_por := NULL;
    NEW.aprobada_en  := NULL;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS metas_al_guardar ON procesos.metas;
CREATE TRIGGER metas_al_guardar BEFORE INSERT OR UPDATE ON procesos.metas
  FOR EACH ROW EXECUTE FUNCTION procesos.metas_al_guardar();

-- Usuarios: solo metas provisionales (no pueden aprobar ni cambiar una aprobada).
-- Las políticas admin_crea_metas / admin_edita_metas / admin_borra de la migración anterior siguen igual.
DROP POLICY IF EXISTS usuarios_proponen_metas ON procesos.metas;
DROP POLICY IF EXISTS usuarios_corrigen_metas ON procesos.metas;
CREATE POLICY usuarios_proponen_metas ON procesos.metas FOR INSERT TO authenticated
  WITH CHECK (public.is_app_user() AND estado = 'provisional');
CREATE POLICY usuarios_corrigen_metas ON procesos.metas FOR UPDATE TO authenticated
  USING (public.is_app_user() AND estado = 'provisional')
  WITH CHECK (public.is_app_user() AND estado = 'provisional');
