-- Personalización de formularios. La administración sigue dependiendo del rol de la cuenta.
CREATE TABLE IF NOT EXISTS procesos.perfiles (
  usuario_id BIGINT PRIMARY KEY REFERENCES public.users(id) ON DELETE CASCADE,
  perfil TEXT NOT NULL CHECK (perfil IN ('gerencia','calidad','investigacion','marketing','general'))
);
ALTER TABLE procesos.perfiles ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON procesos.perfiles FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON procesos.perfiles TO authenticated;
DROP POLICY IF EXISTS ver_perfiles ON procesos.perfiles;
CREATE POLICY ver_perfiles ON procesos.perfiles FOR SELECT TO authenticated USING (public.is_app_user());
DROP POLICY IF EXISTS asignar_perfiles ON procesos.perfiles;
CREATE POLICY asignar_perfiles ON procesos.perfiles FOR ALL TO authenticated
  USING (public.is_app_admin()) WITH CHECK (public.is_app_admin());
