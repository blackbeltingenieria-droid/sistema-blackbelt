-- Reversión de 20261224000001_flujo_por_pasos.sql. Quita las reglas y funciones; conserva las tablas y columnas con lo registrado.
-- La migración puede volver a aplicarse después sin perder datos. Antes de revertir, publicar una versión que no use «Flujo».
BEGIN;
DROP TRIGGER IF EXISTS orden_de_pasos ON procesos.partes;
DROP TRIGGER IF EXISTS orden_de_pasos ON procesos.entregas;
DROP TRIGGER IF EXISTS orden_de_pasos ON procesos.casos;
DROP TRIGGER IF EXISTS orden_de_pasos ON procesos.contactos;
DROP INDEX IF EXISTS procesos.entrega_por_ronda;
DROP FUNCTION IF EXISTS procesos.preparar_entrega(bigint,jsonb),procesos.crear_campana(jsonb),procesos.paso_campana(bigint,text,jsonb),
 procesos.orden_partes(),procesos.orden_entregas(),procesos.orden_casos(),procesos.orden_contactos(),procesos.parte_actual(bigint),procesos.contrato_listo(procesos.casos);
NOTIFY pgrst,'reload schema';
COMMIT;
