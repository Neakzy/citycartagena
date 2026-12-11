# ADR-001: PostgreSQL (Supabase en producción, PGlite en local y pruebas)

**Estado:** aceptado (reemplaza la primera versión con SQLite) · **Fecha:** 2026-12-11

**Contexto.** El brief propone PostgreSQL con Supabase y el equipo quiere datos persistentes en la nube. Al mismo tiempo, las pruebas y la ejecución local no deben depender de un servicio externo.

**Decisión.** Un solo dialecto, PostgreSQL:
- Con `DATABASE_URL`, la app usa `pg` (node-postgres) contra Supabase, por el **Session pooler**, que es compatible con IPv4, y con TLS.
- Sin `DATABASE_URL`, usa **PGlite** (Postgres compilado a WebAssembly) en `./data/pglite`, o en memoria para las pruebas.
- Hay una capa mínima en `server/db.js` (`get`, `all`, `run`, `tx`) con marcadores `?`. Las migraciones SQL están versionadas en `schema_migrations`.
- Las fechas son texto ISO-8601 UTC, para tener el mismo formato en todos los entornos.
- **Supabase:** el servidor se conecta como propietario de las tablas. En **cada tabla de la app** se activa RLS sin políticas y se revocan los permisos de `anon` y `authenticated`, de modo que la API REST pública de Supabase no expone nada. La migración no toca otras tablas del proyecto.

**Consecuencias.** Los datos persisten entre reinicios del hosting. Las 28 pruebas corren contra un Postgres real (PGlite) sin servicios externos. `npm run seed` contra una base remota exige `--yes` y solo borra las tablas de la app.
