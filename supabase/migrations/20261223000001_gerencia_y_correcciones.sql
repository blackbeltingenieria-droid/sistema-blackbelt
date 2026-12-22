-- APLICADA en producción el 22/12/2026, con la aprobación de Henry comunicada por el usuario. Aplicar ANTES de publicar la versión de la aplicación que la usa.
-- 1) Johann y Henry justifican coincidencias.  2) El responsable corrige un gasto sin volver a registrarlo.
-- 3) Historial de cambios de Finanzas.  4) Borrar un evento completo, o nada.  5) Nombre de quien aprueba una meta.
-- No cambia importes, estados ni registros existentes. El disparador sobre public.movements solo copia la fila anterior.
-- Reversión: supabase/borradores/revertir_20261223000001.sql
BEGIN;
SET LOCAL lock_timeout='5s';

-- ───────── 1. Coincidencias: las dos personas de Gerencia ─────────
DO $$ DECLARE c text; BEGIN
  FOR c IN SELECT conname FROM pg_constraint WHERE conrelid='procesos.operaciones_bancarias'::regclass AND contype='c'
    AND pg_get_constraintdef(oid) ~ 'autorizado_por = 1' LOOP
    EXECUTE format('ALTER TABLE procesos.operaciones_bancarias DROP CONSTRAINT %I',c);
  END LOOP;
END $$;
ALTER TABLE procesos.operaciones_bancarias DROP CONSTRAINT IF EXISTS autoriza_gerencia;
ALTER TABLE procesos.operaciones_bancarias ADD CONSTRAINT autoriza_gerencia CHECK (autorizado_por IN (1,2));

CREATE OR REPLACE FUNCTION procesos.control_operacion(mid bigint, op text, justificacion text, pendiente boolean)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
 m public.movements;
 anterior procesos.operaciones_bancarias;
 num text:=nullif(btrim(op),'');
 razon text:=nullif(btrim(justificacion),'');
 igual boolean;
 detalle jsonb;
BEGIN
 PERFORM pg_advisory_xact_lock(41270,1);
 SELECT * INTO STRICT m FROM public.movements WHERE id=mid AND record_type='COSTO_RECONOCIDO' FOR UPDATE;
 SELECT * INTO anterior FROM procesos.operaciones_bancarias WHERE movimiento=mid;
 num:=coalesce(num,anterior.operacion);
 IF anterior.operacion IS NOT NULL AND procesos.normalizar_gasto(num)<>procesos.normalizar_gasto(anterior.operacion)
   THEN RAISE EXCEPTION 'La operación registrada no se reemplaza' USING ERRCODE='P4101'; END IF;
 IF num IS NOT NULL AND (length(num)>60 OR procesos.normalizar_gasto(num)='' OR EXISTS(
  SELECT FROM procesos.operaciones_bancarias WHERE movimiento<>mid AND procesos.normalizar_gasto(operacion)=procesos.normalizar_gasto(num)))
   THEN RAISE EXCEPTION 'Operación bancaria repetida o inválida' USING ERRCODE='P4101'; END IF;
 -- Dos proveedores pueden usar el mismo número de comprobante. Si falta el proveedor en uno, se trata como repetido.
 IF procesos.normalizar_gasto(m.voucher_number)<>'' AND EXISTS(SELECT FROM public.movements x WHERE x.id<>mid
   AND x.record_type='COSTO_RECONOCIDO' AND procesos.normalizar_gasto(x.voucher_number)=procesos.normalizar_gasto(m.voucher_number)
   AND (procesos.normalizar_gasto(x.counterparty)='' OR procesos.normalizar_gasto(m.counterparty)=''
     OR procesos.normalizar_gasto(x.counterparty)=procesos.normalizar_gasto(m.counterparty)))
   THEN RAISE EXCEPTION 'Comprobante repetido' USING ERRCODE='23505'; END IF;
 SELECT EXISTS(SELECT FROM public.movements x WHERE x.id<>mid AND x.record_type='COSTO_RECONOCIDO'
   AND x.movement_date=m.movement_date AND x.amount=m.amount AND procesos.normalizar_gasto(m.detail)<>''
   AND procesos.normalizar_gasto(x.detail)=procesos.normalizar_gasto(m.detail)) INTO igual;
 detalle:=jsonb_build_array(m.movement_date,m.amount,procesos.normalizar_gasto(m.detail),m.voucher_number);
 IF anterior.motivo IS NOT NULL THEN
   IF detalle IS DISTINCT FROM anterior.contexto OR razon IS NOT NULL THEN RAISE EXCEPTION 'Justificación ya registrada' USING ERRCODE='40001'; END IF;
   RETURN;
 END IF;
 IF igual AND num IS NULL THEN RAISE EXCEPTION 'Indique una operación bancaria diferente' USING ERRCODE='P4102'; END IF;
 IF razon IS NOT NULL AND (procesos.es_gerente() IS NOT TRUE OR NOT igual OR pendiente OR length(razon) NOT BETWEEN 10 AND 400)
   THEN RAISE EXCEPTION 'Solo Gerencia puede justificar una coincidencia' USING ERRCODE='P4103'; END IF;
 IF igual AND NOT pendiente AND razon IS NULL THEN RAISE EXCEPTION 'Coincidencia sin justificar' USING ERRCODE='P4103'; END IF;
 IF num IS NOT NULL AND anterior.movimiento IS NULL THEN
   INSERT INTO procesos.operaciones_bancarias(movimiento,operacion) VALUES(mid,num);
 END IF;
 IF razon IS NOT NULL THEN
   UPDATE procesos.operaciones_bancarias SET autorizado_por=procesos.mi_id(),autorizado_el=clock_timestamp(),motivo=razon,contexto=detalle WHERE movimiento=mid;
 END IF;
