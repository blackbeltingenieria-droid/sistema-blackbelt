# Sistema BLACKBELT — instrucciones para Claude Code

Sistema interno de BLACKBELT GROUP S.A.C. (RUC 20616527704). React 18 + Vite + TypeScript + Tailwind + Supabase (proyecto `blackbelt-prod`). Se despliega en Vercel desde `main`.

## Reglas
- Responder y escribir en español formal; el código y los comentarios también en español, como el resto del repo.
- **No tocar la base de producción** sin aprobación explícita de Henry (gerente general). Los cambios de base van como migración nueva en `supabase/migrations/` y se aplican a mano en el SQL Editor.
- Cada sede o módulo vive en su propio esquema (`pucallpa`, `consolidado`, `procesos`) y no modifica `public`.
- Probar primero en local: `npm run dev:demo` (datos en memoria, nunca toca Supabase). Antes de subir: `npx tsc -b`, `npm run lint` y `npm test` sin errores.
- Trabajar en ramas; no subir directo a `main`.

## Módulo Procesos y calidad (`src/features/procesos/`, rama `procesos-calidad`)
- Convierte los formatos del portafolio de procesos (https://procesos.blackbeltcorp.com, repo `procesos`) en registros y calcula los indicadores con semáforo.
- `domain/tablas.ts`: un formato = una tabla del esquema `procesos` (campos, opciones, validación).
- `domain/indicadores.ts`: fórmulas; los códigos (M.01.I01, etc.) son los mismos de las fichas del portafolio. Toda fórmula nueva lleva su prueba en `indicadores.test.ts`.
- Migración: `supabase/migrations/20261204000001_procesos_calidad.sql` (aún NO aplicada). Después de aplicarla hay que exponer el esquema `procesos` en Data API.
- Permisos: usuarios del sistema registran; solo Administrador borra y fija metas.
- Las metas de los indicadores las fija Henry tras 2–3 meses de línea base; no inventar valores.
