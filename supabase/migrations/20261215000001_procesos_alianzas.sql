CREATE OR REPLACE FUNCTION procesos.mide(codigo text) RETURNS boolean
LANGUAGE sql STABLE SET search_path = '' AS $$
  SELECT (procesos.mi_perfil() = 'calidad' AND codigo IN ('E.01.I03','E.02.I01','E.02.I02','S.03.I01'))
      OR (procesos.mi_perfil() = 'marketing' AND codigo = 'E.03.I02')
      OR (procesos.mi_perfil() = 'investigacion' AND codigo = 'E.04.I01')
$$;
