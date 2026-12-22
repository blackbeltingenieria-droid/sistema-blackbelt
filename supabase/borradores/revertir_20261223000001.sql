-- Reversión de 20261223000001_gerencia_y_correcciones.sql. No borra gastos ni operaciones. Publicar antes la versión anterior de la aplicación.
-- El historial acumulado se conserva: elimínelo aparte solo si Gerencia lo decide.
-- Las justificaciones firmadas por Johann siguen siendo válidas, por eso no se repone la restricción «solo Henry» en la tabla.
BEGIN;
DROP TRIGGER IF EXISTS historial_procesos ON public.movements;
DROP TRIGGER IF EXISTS nombrar_aprobacion ON procesos.metas;
DROP FUNCTION IF EXISTS procesos.anotar_movimiento(), procesos.nombrar_aprobacion(), procesos.justificar_gasto(jsonb), procesos.operaciones_banco(),
 procesos.corregir_gasto(bigint,jsonb,jsonb), procesos.mis_gastos(), procesos.eliminar_evento(bigint[]);
-- Para volver a la regla anterior de coincidencias, ejecute la definición de procesos.control_operacion de 20261221000002_operaciones_bancarias.sql con CREATE OR REPLACE.
NOTIFY pgrst,'reload schema';
COMMIT;
