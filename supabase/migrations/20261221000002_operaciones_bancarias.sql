BEGIN;
SET LOCAL lock_timeout='5s';
-- No se alteran los movimientos históricos ni se concede acceso directo a los comprobantes.
CREATE TABLE procesos.operaciones_bancarias (
 movimiento bigint PRIMARY KEY REFERENCES public.movements(id) ON DELETE RESTRICT,
 operacion text NOT NULL CHECK(length(operacion) BETWEEN 1 AND 60 AND procesos.normalizar_gasto(operacion)<>''),
 motivo text CHECK(length(btrim(motivo)) BETWEEN 10 AND 400),
 autorizado_por bigint REFERENCES public.users(id) CHECK(autorizado_por=1),
 autorizado_el timestamptz, contexto jsonb,
 CHECK((motivo IS NULL AND autorizado_por IS NULL AND autorizado_el IS NULL AND contexto IS NULL) OR
       (motivo IS NOT NULL AND autorizado_por IS NOT NULL AND autorizado_el IS NOT NULL AND contexto IS NOT NULL))
);
CREATE UNIQUE INDEX operacion_bancaria_unica ON procesos.operaciones_bancarias(procesos.normalizar_gasto(operacion));
ALTER TABLE procesos.operaciones_bancarias ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON procesos.operaciones_bancarias FROM PUBLIC,anon,authenticated;

CREATE FUNCTION procesos.control_operacion(mid bigint, op text, justificacion text, pendiente boolean)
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
 IF procesos.normalizar_gasto(m.voucher_number)<>'' AND EXISTS(SELECT FROM public.movements x WHERE x.id<>mid
   AND x.record_type='COSTO_RECONOCIDO' AND procesos.normalizar_gasto(x.voucher_number)=procesos.normalizar_gasto(m.voucher_number))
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
 IF razon IS NOT NULL AND (procesos.mi_id() IS DISTINCT FROM 1 OR procesos.es_gerente() IS NOT TRUE OR NOT igual OR pendiente OR length(razon) NOT BETWEEN 10 AND 400)
   THEN RAISE EXCEPTION 'Solo Henry puede justificar una coincidencia' USING ERRCODE='P4103'; END IF;
 IF igual AND NOT pendiente AND razon IS NULL THEN RAISE EXCEPTION 'Coincidencia sin justificar' USING ERRCODE='P4103'; END IF;
 IF num IS NOT NULL AND anterior.movimiento IS NULL THEN
   INSERT INTO procesos.operaciones_bancarias(movimiento,operacion) VALUES(mid,num);
 END IF;
 IF razon IS NOT NULL THEN
   UPDATE procesos.operaciones_bancarias SET autorizado_por=procesos.mi_id(),autorizado_el=clock_timestamp(),motivo=razon,contexto=detalle WHERE movimiento=mid;
 END IF;
END $$;
REVOKE ALL ON FUNCTION procesos.control_operacion(bigint,text,text,boolean) FROM PUBLIC,anon,authenticated;

