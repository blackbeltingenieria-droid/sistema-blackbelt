BEGIN;
-- Solo funciones autenticadas. Identidad, autor y fecha se obtienen de la sesión.
CREATE TABLE procesos.configuracion_plan (
  codigo text PRIMARY KEY CHECK (codigo ~ '^[EMS][.][0-9]{2,}$'),
  nombre text NOT NULL CHECK (btrim(nombre) <> ''),
  descripcion text NOT NULL DEFAULT '',
  responsable bigint NOT NULL REFERENCES public.users(id),
  archivado boolean NOT NULL DEFAULT false
);
CREATE UNIQUE INDEX plan_nombre ON procesos.configuracion_plan(lower(btrim(nombre)));

CREATE TABLE procesos.objetivos (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  proceso text NOT NULL,
  nombre text NOT NULL CHECK (btrim(nombre) <> ''),
  indicador text NOT NULL CHECK (btrim(indicador) <> ''),
  "codigoIndicador" text,
  unidad text NOT NULL CHECK (btrim(unidad) <> ''),
  responsable bigint NOT NULL REFERENCES public.users(id),
  meta numeric NOT NULL CHECK (meta >= 0 AND meta < 'Infinity'::numeric AND (unidad <> '%' OR meta <= 100)),
  menor boolean NOT NULL,
  "noSumar" boolean NOT NULL DEFAULT false,
  frecuencia text NOT NULL CHECK (frecuencia IN ('Semana','Mes')),
  inicio date NOT NULL,
  fin date NOT NULL,
  CHECK (menor OR meta > 0),
  CHECK (CASE WHEN frecuencia='Semana' THEN extract(isodow from inicio)=1 AND fin=inicio+6
         ELSE extract(day from inicio)=1 AND fin=(inicio+interval '1 month - 1 day')::date END)
);
CREATE UNIQUE INDEX objetivo_periodo ON procesos.objetivos(responsable,inicio,frecuencia,proceso,lower(btrim(indicador)));

CREATE TABLE procesos.avances_plan (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  objetivo bigint NOT NULL REFERENCES procesos.objetivos(id),
  valor numeric NOT NULL CHECK (valor >= 0 AND valor < 'Infinity'::numeric),
  nota text NOT NULL DEFAULT '',
  fecha date NOT NULL,
  autor_id bigint NOT NULL REFERENCES public.users(id),
  autor text NOT NULL
);
CREATE INDEX avances_objetivo ON procesos.avances_plan(objetivo,id DESC);
CREATE TABLE procesos.mensajes_plan (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  objetivo bigint NOT NULL REFERENCES procesos.objetivos(id),
  destinatario bigint NOT NULL REFERENCES public.users(id),
  autor_id bigint NOT NULL REFERENCES public.users(id),
  autor text NOT NULL,
  tipo text NOT NULL CHECK (tipo IN ('Solicitar actualización','Enviar recordatorio','Añadir comentario')),
  texto text NOT NULL CHECK (btrim(texto)<>''),
  fecha date NOT NULL,
  plazo date CHECK (plazo >= fecha),
  atendido date
);
CREATE INDEX mensajes_objetivo ON procesos.mensajes_plan(objetivo);
ALTER TABLE procesos.configuracion_plan ENABLE ROW LEVEL SECURITY;
ALTER TABLE procesos.objetivos ENABLE ROW LEVEL SECURITY;
ALTER TABLE procesos.avances_plan ENABLE ROW LEVEL SECURITY;
ALTER TABLE procesos.mensajes_plan ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON procesos.configuracion_plan, procesos.objetivos, procesos.avances_plan, procesos.mensajes_plan FROM PUBLIC, anon, authenticated;

CREATE FUNCTION procesos.leer_plan() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE
  actor bigint := procesos.mi_id();
  gerente boolean := procesos.es_gerente();