END $$;

CREATE OR REPLACE FUNCTION procesos.justificar_gasto(datos jsonb) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE m public.movements;
BEGIN
 IF procesos.es_gerente() IS NOT TRUE THEN RAISE EXCEPTION 'Sin acceso' USING ERRCODE='42501'; END IF;
 IF nullif(btrim(datos->>'motivo'),'') IS NULL THEN RAISE EXCEPTION 'Falta el motivo' USING ERRCODE='P4103'; END IF;
 PERFORM pg_advisory_xact_lock(41270,1);
 SELECT * INTO m FROM public.movements WHERE id=(datos->>'id')::bigint AND record_type='COSTO_RECONOCIDO' FOR UPDATE;
 IF NOT FOUND OR m.amount IS DISTINCT FROM (datos->>'importe')::numeric OR m.updated_at IS DISTINCT FROM (datos->>'actualizado')::timestamptz
   OR m.movement_date IS DISTINCT FROM (datos->>'fecha')::date OR m.detail IS DISTINCT FROM datos->>'concepto'
   THEN RAISE EXCEPTION 'Versión anterior' USING ERRCODE='40001'; END IF;
 PERFORM procesos.control_operacion(m.id,datos->>'operacion',datos->>'motivo',false);
END $$;

CREATE OR REPLACE FUNCTION procesos.operaciones_banco() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF public.is_app_admin() IS NOT TRUE THEN RAISE EXCEPTION 'Sin acceso' USING ERRCODE='42501'; END IF;
 RETURN (SELECT coalesce(jsonb_object_agg(b.movimiento,jsonb_strip_nulls(jsonb_build_object('operacion',b.operacion,'justificacion',b.motivo,
   'justificada_el',b.autorizado_el AT TIME ZONE 'America/Lima','justificada_por',u.full_name))),'{}')
   FROM procesos.operaciones_bancarias b LEFT JOIN public.users u ON u.id=b.autorizado_por);
END $$;

