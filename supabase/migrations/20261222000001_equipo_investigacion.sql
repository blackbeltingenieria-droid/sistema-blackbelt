-- BORRADOR. NO APLICADA: requiere la aprobación de Henry y una prueba previa en una base de desarrollo.
-- Colaboradores, permisos y proyectos de investigación, en su propio esquema. No modifica `public`.
-- Se lee con políticas por fila y se escribe SOLO con funciones: ninguna tabla admite INSERT/UPDATE/DELETE directo.
-- Reversión: DROP SCHEMA equipo CASCADE (exportar antes sus tablas si ya hay registros).
BEGIN;
CREATE SCHEMA equipo;

CREATE TABLE equipo.fichas (
  usuario_id bigint PRIMARY KEY REFERENCES public.users(id) ON DELETE RESTRICT,
  cargo text NOT NULL CHECK (length(trim(cargo)) > 0),
  funcion text NOT NULL DEFAULT '',
  perfil text NOT NULL CHECK (perfil IN ('gerente_general','admin_calidad','responsable_area','responsable_proceso','colaborador','investigacion','temporal','lectura')),
  area text NOT NULL,
  procesos text[] NOT NULL DEFAULT '{}',
  actividades text[] NOT NULL DEFAULT '{}',
  supervisor_id bigint REFERENCES equipo.fichas(usuario_id) CHECK (supervisor_id <> usuario_id),
  ingreso date NOT NULL,
  fin date CHECK (fin IS NULL OR fin >= ingreso),
  activo boolean NOT NULL DEFAULT true,
  conceder text[] NOT NULL DEFAULT '{}' CHECK (NOT 'validar_gasto' = ANY (conceder)),
  quitar text[] NOT NULL DEFAULT '{}',
  guia_vista boolean NOT NULL DEFAULT false,
  version int NOT NULL DEFAULT 1,
  CHECK (perfil <> 'temporal' OR fin IS NOT NULL)
);
CREATE UNIQUE INDEX una_gerencia_general ON equipo.fichas (perfil) WHERE perfil = 'gerente_general' AND activo;