CREATE FUNCTION procesos.control_costo_banco(mid bigint, op text, motivo text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF public.is_app_admin() IS NOT TRUE THEN RAISE EXCEPTION 'Sin acceso'; END IF;
 PERFORM procesos.control_operacion(mid,op,motivo,false);
END $$;
REVOKE ALL ON FUNCTION procesos.control_costo_banco(bigint,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION procesos.control_costo_banco(bigint,text,text) TO authenticated;

CREATE OR REPLACE FUNCTION procesos.costo_finanzas(valores jsonb, editar bigint DEFAULT NULL) RETURNS public.movements
LANGUAGE plpgsql SET search_path='' AS $$
DECLARE m public.movements:=jsonb_populate_record(NULL::public.movements,valores); salida public.movements;
BEGIN
 IF public.is_app_admin() IS NOT TRUE OR m.record_type IS DISTINCT FROM 'COSTO_RECONOCIDO' THEN RAISE EXCEPTION 'Sin acceso'; END IF;
 PERFORM pg_advisory_xact_lock(41270,1);
 IF editar IS NULL THEN
  INSERT INTO public.movements(movement_code,movement_date,record_type,amount,business_unit_id,area_id,responsible,cost_category_id,expense_class,project_id,counterparty,detail,payment_method,voucher_number,status,notes)
  VALUES(m.movement_code,m.movement_date,m.record_type,m.amount,m.business_unit_id,m.area_id,m.responsible,m.cost_category_id,m.expense_class,m.project_id,m.counterparty,m.detail,m.payment_method,m.voucher_number,m.status,m.notes) RETURNING * INTO salida;
 ELSE
  UPDATE public.movements SET movement_date=m.movement_date,record_type=m.record_type,amount=m.amount,business_unit_id=m.business_unit_id,area_id=m.area_id,responsible=m.responsible,cost_category_id=m.cost_category_id,expense_class=m.expense_class,project_id=m.project_id,counterparty=m.counterparty,detail=m.detail,payment_method=m.payment_method,voucher_number=m.voucher_number,status=m.status,notes=m.notes,updated_at=now()
  WHERE id=editar RETURNING * INTO salida;
 END IF;
 IF salida.id IS NULL THEN RAISE EXCEPTION 'Movimiento no disponible'; END IF;
 PERFORM procesos.control_costo_banco(salida.id::bigint,valores->>'operacion',valores->>'justificacion');
 RETURN salida;
END $$;

CREATE OR REPLACE FUNCTION procesos.panel_finanzas(mes_consulta text, accion text DEFAULT 'leer', datos jsonb DEFAULT '{}')
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
 actor bigint:=procesos.mi_id(); gerente boolean:=coalesce(procesos.es_gerente(),false);
 panel jsonb; g jsonb; m public.movements; centro public.areas; unidad integer;
 clave text:=datos->>'id'; lunes date; persona text:=(ARRAY['Henry','Johann','Teddy','Jeferson'])[actor];
 f date; monto numeric; concepto text; numero text; contenido bytea; observacion_nueva text;
BEGIN
 IF accion='operaciones' THEN
   IF public.is_app_admin() IS NOT TRUE THEN RAISE EXCEPTION 'Sin acceso'; END IF;
   RETURN (SELECT coalesce(jsonb_object_agg(b.movimiento,jsonb_strip_nulls(jsonb_build_object(
     'operacion',b.operacion,'justificacion',b.motivo,'justificada_el',b.autorizado_el AT TIME ZONE 'America/Lima'))),'{}')
     FROM procesos.operaciones_bancarias b);
 END IF;
 IF accion='justificar' THEN
   IF actor IS DISTINCT FROM 1 OR NOT gerente OR nullif(btrim(datos->>'motivo'),'') IS NULL THEN RAISE EXCEPTION 'Sin acceso'; END IF;
   PERFORM pg_advisory_xact_lock(41270,1);
   SELECT * INTO m FROM public.movements WHERE id=clave::bigint AND record_type='COSTO_RECONOCIDO' FOR UPDATE;
   IF NOT FOUND OR m.amount IS DISTINCT FROM (datos->>'importe')::numeric OR m.updated_at IS DISTINCT FROM (datos->>'actualizado')::timestamptz
      OR m.movement_date IS DISTINCT FROM (datos->>'fecha')::date OR m.detail IS DISTINCT FROM datos->>'concepto'
      THEN RAISE EXCEPTION 'Versión anterior' USING ERRCODE='40001'; END IF;
   PERFORM procesos.control_operacion(m.id,datos->>'operacion',datos->>'motivo',false);
   RETURN '{"ok":true}';
 END IF;
 IF accion='bandeja' AND NOT gerente AND public.is_app_admin() THEN RETURN '{}'::jsonb; END IF;
 IF actor IS NULL OR persona IS NULL OR (actor IN (1,2) AND NOT gerente) THEN RAISE EXCEPTION 'Sin acceso'; END IF;
 IF accion='bandeja' THEN
   IF NOT gerente THEN RAISE EXCEPTION 'Sin acceso'; END IF;
   RETURN (SELECT coalesce(jsonb_object_agg(l.movimiento,jsonb_build_object('tarea',l.tarea,'semana',l.semana,'persona',(ARRAY['Henry','Johann','Teddy','Jeferson'])[l.usuario],'observacion',l.observacion,'nombre',l.nombre)),'{}') FROM procesos.gastos l);
 END IF;
 IF accion='archivo' THEN
   IF NOT gerente THEN RAISE EXCEPTION 'Sin acceso'; END IF;
   RETURN (SELECT jsonb_build_object('nombre',nombre,'contenido',encode(archivo,'base64')) FROM procesos.gastos WHERE movimiento=clave::bigint AND archivo IS NOT NULL);
 END IF;
 IF accion='revision' THEN
   IF NOT gerente THEN RAISE EXCEPTION 'Sin acceso'; END IF;
   PERFORM pg_advisory_xact_lock(41270,1);
   SELECT * INTO m FROM public.movements WHERE id=clave::bigint AND status='BORRADOR' AND record_type='COSTO_RECONOCIDO' FOR UPDATE;
   IF NOT FOUND OR m.amount IS DISTINCT FROM (datos->>'importe')::numeric OR m.updated_at IS DISTINCT FROM (datos->>'actualizado')::timestamptz THEN RAISE EXCEPTION 'Versión anterior' USING ERRCODE='40001'; END IF;
   observacion_nueva:=nullif(btrim(datos->>'motivo'),'');
   UPDATE procesos.gastos SET observacion=observacion_nueva,revisor=actor,revisado=now() WHERE movimiento=m.id;
   IF NOT FOUND THEN RAISE EXCEPTION 'Gasto no vinculado'; END IF;
   IF observacion_nueva IS NULL THEN
    IF m.amount<=0 OR NOT EXISTS(SELECT FROM public.business_units u WHERE u.id=m.business_unit_id AND
       ((u.code='CORP' AND m.expense_class='COMPARTIDO') OR (u.code<>'CORP' AND m.expense_class IN ('DIRECTO','ATRIBUIBLE'))))
       THEN RAISE EXCEPTION 'Clasificación incorrecta'; END IF;
    PERFORM procesos.control_operacion(m.id,NULL,NULL,false);
    UPDATE public.movements SET status='VALIDADO',updated_at=now() WHERE id=m.id;
   END IF;
   RETURN '{"ok":true}';
 END IF;
 panel:=procesos.panel_area(mes_consulta,accion,datos-'gastos');
 IF accion='semana' THEN
   IF clave IN ('U05-MER/E.03','U01-CAL/E.02','U03-REV/E.02','U02-DEV/M.03','U02-IMP/M.03','U03-TEC/M.03','U04-CAM/M.03','U05-CON/M.06','U03-MET/M.02','U04-INT/M.02','U05-INN/M.05') THEN RAISE EXCEPTION 'Seleccione el proceso principal'; END IF;
   lunes:=(datos->>'semana')::date;
   SELECT * INTO STRICT centro FROM public.areas WHERE code=split_part(clave,'/',1);
   unidad:=coalesce(centro.business_unit_id,(SELECT id FROM public.business_units WHERE code='CORP'));
   IF jsonb_array_length(datos->'gastos')>15 THEN RAISE EXCEPTION 'Demasiados gastos'; END IF;
   IF jsonb_array_length(datos->'gastos')>0 THEN PERFORM pg_advisory_xact_lock(41270,1); END IF;
   FOR g IN SELECT value FROM jsonb_array_elements(datos->'gastos') LOOP
     contenido:=NULL;
     IF g ? 'id' THEN
       SELECT * INTO m FROM public.movements WHERE id=(g->>'id')::bigint AND record_type='COSTO_RECONOCIDO'
         AND to_char(movement_date,'YYYY-MM')=mes_consulta FOR UPDATE;
       IF NOT FOUND OR NOT EXISTS(SELECT FROM public.areas a WHERE a.id=m.area_id AND
         procesos.permite_gasto(actor,a.code,m.responsible) AND (a.code=centro.code OR
         procesos.responsable_area(a.code||'/'||split_part(clave,'/',2))=actor)) THEN RAISE EXCEPTION 'Movimiento no permitido'; END IF;
     ELSE
       f:=(g->>'fecha')::date; monto:=(g->>'importe')::numeric; concepto:=btrim(g->>'concepto'); numero:=nullif(btrim(g->>'numero'),'');
       IF f>(now() AT TIME ZONE 'America/Lima')::date OR to_char(f,'YYYY-MM') IS DISTINCT FROM mes_consulta
         OR monto<=0 OR monto<>round(monto,2) OR monto::text='NaN' OR coalesce(length(concepto),0) NOT BETWEEN 1 AND 140
         THEN RAISE EXCEPTION 'Datos incorrectos'; END IF;
       IF g->>'contenido' IS NOT NULL THEN
         contenido:=decode(g->>'contenido','base64');
         IF NOT (substring(contenido,1,5)=decode('255044462d','hex') OR substring(contenido,1,3)=decode('ffd8ff','hex') OR substring(contenido,1,8)=decode('89504e470d0a1a0a','hex'))
           THEN RAISE EXCEPTION 'Tipo de archivo no permitido'; END IF;
       END IF;
       INSERT INTO public.movements(movement_code,movement_date,record_type,amount,business_unit_id,area_id,responsible,cost_category_id,expense_class,detail,payment_method,voucher_number,status,notes)
       VALUES('PR-'||substr(replace(gen_random_uuid()::text,'-',''),1,17),f,'COSTO_RECONOCIDO',monto,unidad,centro.id,persona,(g->>'categoria')::integer,
         CASE WHEN centro.business_unit_id IS NULL THEN 'COMPARTIDO' ELSE 'DIRECTO' END,concepto,nullif(g->>'metodo',''),numero,'BORRADOR','Procesos · '||clave||' · '||lunes)
       RETURNING * INTO m;
       PERFORM procesos.control_operacion(m.id,g->>'operacion',NULL,true);
     END IF;
     INSERT INTO procesos.gastos(movimiento,tarea,semana,usuario,archivo,nombre) VALUES(m.id,clave,lunes,actor,contenido,CASE WHEN contenido IS NOT NULL THEN g->>'nombre' END);
   END LOOP;
 END IF;
 RETURN panel||jsonb_build_object('gastos',(SELECT coalesce(jsonb_agg(jsonb_build_object(
   'id',x.id,'operacion',(SELECT b.operacion FROM procesos.operaciones_bancarias b WHERE b.movimiento=x.id),'movement_code',x.movement_code,'movement_date',x.movement_date,'detail',x.detail,'amount',x.amount,
   'status',x.status,'area',a.code,'control',CASE WHEN x.amount>0 AND ((u.code='CORP' AND x.expense_class='COMPARTIDO') OR (u.code<>'CORP' AND x.expense_class IN ('DIRECTO','ATRIBUIBLE'))) THEN 'OK' ELSE 'REVISAR' END,
   'vinculo',CASE WHEN l.movimiento IS NOT NULL THEN jsonb_build_object('tarea',l.tarea,'semana',l.semana,'persona',(ARRAY['Henry','Johann','Teddy','Jeferson'])[l.usuario],'observacion',l.observacion,'nombre',l.nombre) END
  )),'[]') FROM public.movements x JOIN public.areas a ON a.id=x.area_id JOIN public.business_units u ON u.id=x.business_unit_id LEFT JOIN procesos.gastos l ON l.movimiento=x.id
  WHERE x.record_type='COSTO_RECONOCIDO' AND to_char(x.movement_date,'YYYY-MM')=mes_consulta AND
  (gerente OR l.usuario=actor OR (l.movimiento IS NULL AND procesos.permite_gasto(actor,a.code,x.responsible)))));
END $$;
NOTIFY pgrst,'reload schema';
COMMIT;