-- ───────── 2. Corregir un gasto que aún no está validado ─────────
CREATE OR REPLACE FUNCTION procesos.corregir_gasto(gasto bigint, antes jsonb, datos jsonb) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE m public.movements; l procesos.gastos; f date; monto numeric; concepto text; num text:=nullif(btrim(datos->>'operacion'),''); contenido bytea;
BEGIN
 PERFORM pg_advisory_xact_lock(41270,1);
 SELECT * INTO l FROM procesos.gastos WHERE movimiento=gasto FOR UPDATE;
 IF NOT FOUND OR procesos.mi_id() IS NULL OR (l.usuario IS DISTINCT FROM procesos.mi_id() AND procesos.es_gerente() IS NOT TRUE)
   THEN RAISE EXCEPTION 'Sin acceso' USING ERRCODE='42501'; END IF;
 SELECT * INTO m FROM public.movements WHERE id=gasto AND status='BORRADOR' AND record_type='COSTO_RECONOCIDO' FOR UPDATE;
 IF NOT FOUND OR m.amount IS DISTINCT FROM (antes->>'importe')::numeric OR m.movement_date IS DISTINCT FROM (antes->>'fecha')::date
   OR m.detail IS DISTINCT FROM antes->>'concepto' THEN RAISE EXCEPTION 'Versión anterior' USING ERRCODE='40001'; END IF;
 IF m.movement_code NOT LIKE 'PR-%' THEN RAISE EXCEPTION 'Este gasto nació en Finanzas y se corrige allí' USING ERRCODE='42501'; END IF;
 f:=(datos->>'fecha')::date; monto:=(datos->>'importe')::numeric; concepto:=btrim(datos->>'concepto');
 IF f IS NULL OR f>(now() AT TIME ZONE 'America/Lima')::date OR to_char(f,'YYYY-MM') IS DISTINCT FROM to_char(l.semana,'YYYY-MM')
   OR monto IS NULL OR monto<=0 OR monto<>round(monto,2) OR monto::text='NaN' OR coalesce(length(concepto),0) NOT BETWEEN 1 AND 140
   OR NOT EXISTS(SELECT FROM public.cost_categories WHERE id=(datos->>'categoria')::integer) THEN RAISE EXCEPTION 'Datos incorrectos' USING ERRCODE='22023'; END IF;
 IF datos->>'contenido' IS NOT NULL THEN
   contenido:=decode(datos->>'contenido','base64');
   IF NOT (substring(contenido,1,5)=decode('255044462d','hex') OR substring(contenido,1,3)=decode('ffd8ff','hex') OR substring(contenido,1,8)=decode('89504e470d0a1a0a','hex'))
     THEN RAISE EXCEPTION 'Tipo de archivo no permitido' USING ERRCODE='22023'; END IF;
 END IF;
 UPDATE public.movements SET movement_date=f,amount=monto,detail=concepto,cost_category_id=(datos->>'categoria')::integer,
   payment_method=nullif(datos->>'metodo',''),voucher_number=nullif(btrim(datos->>'numero'),''),updated_at=now() WHERE id=gasto;
 -- Mientras es borrador, un número de operación mal escrito se puede corregir; el anterior queda en el historial.
 DELETE FROM procesos.operaciones_bancarias WHERE movimiento=gasto AND motivo IS NULL
   AND procesos.normalizar_gasto(operacion) IS DISTINCT FROM procesos.normalizar_gasto(num);
 PERFORM procesos.control_operacion(gasto,num,NULL,true);
 UPDATE procesos.gastos SET observacion=NULL,archivo=coalesce(contenido,archivo),
   nombre=CASE WHEN contenido IS NULL THEN nombre ELSE right(datos->>'nombre',180) END WHERE movimiento=gasto;
END $$;

-- Lo que cada responsable registró y aún no se valida, con los datos que necesita para corregirlo.
CREATE OR REPLACE FUNCTION procesos.mis_gastos() RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',m.id,'concepto',m.detail,'importe',m.amount,'fecha',m.movement_date,'categoria',m.cost_category_id,
   'metodo',m.payment_method,'numero',m.voucher_number,'operacion',b.operacion,'observacion',l.observacion,'nombre',l.nombre,'mes',to_char(l.semana,'YYYY-MM'))
   ORDER BY (l.observacion IS NULL),m.movement_date DESC),'[]')
 FROM procesos.gastos l JOIN public.movements m ON m.id=l.movimiento LEFT JOIN procesos.operaciones_bancarias b ON b.movimiento=m.id
 WHERE l.usuario=procesos.mi_id() AND m.status='BORRADOR' AND m.movement_code LIKE 'PR-%'
$$;

-- ───────── 3. Historial de Finanzas ─────────
CREATE TABLE IF NOT EXISTS procesos.historial_movimientos (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, movimiento bigint NOT NULL, usuario bigint, fecha timestamptz NOT NULL DEFAULT now(),
 accion text NOT NULL CHECK(accion IN ('cambio','eliminación')), antes jsonb NOT NULL, despues jsonb
);
CREATE INDEX IF NOT EXISTS historial_por_movimiento ON procesos.historial_movimientos(movimiento,fecha);
ALTER TABLE procesos.historial_movimientos ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON procesos.historial_movimientos FROM PUBLIC,anon,authenticated;
GRANT SELECT ON procesos.historial_movimientos TO authenticated;
DROP POLICY IF EXISTS gerencia_consulta ON procesos.historial_movimientos;
CREATE POLICY gerencia_consulta ON procesos.historial_movimientos FOR SELECT TO authenticated USING (procesos.es_gerente());

CREATE OR REPLACE FUNCTION procesos.anotar_movimiento() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE op text;
BEGIN
 IF TG_OP='UPDATE' AND to_jsonb(NEW)-'updated_at'=to_jsonb(OLD)-'updated_at' THEN RETURN NULL; END IF;
 SELECT operacion INTO op FROM procesos.operaciones_bancarias WHERE movimiento=OLD.id;
 INSERT INTO procesos.historial_movimientos(movimiento,usuario,accion,antes,despues)
 VALUES(OLD.id,procesos.mi_id(),CASE TG_OP WHEN 'DELETE' THEN 'eliminación' ELSE 'cambio' END,
   to_jsonb(OLD)||jsonb_strip_nulls(jsonb_build_object('operacion',op)),CASE TG_OP WHEN 'UPDATE' THEN to_jsonb(NEW) END);
 RETURN NULL;
