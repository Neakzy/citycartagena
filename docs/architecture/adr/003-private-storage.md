# ADR-003: Evidencias privadas en la base de datos con URLs firmadas

**Estado:** aceptado · **Fecha:** 2026-12-11

**Decisión.** El contenido de cada evidencia se guarda en la tabla `evidence_blobs` (`bytea`, máximo 5 MB), separada de sus metadatos (`evidence_files`). Si se guardara en el disco del hosting, se perdería en cada reinicio mientras la base persiste. Para ver un archivo, un revisor o el propio prestador pide `POST /api/evidence/:id/signed-url`: el enlace es HMAC, dura 5 minutos y está atado a su usuario. Al servirlo, el servidor vuelve a comprobar rol y propiedad, y audita tanto la emisión del enlace como el acceso.

**Consecuencias.** Es un solo sistema que respaldar y no hace falta otra API key. En Supabase la tabla tiene RLS y permisos revocados para los roles públicos. Con volumen real convendría migrar a Supabase Storage en un bucket privado, con la misma interfaz de enlaces firmados.
