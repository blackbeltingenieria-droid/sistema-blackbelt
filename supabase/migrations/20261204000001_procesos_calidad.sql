-- ==============================================================================
-- Procesos y calidad: registros de los formatos del portafolio de procesos
-- (procesos.blackbeltcorp.com) para medir los indicadores de cada proceso.
--
-- QUÉ HACE (no borra ni cambia nada de public, pucallpa ni consolidado; se puede correr otra vez):
--   1. Crea el esquema `procesos` con una tabla por formato:
--        contactos (FO-M01-01) · casos (contrato y anexo) · partes (FO-M02-01) · entregas (FO-M02-02)
--        encuestas (FO-M07-02/03) · muestreos (FO-E02-01) · no_conformidades (FO-E02-02)
--        reclamos (FO-E02-03) · lecciones (FO-E02-04) · reuniones y acuerdos (FO-E01-01) · metas
--   2. Cierra todas las tablas con RLS: solo usuarios del sistema con sesión (public.is_app_user()).
--      Borrar registros: solo Administrador (public.is_app_admin()).
--   3. Un caso puede enlazarse (opcional) con su proyecto de public.projects para cruzar con costos.
--
-- DESPUÉS DE CORRERLA: en Supabase → Project Settings → Data API → «Exposed schemas» agrega `procesos`
-- (igual que se hizo con pucallpa y consolidado). Sin eso la página no puede leer el esquema.
-- ==============================================================================

CREATE SCHEMA IF NOT EXISTS procesos;
GRANT USAGE ON SCHEMA procesos TO authenticated;