END $$;
DROP TRIGGER IF EXISTS historial_procesos ON public.movements;
CREATE TRIGGER historial_procesos AFTER UPDATE OR DELETE ON public.movements FOR EACH ROW EXECUTE FUNCTION procesos.anotar_movimiento();

-- ───────── 4. Eliminar un evento completo (gasto e importe pagado), o nada ─────────
CREATE OR REPLACE FUNCTION procesos.eliminar_evento(ids bigint[]) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE op text;
BEGIN
 IF public.is_app_admin() IS NOT TRUE THEN RAISE EXCEPTION 'Sin acceso' USING ERRCODE='42501'; END IF;
 PERFORM pg_advisory_xact_lock(41270,1);
 PERFORM 1 FROM public.movements WHERE id=ANY(ids) FOR UPDATE;
 IF coalesce(cardinality(ids),0) NOT BETWEEN 1 AND 2 OR (SELECT count(*) FROM public.movements WHERE id=ANY(ids))<>cardinality(ids)
   THEN RAISE EXCEPTION 'Versión anterior' USING ERRCODE='40001'; END IF;
 IF EXISTS(SELECT FROM procesos.gastos WHERE movimiento=ANY(ids)) THEN RAISE EXCEPTION 'Movimiento vinculado a Procesos' USING ERRCODE='P4104'; END IF;
 IF EXISTS(SELECT FROM procesos.operaciones_bancarias WHERE movimiento=ANY(ids) AND motivo IS NOT NULL)
   THEN RAISE EXCEPTION 'Movimiento justificado por Gerencia' USING ERRCODE='P4105'; END IF;
 -- La operación se quita después de anotar el historial: el disparador necesita leerla, y la llave impide borrar antes el movimiento.
 SELECT string_agg(operacion,', ') INTO op FROM procesos.operaciones_bancarias WHERE movimiento=ANY(ids);
 DELETE FROM procesos.operaciones_bancarias WHERE movimiento=ANY(ids);
 DELETE FROM public.movements WHERE id=ANY(ids);
 IF op IS NOT NULL THEN
   UPDATE procesos.historial_movimientos SET antes=antes||jsonb_build_object('operacion',op)
   WHERE movimiento=ANY(ids) AND accion='eliminación' AND antes->>'record_type'='COSTO_RECONOCIDO';
 END IF;
END $$;

-- ───────── 5. Quién aprobó cada meta ─────────
ALTER TABLE procesos.metas ADD COLUMN IF NOT EXISTS aprobada_nombre text;
UPDATE procesos.metas m SET aprobada_nombre=u.full_name FROM auth.users a JOIN public.users u ON lower(u.email)=lower(a.email)
 WHERE m.aprobada_por=a.id AND m.estado='aprobada';
CREATE OR REPLACE FUNCTION procesos.nombrar_aprobacion() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NEW.estado IS DISTINCT FROM 'aprobada' THEN NEW.aprobada_nombre:=NULL;
 ELSIF TG_OP='INSERT' OR OLD.estado IS DISTINCT FROM 'aprobada' OR (NEW.verde,NEW.amarillo,NEW.sentido) IS DISTINCT FROM (OLD.verde,OLD.amarillo,OLD.sentido)
   THEN NEW.aprobada_nombre:=(SELECT full_name FROM public.users WHERE id=procesos.mi_id());
 ELSE NEW.aprobada_nombre:=OLD.aprobada_nombre; END IF;
 RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS nombrar_aprobacion ON procesos.metas;
CREATE TRIGGER nombrar_aprobacion BEFORE INSERT OR UPDATE ON procesos.metas FOR EACH ROW EXECUTE FUNCTION procesos.nombrar_aprobacion();

REVOKE ALL ON FUNCTION procesos.justificar_gasto(jsonb),procesos.operaciones_banco(),procesos.corregir_gasto(bigint,jsonb,jsonb),procesos.mis_gastos(),
 procesos.eliminar_evento(bigint[]),procesos.anotar_movimiento(),procesos.nombrar_aprobacion() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION procesos.justificar_gasto(jsonb),procesos.operaciones_banco(),procesos.corregir_gasto(bigint,jsonb,jsonb),procesos.mis_gastos(),
 procesos.eliminar_evento(bigint[]) TO authenticated;
NOTIFY pgrst,'reload schema';
COMMIT;