BEGIN
  IF actor IS NULL THEN RAISE EXCEPTION 'Cuenta no habilitada'; END IF;
  RETURN (
    WITH visibles AS (SELECT * FROM procesos.objetivos WHERE gerente OR responsable=actor)
    SELECT jsonb_build_object(
      'personas', (SELECT coalesce(jsonb_agg(jsonb_build_object('id',u.id,'nombre',u.full_name) ORDER BY u.id),'[]')
        FROM public.users u WHERE u.active AND (u.id=actor OR (gerente AND
          (u.id IN (1,2) OR EXISTS(SELECT 1 FROM procesos.perfiles p WHERE p.usuario_id=u.id AND p.perfil<>'general')
           OR EXISTS(SELECT 1 FROM visibles v WHERE v.responsable=u.id)
           OR EXISTS(SELECT 1 FROM procesos.configuracion_plan c WHERE c.responsable=u.id))))),
      'procesos', (SELECT coalesce(jsonb_agg(to_jsonb(c)),'[]') FROM procesos.configuracion_plan c
         WHERE gerente OR EXISTS(SELECT 1 FROM visibles v WHERE v.proceso=c.codigo)),
      'objetivos', (SELECT coalesce(jsonb_agg(to_jsonb(v) || jsonb_build_object('avances',
          (SELECT coalesce(jsonb_agg(to_jsonb(a) ORDER BY a.id DESC),'[]') FROM procesos.avances_plan a WHERE a.objetivo=v.id))
          ORDER BY v.id DESC),'[]') FROM visibles v),
      'mensajes', (SELECT coalesce(jsonb_agg(to_jsonb(m) ORDER BY m.id DESC),'[]') FROM procesos.mensajes_plan m
         WHERE gerente OR m.destinatario=actor)
    )
  );
END $$;

CREATE FUNCTION procesos.cambiar_plan(accion text, datos jsonb) RETURNS bigint
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
  actor bigint := procesos.mi_id();
  gerente boolean := procesos.es_gerente();
  autor_actual text;
  hoy date := (now() AT TIME ZONE 'America/Lima')::date;
  clave bigint := coalesce((datos->>'id')::bigint,0);
  destino bigint := (datos->>'responsable')::bigint;
  o procesos.objetivos;
  nuevo procesos.objetivos;
  codigo_proceso text;
  bases text[] := ARRAY['E.01','E.02','E.03','E.04','M.01','M.02','M.03','M.05','M.06','M.07','M.08','S.01','S.02','S.03','S.04','S.05'];