-- ---------------------------------------------------------------- M.01 Gestión comercial
CREATE TABLE IF NOT EXISTS procesos.contactos (
  id               BIGSERIAL PRIMARY KEY,
  fecha_contacto   TIMESTAMPTZ NOT NULL DEFAULT now(),
  fecha_respuesta  TIMESTAMPTZ,                       -- primera respuesta de Henry (M.01.I05)
  canal            TEXT NOT NULL CHECK (canal IN ('facebook','whatsapp','instagram','referido','otro')),
  nombre           TEXT NOT NULL,
  carrera          TEXT,
  universidad      TEXT,
  nivel            TEXT CHECK (nivel IN ('pregrado','posgrado')),
  investigacion    TEXT,
  meet_realizado   BOOLEAN NOT NULL DEFAULT FALSE,
  fecha_meet       DATE,
  problematica     TEXT,                              -- FO-M01-02 Ficha de diagnóstico
  viabilidad       TEXT CHECK (viabilidad IN ('viable','alternativa','no_verificada')),
  servicio         TEXT CHECK (servicio IN ('SV-01','SV-02','SV-03','SV-04','SV-05')),
  resultado        TEXT NOT NULL DEFAULT 'en_seguimiento' CHECK (resultado IN ('en_seguimiento','contratado','no_cerrado')),
  motivo_no_cierre TEXT,
  creado_en        TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS procesos.casos (
  id                 BIGSERIAL PRIMARY KEY,
  codigo             TEXT NOT NULL UNIQUE,            -- p. ej. INV-2026-001
  contacto_id        BIGINT REFERENCES procesos.contactos(id) ON DELETE SET NULL,
  project_id         INTEGER REFERENCES public.projects(id) ON DELETE SET NULL,
  cliente            TEXT NOT NULL,
  servicio           TEXT NOT NULL CHECK (servicio IN ('SV-01','SV-02','SV-03','SV-04','SV-05')),
  responsable        TEXT NOT NULL,                   -- Henry o Teddy (por especialidad)
  requiere_especialista BOOLEAN NOT NULL DEFAULT FALSE,
  fecha_contrato     DATE,                            -- firma del contrato en PDF
  fecha_inicio       DATE,                            -- inicio del trabajo
  contrato_cotizacion_cronograma BOOLEAN NOT NULL DEFAULT FALSE,
  anexo_rondas_cambios BOOLEAN NOT NULL DEFAULT FALSE,
  rondas_acordadas   INTEGER,
  estado             TEXT NOT NULL DEFAULT 'activo' CHECK (estado IN ('activo','cerrado','cancelado')),
  fecha_cierre       DATE,
  conformidad_registrada BOOLEAN NOT NULL DEFAULT FALSE,
  creado_en          TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------- M.02 Investigación
CREATE TABLE IF NOT EXISTS procesos.partes (
  id                 BIGSERIAL PRIMARY KEY,
  caso_id            BIGINT NOT NULL REFERENCES procesos.casos(id) ON DELETE CASCADE,
  numero             INTEGER NOT NULL CHECK (numero BETWEEN 1 AND 20),
  nombre             TEXT NOT NULL,
  fecha_comprometida DATE,
  UNIQUE (caso_id, numero)
);

CREATE TABLE IF NOT EXISTS procesos.entregas (
  id                  BIGSERIAL PRIMARY KEY,
  caso_id             BIGINT NOT NULL REFERENCES procesos.casos(id) ON DELETE CASCADE,
  parte_numero        INTEGER,
  ronda               INTEGER NOT NULL DEFAULT 1 CHECK (ronda >= 1),   -- 1 = primera entrega de la parte
  fecha_envio         DATE NOT NULL DEFAULT current_date,
  fecha_comprometida  DATE,
  revision_tecnica    BOOLEAN NOT NULL DEFAULT FALSE,
  sim_pct             NUMERIC(5,2) CHECK (sim_pct BETWEEN 0 AND 100),   -- Turnitin
  ia_pct              NUMERIC(5,2) CHECK (ia_pct BETWEEN 0 AND 100),    -- JustDone
  reportes_archivados BOOLEAN NOT NULL DEFAULT FALSE,
  resultado           TEXT NOT NULL DEFAULT 'pendiente' CHECK (resultado IN ('pendiente','aceptada','con_observaciones')),
  observaciones       TEXT,
  creado_en           TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------- M.07 Satisfacción
CREATE TABLE IF NOT EXISTS procesos.encuestas (
  id              BIGSERIAL PRIMARY KEY,
  caso_id         BIGINT NOT NULL REFERENCES procesos.casos(id) ON DELETE CASCADE,
  tipo            TEXT NOT NULL CHECK (tipo IN ('intermedia','final')),
  fecha_envio     DATE NOT NULL DEFAULT current_date,
  fecha_respuesta DATE,
  puntaje         NUMERIC(3,1) CHECK (puntaje BETWEEN 1 AND 5),
  comentario      TEXT,
  accion_tomada   TEXT
);

-- ---------------------------------------------------------------- E.02 Calidad
CREATE TABLE IF NOT EXISTS procesos.muestreos (
  id          BIGSERIAL PRIMARY KEY,
  fecha       DATE NOT NULL DEFAULT current_date,
  caso_id     BIGINT REFERENCES procesos.casos(id) ON DELETE SET NULL,
  entrega_id  BIGINT REFERENCES procesos.entregas(id) ON DELETE SET NULL,
  conforme    BOOLEAN NOT NULL,
  hallazgos   TEXT
);

CREATE TABLE IF NOT EXISTS procesos.no_conformidades (
  id            BIGSERIAL PRIMARY KEY,
  fecha         DATE NOT NULL DEFAULT current_date,
  proceso       TEXT NOT NULL,                       -- código del mapa, p. ej. M.02
  origen        TEXT NOT NULL CHECK (origen IN ('muestreo','reclamo','indicador','otro')),
  descripcion   TEXT NOT NULL,
  causa         TEXT,
  accion        TEXT,
  responsable   TEXT,
  fecha_limite  DATE,
  fecha_cierre  DATE,
  eficaz        BOOLEAN
);

CREATE TABLE IF NOT EXISTS procesos.reclamos (
  id              BIGSERIAL PRIMARY KEY,
  fecha           DATE NOT NULL DEFAULT current_date,
  caso_id         BIGINT REFERENCES procesos.casos(id) ON DELETE SET NULL,
  descripcion     TEXT NOT NULL,
  plazo_dias      INTEGER NOT NULL DEFAULT 3,
  fecha_respuesta DATE,
  respuesta       TEXT
);

CREATE TABLE IF NOT EXISTS procesos.lecciones (
  id       BIGSERIAL PRIMARY KEY,
  fecha    DATE NOT NULL DEFAULT current_date,
  caso_id  BIGINT REFERENCES procesos.casos(id) ON DELETE SET NULL,
  proceso  TEXT,
  leccion  TEXT NOT NULL
);

-- ---------------------------------------------------------------- E.01 Reunión de calidad y planeamiento
CREATE TABLE IF NOT EXISTS procesos.reuniones (
  id          BIGSERIAL PRIMARY KEY,
  fecha       DATE NOT NULL DEFAULT current_date,
  tipo        TEXT NOT NULL DEFAULT 'mensual' CHECK (tipo IN ('mensual','quincenal')),
  asistentes  TEXT,
  notas       TEXT
);

CREATE TABLE IF NOT EXISTS procesos.acuerdos (
  id            BIGSERIAL PRIMARY KEY,
  reunion_id    BIGINT NOT NULL REFERENCES procesos.reuniones(id) ON DELETE CASCADE,
  descripcion   TEXT NOT NULL,
  responsable   TEXT NOT NULL,
  fecha_limite  DATE NOT NULL,
  fecha_cumplido DATE
);

-- ---------------------------------------------------------------- Metas de los indicadores (las fija Henry)
CREATE TABLE IF NOT EXISTS procesos.metas (
  indicador   TEXT PRIMARY KEY,                     -- código del portafolio, p. ej. M.01.I01
  verde       NUMERIC NOT NULL,                     -- desde este valor es verde (o hasta, si sentido = 'menor')
  amarillo    NUMERIC NOT NULL,                     -- límite entre amarillo y rojo
  sentido     TEXT NOT NULL DEFAULT 'mayor' CHECK (sentido IN ('mayor','menor')),
  actualizado TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------- Índices
CREATE INDEX IF NOT EXISTS contactos_fecha_idx ON procesos.contactos (fecha_contacto);
CREATE INDEX IF NOT EXISTS entregas_caso_idx   ON procesos.entregas (caso_id);
CREATE INDEX IF NOT EXISTS encuestas_caso_idx  ON procesos.encuestas (caso_id);
CREATE INDEX IF NOT EXISTS acuerdos_reunion_idx ON procesos.acuerdos (reunion_id);

-- ---------------------------------------------------------------- Seguridad (RLS)
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['contactos','casos','partes','entregas','encuestas','muestreos',
                           'no_conformidades','reclamos','lecciones','reuniones','acuerdos','metas'] LOOP
    EXECUTE format('ALTER TABLE procesos.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS usuarios_leen ON procesos.%I', t);
    EXECUTE format('DROP POLICY IF EXISTS usuarios_crean ON procesos.%I', t);
    EXECUTE format('DROP POLICY IF EXISTS usuarios_editan ON procesos.%I', t);
    EXECUTE format('DROP POLICY IF EXISTS admin_borra ON procesos.%I', t);
    EXECUTE format('CREATE POLICY usuarios_leen   ON procesos.%I FOR SELECT TO authenticated USING (public.is_app_user())', t);
    EXECUTE format('CREATE POLICY usuarios_crean  ON procesos.%I FOR INSERT TO authenticated WITH CHECK (public.is_app_user())', t);
    EXECUTE format('CREATE POLICY usuarios_editan ON procesos.%I FOR UPDATE TO authenticated USING (public.is_app_user()) WITH CHECK (public.is_app_user())', t);
    EXECUTE format('CREATE POLICY admin_borra     ON procesos.%I FOR DELETE TO authenticated USING (public.is_app_admin())', t);
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON procesos.%I TO authenticated', t);
  END LOOP;
END $$;
-- Las metas solo las cambia el Administrador.
DROP POLICY IF EXISTS usuarios_crean ON procesos.metas;
DROP POLICY IF EXISTS usuarios_editan ON procesos.metas;
DROP POLICY IF EXISTS admin_crea_metas ON procesos.metas;
DROP POLICY IF EXISTS admin_edita_metas ON procesos.metas;
CREATE POLICY admin_crea_metas  ON procesos.metas FOR INSERT TO authenticated WITH CHECK (public.is_app_admin());
CREATE POLICY admin_edita_metas ON procesos.metas FOR UPDATE TO authenticated USING (public.is_app_admin()) WITH CHECK (public.is_app_admin());

GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA procesos TO authenticated;
