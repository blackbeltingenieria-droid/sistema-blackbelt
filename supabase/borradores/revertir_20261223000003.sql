-- Reversión de 20261223000003_registro_correos.sql. Se pierde el historial de envíos; no afecta a ningún otro dato.
-- Las alertas críticas entre semana se apagan solas; el informe del lunes y los pendientes continúan.
BEGIN;
DROP TABLE IF EXISTS procesos.envios_correo;
NOTIFY pgrst, 'reload schema';
COMMIT;
