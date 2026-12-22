-- APLICADA en producción el 22/12/2026, con la aprobación de Henry comunicada por el usuario. Se puede correr otra vez.
-- Registro de los correos automáticos: a quién, cuándo, con qué resultado y qué asuntos críticos se avisaron.
-- Sirve para no repetir un aviso y para reintentar el informe del lunes si falló. No guarda el contenido del correo.
-- Sin esta tabla siguen saliendo el informe del lunes y los pendientes; las alertas críticas entre semana quedan apagadas.
-- Reversión: supabase/borradores/revertir_20261223000003.sql
BEGIN;
CREATE TABLE IF NOT EXISTS procesos.envios_correo (
 clave text PRIMARY KEY,
 usuario bigint REFERENCES public.users(id) ON DELETE SET NULL,
 tipo text NOT NULL CHECK (tipo IN ('informe','alerta','pendientes')),
 dia date NOT NULL,
 asunto text NOT NULL,
 criticos text[] NOT NULL DEFAULT '{}',
 estado text NOT NULL CHECK (estado IN ('enviado','fallido')),
 intentos integer NOT NULL CHECK (intentos > 0),
 error text CHECK (length(error) <= 200),
 fecha timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS envios_por_usuario ON procesos.envios_correo(usuario, dia DESC);
ALTER TABLE procesos.envios_correo ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON procesos.envios_correo FROM PUBLIC, anon, authenticated;
-- Solo Gerencia consulta. Escribe únicamente el servidor.
GRANT SELECT ON procesos.envios_correo TO authenticated;
DROP POLICY IF EXISTS gerencia_consulta ON procesos.envios_correo;
CREATE POLICY gerencia_consulta ON procesos.envios_correo FOR SELECT TO authenticated USING (procesos.es_gerente());
NOTIFY pgrst, 'reload schema';
COMMIT;
