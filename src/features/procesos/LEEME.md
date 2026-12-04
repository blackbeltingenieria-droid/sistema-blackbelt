# Procesos y calidad

Módulo que convierte los formatos del portafolio de procesos (https://procesos.blackbeltcorp.com) en
registros y calcula los indicadores de cada proceso con semáforo.

## Probar sin tocar Supabase
`npm run dev:demo` → entrar como «DEMO - Henry» → menú **Procesos y calidad**. Datos ficticios en memoria.

## Instalar en la base (cuando Henry lo apruebe)
1. Correr `supabase/migrations/20261204000001_procesos_calidad.sql` en el SQL Editor (crea el esquema `procesos`;
   no toca public, pucallpa ni consolidado; se puede correr otra vez).
2. Supabase → Project Settings → Data API → Exposed schemas: agregar `procesos`.
3. Desplegar la rama. Sin los pasos 1 y 2 la página muestra un aviso y no falla.

## Dónde está cada cosa
- `domain/tablas.ts`: un formato = una tabla (campos, opciones, validación).
- `domain/indicadores.ts`: fórmulas de los indicadores (códigos iguales a las fichas del portafolio). Pruebas en `indicadores.test.ts`.
- `services/procesos-service.ts`: lectura y escritura en `procesos.*` (o memoria en modo demo).
- Permisos: todos los usuarios del sistema registran; solo el Administrador borra y fija metas.