CREATE TABLE equipo.costos_hora (
  usuario_id bigint NOT NULL REFERENCES equipo.fichas(usuario_id), desde date NOT NULL,
  valor numeric(8,2) NOT NULL CHECK (valor BETWEEN 0 AND 1000), PRIMARY KEY (usuario_id, desde)
);
CREATE TABLE equipo.metas (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, usuario_id bigint NOT NULL REFERENCES equipo.fichas(usuario_id),
  indicador text NOT NULL CHECK (indicador IN ('entregables','horas','plazo')), periodo text NOT NULL CHECK (periodo IN ('semana','mes')),
  valor numeric(8,2) NOT NULL CHECK (valor > 0 AND (indicador <> 'plazo' OR valor <= 100)), desde date NOT NULL,
  UNIQUE (usuario_id, indicador, periodo, desde)
);
CREATE TABLE equipo.proyectos (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, codigo text NOT NULL UNIQUE, nombre text NOT NULL CHECK (length(trim(nombre)) >= 5),
  area text NOT NULL, proceso text NOT NULL, responsable_id bigint NOT NULL REFERENCES equipo.fichas(usuario_id),
  inicio date NOT NULL, entrega date NOT NULL CHECK (entrega >= inicio), prioridad text NOT NULL DEFAULT 'media' CHECK (prioridad IN ('alta','media','baja')),
  estado text NOT NULL DEFAULT 'activo' CHECK (estado IN ('activo','terminado','archivado')), version int NOT NULL DEFAULT 1
);
-- El cliente y el ingreso van aparte: las políticas protegen filas, no columnas.
CREATE TABLE equipo.proyecto_reservado (
  proyecto_id bigint PRIMARY KEY REFERENCES equipo.proyectos(id), cliente text NOT NULL DEFAULT '', ingreso numeric(12,2) CHECK (ingreso >= 0)
);
CREATE TABLE equipo.miembros (
  proyecto_id bigint REFERENCES equipo.proyectos(id), usuario_id bigint REFERENCES equipo.fichas(usuario_id), PRIMARY KEY (proyecto_id, usuario_id)
);
CREATE TABLE equipo.actividades (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, proyecto_id bigint NOT NULL REFERENCES equipo.proyectos(id), tipo text NOT NULL, titulo text NOT NULL,
  asignado_id bigint NOT NULL REFERENCES equipo.fichas(usuario_id), entrega date NOT NULL, horas_estimadas numeric(6,2) NOT NULL CHECK (horas_estimadas > 0 AND horas_estimadas <= 500),
  estado text NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente','en_proceso','en_revision','observado','corregido','aprobado')),
  entregable boolean NOT NULL DEFAULT true, version int NOT NULL DEFAULT 1
);
CREATE TABLE equipo.registros (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, actividad_id bigint NOT NULL REFERENCES equipo.actividades(id), usuario_id bigint NOT NULL REFERENCES equipo.fichas(usuario_id),
  fecha date NOT NULL, horas numeric(4,2) NOT NULL CHECK (horas BETWEEN 0.25 AND 16 AND horas * 4 = trunc(horas * 4)),
  nota text NOT NULL DEFAULT '', dificultad text NOT NULL DEFAULT '', clave uuid NOT NULL UNIQUE, version int NOT NULL DEFAULT 1
);
CREATE TABLE equipo.entregas (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, actividad_id bigint NOT NULL REFERENCES equipo.actividades(id), ronda int NOT NULL CHECK (ronda > 0),
  autor_id bigint NOT NULL REFERENCES equipo.fichas(usuario_id), fecha date NOT NULL, enlace text NOT NULL DEFAULT '' CHECK (enlace = '' OR enlace ~ '^https?://'),
  archivo text NOT NULL DEFAULT '', nota text NOT NULL DEFAULT '', estado text NOT NULL DEFAULT 'por_revisar' CHECK (estado IN ('por_revisar','observada','aprobada')),
  revisor_id bigint REFERENCES equipo.fichas(usuario_id) CHECK (revisor_id <> autor_id), revisada date, observacion text NOT NULL DEFAULT '', UNIQUE (actividad_id, ronda)
);
-- Un resultado se cuenta una sola vez y no puede haber dos rondas abiertas.
CREATE UNIQUE INDEX una_aprobacion ON equipo.entregas (actividad_id) WHERE estado = 'aprobada';
CREATE UNIQUE INDEX una_por_revisar ON equipo.entregas (actividad_id) WHERE estado = 'por_revisar';
CREATE TABLE equipo.bitacora (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, fecha timestamptz NOT NULL DEFAULT now(), actor_id bigint NOT NULL REFERENCES equipo.fichas(usuario_id),
  accion text NOT NULL, entidad text NOT NULL, entidad_id bigint NOT NULL, detalle text NOT NULL DEFAULT ''
);
-- Un correo por persona y día. Lo usa solo el proceso programado, con la clave de servicio.
CREATE TABLE equipo.envios (
  clave text PRIMARY KEY, usuario_id bigint NOT NULL REFERENCES equipo.fichas(usuario_id), asunto text NOT NULL, intentos int NOT NULL DEFAULT 0 CHECK (intentos <= 3),
  estado text NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente','enviado','fallido')), error text NOT NULL DEFAULT '', actualizado timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON equipo.actividades (proyecto_id); CREATE INDEX ON equipo.actividades (asignado_id) WHERE estado <> 'aprobado';
CREATE INDEX ON equipo.registros (actividad_id); CREATE INDEX ON equipo.registros (usuario_id, fecha); CREATE INDEX ON equipo.miembros (usuario_id); CREATE INDEX ON equipo.bitacora (entidad, entidad_id);

-- ---------------------------------------------------------------- quién es y qué puede
CREATE FUNCTION equipo.hoy() RETURNS date LANGUAGE sql STABLE SET search_path = '' AS $$ SELECT (now() AT TIME ZONE 'America/Lima')::date $$;
/** Identificador de quien inició sesión, solo si su acceso está vigente. */
CREATE FUNCTION equipo.yo() RETURNS bigint LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT f.usuario_id FROM equipo.fichas f JOIN public.users u ON u.id = f.usuario_id
  WHERE u.active AND lower(u.email) = lower(auth.jwt()->>'email') AND f.activo AND f.ingreso <= equipo.hoy() AND (f.fin IS NULL OR equipo.hoy() <= f.fin)
$$;
CREATE FUNCTION equipo.puede(accion text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT coalesce((SELECT NOT accion = ANY (f.quitar) AND (accion = ANY (f.conceder) OR accion = ANY (CASE
      WHEN f.perfil = 'gerente_general' THEN ARRAY['ver','registrar','editar_propios','editar_equipo','asignar','revisar','exportar','programar_reunion','registrar_gasto','administrar','archivar','ver_costos','validar_gasto']
      WHEN f.perfil = 'admin_calidad' THEN ARRAY['ver','registrar','editar_propios','editar_equipo','asignar','revisar','exportar','programar_reunion','registrar_gasto','administrar','archivar','ver_costos']
      WHEN f.perfil IN ('responsable_area','responsable_proceso') THEN ARRAY['ver','registrar','editar_propios','editar_equipo','asignar','revisar','exportar','programar_reunion','registrar_gasto']
      WHEN f.perfil = 'colaborador' THEN ARRAY['ver','registrar','editar_propios','registrar_gasto']
      WHEN f.perfil IN ('investigacion','temporal') THEN ARRAY['ver','registrar','editar_propios']
      ELSE ARRAY['ver'] END)) FROM equipo.fichas f WHERE f.usuario_id = equipo.yo()), false)
$$;
CREATE FUNCTION equipo.de_organizacion() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT coalesce((SELECT perfil IN ('gerente_general','admin_calidad') FROM equipo.fichas WHERE usuario_id = equipo.yo()), false)
$$;
CREATE FUNCTION equipo.supervisa(proyecto bigint) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT equipo.de_organizacion() OR EXISTS (SELECT 1 FROM equipo.proyectos p JOIN equipo.fichas f ON f.usuario_id = equipo.yo()
    WHERE p.id = proyecto AND ((f.perfil = 'responsable_area' AND p.area = f.area) OR (f.perfil = 'responsable_proceso' AND p.responsable_id = f.usuario_id)))
$$;
CREATE FUNCTION equipo.participa(proyecto bigint) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT equipo.supervisa(proyecto) OR EXISTS (SELECT 1 FROM equipo.miembros WHERE proyecto_id = proyecto AND usuario_id = equipo.yo())
$$;
CREATE FUNCTION equipo.alcanza(actividad bigint) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (SELECT 1 FROM equipo.actividades a WHERE a.id = actividad AND (equipo.supervisa(a.proyecto_id) OR (a.asignado_id = equipo.yo() AND equipo.participa(a.proyecto_id))))
$$;

-- ---------------------------------------------------------------- lectura
ALTER TABLE equipo.fichas ENABLE ROW LEVEL SECURITY; ALTER TABLE equipo.costos_hora ENABLE ROW LEVEL SECURITY; ALTER TABLE equipo.metas ENABLE ROW LEVEL SECURITY;
ALTER TABLE equipo.proyectos ENABLE ROW LEVEL SECURITY; ALTER TABLE equipo.proyecto_reservado ENABLE ROW LEVEL SECURITY; ALTER TABLE equipo.miembros ENABLE ROW LEVEL SECURITY;
ALTER TABLE equipo.actividades ENABLE ROW LEVEL SECURITY; ALTER TABLE equipo.registros ENABLE ROW LEVEL SECURITY; ALTER TABLE equipo.entregas ENABLE ROW LEVEL SECURITY;
ALTER TABLE equipo.bitacora ENABLE ROW LEVEL SECURITY; ALTER TABLE equipo.envios ENABLE ROW LEVEL SECURITY;
CREATE POLICY ver ON equipo.fichas FOR SELECT TO authenticated USING (usuario_id = equipo.yo() OR equipo.de_organizacion() OR supervisor_id = equipo.yo());
CREATE POLICY ver ON equipo.costos_hora FOR SELECT TO authenticated USING (equipo.puede('ver_costos'));
CREATE POLICY ver ON equipo.metas FOR SELECT TO authenticated USING (usuario_id = equipo.yo() OR equipo.de_organizacion() OR EXISTS (SELECT 1 FROM equipo.fichas f WHERE f.usuario_id = metas.usuario_id AND f.supervisor_id = equipo.yo()));
CREATE POLICY ver ON equipo.proyectos FOR SELECT TO authenticated USING (equipo.participa(id));
CREATE POLICY ver ON equipo.proyecto_reservado FOR SELECT TO authenticated USING (equipo.puede('ver_costos'));
CREATE POLICY ver ON equipo.miembros FOR SELECT TO authenticated USING (usuario_id = equipo.yo() OR equipo.supervisa(proyecto_id));
CREATE POLICY ver ON equipo.actividades FOR SELECT TO authenticated USING (equipo.alcanza(id));
CREATE POLICY ver ON equipo.registros FOR SELECT TO authenticated USING (equipo.yo() IS NOT NULL AND (usuario_id = equipo.yo() OR EXISTS (SELECT 1 FROM equipo.actividades a WHERE a.id = actividad_id AND equipo.supervisa(a.proyecto_id))));
CREATE POLICY ver ON equipo.entregas FOR SELECT TO authenticated USING (equipo.alcanza(actividad_id));
CREATE POLICY ver ON equipo.bitacora FOR SELECT TO authenticated USING (equipo.de_organizacion());
-- `envios` queda sin política: nadie la lee desde el navegador.

-- ---------------------------------------------------------------- escritura del trabajo diario
CREATE FUNCTION equipo.registrar_horas(actividad bigint, dia date, cantidad numeric, texto text, problema text, operacion uuid) RETURNS bigint
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE a equipo.actividades; previas numeric; nuevo bigint; quien bigint := equipo.yo();
BEGIN
  IF NOT equipo.puede('registrar') THEN RAISE EXCEPTION 'No tiene permiso para realizar esta acción.' USING ERRCODE = '42501'; END IF;
  -- Serializa los registros de la misma persona: el máximo diario se comprueba sin carreras.
  PERFORM pg_advisory_xact_lock(hashtext('equipo.registros'), quien::int);
  SELECT id INTO nuevo FROM equipo.registros WHERE clave = operacion AND usuario_id = quien;
  IF FOUND THEN RETURN nuevo; END IF; -- doble clic o reintento tras perder la conexión
  SELECT * INTO a FROM equipo.actividades WHERE id = actividad FOR UPDATE;
  IF NOT FOUND OR a.asignado_id <> quien OR NOT equipo.participa(a.proyecto_id) THEN RAISE EXCEPTION 'Solo puede registrar trabajo en sus actividades.' USING ERRCODE = '42501'; END IF;
  IF a.estado = 'aprobado' THEN RAISE EXCEPTION 'La actividad ya está aprobada.'; END IF;
  IF NOT EXISTS (SELECT 1 FROM equipo.proyectos WHERE id = a.proyecto_id AND estado = 'activo') THEN RAISE EXCEPTION 'El proyecto no está activo.'; END IF;
  IF dia > equipo.hoy() THEN RAISE EXCEPTION 'La fecha no puede ser futura.'; END IF;
  SELECT coalesce(sum(horas), 0) INTO previas FROM equipo.registros WHERE usuario_id = quien AND fecha = dia;
  IF previas + cantidad > 16 THEN RAISE EXCEPTION 'Ese día ya tiene % h registradas; el máximo es 16.', previas; END IF;
  INSERT INTO equipo.registros (actividad_id, usuario_id, fecha, horas, nota, dificultad, clave)
    VALUES (a.id, quien, dia, cantidad, left(trim(coalesce(texto, '')), 500), left(trim(coalesce(problema, '')), 500), operacion) RETURNING id INTO nuevo;
  IF a.estado = 'pendiente' THEN UPDATE equipo.actividades SET estado = 'en_proceso', version = version + 1 WHERE id = a.id; END IF;
  INSERT INTO equipo.bitacora (actor_id, accion, entidad, entidad_id, detalle) VALUES (quien, 'Registró trabajo', 'registro', nuevo, cantidad || ' h en ' || a.titulo);
  RETURN nuevo;
END $$;

CREATE FUNCTION equipo.enviar_entrega(actividad bigint, direccion text, adjunto text, texto text) RETURNS bigint
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE a equipo.actividades; n int; nuevo bigint; quien bigint := equipo.yo();
BEGIN
  IF NOT equipo.puede('registrar') THEN RAISE EXCEPTION 'No tiene permiso para realizar esta acción.' USING ERRCODE = '42501'; END IF;
  SELECT * INTO a FROM equipo.actividades WHERE id = actividad FOR UPDATE;
  IF NOT FOUND OR a.asignado_id <> quien OR NOT equipo.participa(a.proyecto_id) THEN RAISE EXCEPTION 'Solo puede entregar sus actividades.' USING ERRCODE = '42501'; END IF;
  IF a.estado NOT IN ('pendiente','en_proceso','observado') THEN RAISE EXCEPTION 'Esta actividad ya fue enviada y espera revisión.'; END IF;
  IF NOT EXISTS (SELECT 1 FROM equipo.proyectos WHERE id = a.proyecto_id AND estado = 'activo') THEN RAISE EXCEPTION 'El proyecto no está activo.'; END IF;
  IF a.entregable AND coalesce(trim(direccion), '') = '' AND coalesce(adjunto, '') = '' THEN RAISE EXCEPTION 'Adjunte el archivo o pegue el enlace del entregable.'; END IF;
  SELECT count(*) + 1 INTO n FROM equipo.entregas WHERE actividad_id = a.id;
  INSERT INTO equipo.entregas (actividad_id, ronda, autor_id, fecha, enlace, archivo, nota)
    VALUES (a.id, n, quien, equipo.hoy(), trim(coalesce(direccion, '')), coalesce(adjunto, ''), left(trim(coalesce(texto, '')), 500)) RETURNING id INTO nuevo;
  UPDATE equipo.actividades SET estado = CASE WHEN n > 1 THEN 'corregido' ELSE 'en_revision' END, version = version + 1 WHERE id = a.id;
  INSERT INTO equipo.bitacora (actor_id, accion, entidad, entidad_id, detalle) VALUES (quien, CASE WHEN n > 1 THEN 'Envió la corrección' ELSE 'Envió a revisión' END, 'entrega', nuevo, a.titulo || ', ronda ' || n);
  RETURN nuevo;
END $$;

CREATE FUNCTION equipo.revisar_entrega(entrega bigint, aprobar boolean, texto text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE x equipo.entregas; p bigint; quien bigint := equipo.yo();
BEGIN
  SELECT * INTO x FROM equipo.entregas WHERE id = entrega FOR UPDATE;
  SELECT proyecto_id INTO p FROM equipo.actividades WHERE id = x.actividad_id;
  IF p IS NULL OR NOT equipo.puede('revisar') OR NOT equipo.supervisa(p) THEN RAISE EXCEPTION 'No tiene permiso para realizar esta acción.' USING ERRCODE = '42501'; END IF;
  IF x.autor_id = quien THEN RAISE EXCEPTION 'Otra persona debe revisar su entrega.' USING ERRCODE = '42501'; END IF;
  IF x.estado <> 'por_revisar' THEN RAISE EXCEPTION 'Esta entrega ya fue revisada.'; END IF;
  IF NOT aprobar AND length(trim(coalesce(texto, ''))) < 5 THEN RAISE EXCEPTION 'Explique qué debe corregirse.'; END IF;
  UPDATE equipo.entregas SET estado = CASE WHEN aprobar THEN 'aprobada' ELSE 'observada' END, revisor_id = quien, revisada = equipo.hoy(), observacion = left(trim(coalesce(texto, '')), 500) WHERE id = x.id;
  UPDATE equipo.actividades SET estado = CASE WHEN aprobar THEN 'aprobado' ELSE 'observado' END, version = version + 1 WHERE id = x.actividad_id;
  INSERT INTO equipo.bitacora (actor_id, accion, entidad, entidad_id, detalle) VALUES (quien, CASE WHEN aprobar THEN 'Aprobó la entrega' ELSE 'Observó la entrega' END, 'entrega', x.id, trim(coalesce(texto, '')));
END $$;

-- ---------------------------------------------------------------- permisos de ejecución
REVOKE ALL ON SCHEMA equipo FROM PUBLIC; REVOKE ALL ON ALL TABLES IN SCHEMA equipo FROM PUBLIC, anon, authenticated; REVOKE ALL ON ALL FUNCTIONS IN SCHEMA equipo FROM PUBLIC, anon;
GRANT USAGE ON SCHEMA equipo TO authenticated;
GRANT SELECT ON equipo.fichas, equipo.costos_hora, equipo.metas, equipo.proyectos, equipo.proyecto_reservado, equipo.miembros, equipo.actividades, equipo.registros, equipo.entregas, equipo.bitacora TO authenticated;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA equipo TO authenticated;
COMMIT;

-- PENDIENTE antes de aplicar: funciones para administrar fichas, costos por hora, metas, proyectos y actividades
-- (reglas ya escritas y probadas en src/features/equipo/dominio/operaciones.ts) y tablas de reuniones y acuerdos.