BEGIN
  IF actor IS NULL THEN RAISE EXCEPTION 'Cuenta no habilitada'; END IF;
  SELECT full_name INTO STRICT autor_actual FROM public.users WHERE id=actor AND active;
  IF accion IN ('proceso','objetivo','mensaje') AND NOT gerente THEN RAISE EXCEPTION 'Solo gerencia'; END IF;
  IF accion IN ('proceso','objetivo') AND NOT EXISTS(SELECT 1 FROM public.users WHERE id=destino AND active)
    THEN RAISE EXCEPTION 'Responsable no disponible'; END IF;
  IF accion='proceso' THEN
    codigo_proceso := datos->>'codigo';
    IF codigo_proceso=ANY(bases) AND (datos->>'archivado')::boolean THEN RAISE EXCEPTION 'Proceso base'; END IF;
    IF coalesce((datos->>'crear')::boolean,false) THEN
      IF codigo_proceso=ANY(bases) THEN RAISE EXCEPTION 'Código reservado'; END IF;
      INSERT INTO procesos.configuracion_plan VALUES(codigo_proceso,datos->>'nombre',datos->>'descripcion',destino,false);
    ELSE
      INSERT INTO procesos.configuracion_plan VALUES(codigo_proceso,datos->>'nombre',datos->>'descripcion',destino,(datos->>'archivado')::boolean)
      ON CONFLICT (codigo) DO UPDATE SET nombre=excluded.nombre,descripcion=excluded.descripcion,
         responsable=excluded.responsable,archivado=excluded.archivado;
    END IF;
    RETURN 1;
  ELSIF accion='objetivo' THEN
    nuevo := jsonb_populate_record(null::procesos.objetivos,datos);
    IF NOT (nuevo.proceso=ANY(bases) OR EXISTS(SELECT 1 FROM procesos.configuracion_plan c WHERE c.codigo=nuevo.proceso AND NOT archivado))
      THEN RAISE EXCEPTION 'Proceso no disponible'; END IF;
    IF clave=0 THEN
      INSERT INTO procesos.objetivos(proceso,nombre,indicador,"codigoIndicador",unidad,responsable,meta,menor,"noSumar",frecuencia,inicio,fin)
      VALUES(nuevo.proceso,nuevo.nombre,nuevo.indicador,nuevo."codigoIndicador",nuevo.unidad,destino,nuevo.meta,nuevo.menor,
        coalesce(nuevo."noSumar",false),nuevo.frecuencia,nuevo.inicio,nuevo.fin) RETURNING id INTO clave;
    ELSE
      PERFORM 1 FROM procesos.objetivos WHERE id=clave FOR UPDATE;
      IF NOT FOUND OR EXISTS(SELECT 1 FROM procesos.avances_plan WHERE objetivo=clave)
        OR EXISTS(SELECT 1 FROM procesos.mensajes_plan WHERE objetivo=clave) THEN RAISE EXCEPTION 'Objetivo con actividad'; END IF;
      UPDATE procesos.objetivos SET proceso=nuevo.proceso,nombre=nuevo.nombre,indicador=nuevo.indicador,
        "codigoIndicador"=nuevo."codigoIndicador",unidad=nuevo.unidad,responsable=destino,meta=nuevo.meta,menor=nuevo.menor,
        "noSumar"=coalesce(nuevo."noSumar",false),frecuencia=nuevo.frecuencia,inicio=nuevo.inicio,fin=nuevo.fin WHERE id=clave;
    END IF;
    RETURN clave;
  ELSIF accion='leido' THEN
    UPDATE procesos.mensajes_plan SET atendido=hoy WHERE id=clave AND destinatario=actor AND tipo='Añadir comentario' AND atendido IS NULL;
    IF NOT FOUND THEN RAISE EXCEPTION 'Mensaje no disponible'; END IF;
    RETURN clave;
  END IF;
  SELECT * INTO o FROM procesos.objetivos WHERE id=clave AND (gerente OR responsable=actor) FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Objetivo no disponible'; END IF;
  IF accion='mensaje' THEN
    INSERT INTO procesos.mensajes_plan(objetivo,destinatario,autor_id,autor,tipo,texto,fecha,plazo)
      VALUES(clave,o.responsable,actor,autor_actual,datos->>'tipo',datos->>'texto',hoy,nullif(datos->>'plazo','')::date)
      RETURNING id INTO clave;
  ELSIF accion='avance' THEN
    IF hoy<o.inicio OR (o.unidad='%' AND (datos->>'valor')::numeric>100) THEN RAISE EXCEPTION 'Avance no válido'; END IF;
    IF (SELECT count(*) FROM procesos.avances_plan WHERE objetivo=clave) IS DISTINCT FROM (datos->>'version')::bigint
      THEN RAISE EXCEPTION 'Actualice el objetivo antes de guardar'; END IF;
    INSERT INTO procesos.avances_plan(objetivo,valor,nota,fecha,autor_id,autor)
      VALUES(clave,(datos->>'valor')::numeric,coalesce(datos->>'nota',''),hoy,actor,autor_actual);
    UPDATE procesos.mensajes_plan m SET atendido=hoy
      WHERE destinatario=actor AND atendido IS NULL AND tipo<>'Añadir comentario' AND
        (objetivo=clave OR EXISTS(SELECT 1 FROM procesos.objetivos p WHERE p.id=m.objetivo AND p.frecuencia='Mes'
          AND o.frecuencia='Semana' AND p.responsable=o.responsable AND p.proceso=o.proceso AND o.inicio BETWEEN p.inicio AND p.fin
          AND lower(p.indicador)=lower(o.indicador) AND lower(p.unidad)=lower(o.unidad)
          AND NOT (p.menor OR o.menor OR p."noSumar" OR o."noSumar")
          AND (o.unidad||' '||o.indicador) !~* '%|porcent|promedio|tasa|ratio|índice'));
  ELSE RAISE EXCEPTION 'Acción no válida';
  END IF;
  RETURN clave;
END $$;
REVOKE ALL ON FUNCTION procesos.leer_plan(), procesos.cambiar_plan(text,jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION procesos.leer_plan(), procesos.cambiar_plan(text,jsonb) TO authenticated;
NOTIFY pgrst, 'reload schema';
COMMIT;
