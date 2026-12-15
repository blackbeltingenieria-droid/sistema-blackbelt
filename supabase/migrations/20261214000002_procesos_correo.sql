-- Los registros anteriores quedan sin destinatario hasta su asignación explícita.
ALTER TABLE procesos.reclamos ADD COLUMN IF NOT EXISTS responsable TEXT;
ALTER TABLE procesos.seguimiento ADD COLUMN IF NOT EXISTS responsable_id BIGINT REFERENCES public.users(id) ON DELETE SET NULL;
ALTER TABLE procesos.acuerdos ADD COLUMN IF NOT EXISTS responsable_id BIGINT REFERENCES public.users(id) ON DELETE SET NULL;
ALTER TABLE procesos.no_conformidades ADD COLUMN IF NOT EXISTS responsable_id BIGINT REFERENCES public.users(id) ON DELETE SET NULL;
ALTER TABLE procesos.reclamos ADD COLUMN IF NOT EXISTS responsable_id BIGINT REFERENCES public.users(id) ON DELETE SET NULL;
GRANT USAGE ON SCHEMA procesos TO service_role;
GRANT SELECT ON procesos.seguimiento, procesos.acuerdos, procesos.no_conformidades, procesos.reclamos TO service_role;
