-- Reversión de 20261224000002_registro_diario.sql. Vuelve el registro semanal; las semanas conservan su suma y los días quedan guardados.
-- Antes de revertir, publicar una versión que use «Mi semana». Si después se corrige una semana y se vuelve a aplicar la migración,
-- el siguiente día que se anote en ella recalcula el total desde los días guardados.
BEGIN;
DROP TRIGGER IF EXISTS semana_es_suma ON procesos.semanas_area;
DROP POLICY IF EXISTS metas_propias ON procesos.metas;
DROP FUNCTION IF EXISTS procesos.registrar_dia(jsonb),procesos.marcar_libre(date,boolean),procesos.leer_dias(date,date),procesos.semana_es_suma(),procesos.lleva(text);
NOTIFY pgrst,'reload schema';
COMMIT;
