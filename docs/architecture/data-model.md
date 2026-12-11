# Modelo de datos

Esquema: [`database/migrations/001_init.sql`](../../database/migrations/001_init.sql). PostgreSQL (Supabase o PGlite); los estados son `CHECK` (equivalentes a enums); RLS activo en todas las tablas para los roles públicos de Supabase. **No existe ninguna tabla ni columna de pagos, tarjetas, saldos o cuentas bancarias** (lo verifica una prueba).

## Entidades

| Tabla | Propósito | Notas |
|---|---|---|
| `users` | Cuenta única | Correo único (sin distinguir mayúsculas), hash scrypt, `is_demo` |
| `user_roles` | Roles N:M | `tourist`, `provider`, `admin`, `document_reviewer`, `formalization_advisor`, `content_editor`, `moderator` |
| `sessions` | Sesiones | Solo el hash del token; token CSRF; modo activo; expiración |
| `consents` | Consentimientos por finalidad | `account`, `provider_formalization`, `contact_requests`, `analytics`; versión de política |
| `data_rights_requests` | Derechos del titular (Ley 1581) | consulta, actualización, supresión, revocación, queja |
| `activities` | Catálogo de actividades | guianza, alojamiento, agencia, náutica, gastronomía, recreativa, artesanía |
| `provider_profiles` | Perfil del prestador | Datos públicos + `diagnosis_json` (privado) + `status` derivado + `manually_suspended` |
| `provider_activities` | Actividades del prestador | N:M |
| `requirement_rules` | Identidad de la regla | `code`, `current_version`, `active` |
| `requirement_rule_versions` | **Versiones inmutables** | nivel, condición, bloqueo, fundamento, artículo, autoridad, URL oficial, clasificación, evidencia esperada, método, verificador, vigencia, motivo del cambio, autor |
| `provider_compliance_items` | Estado por prestador y regla | `pending`, `submitted`, `approved`, `rejected`, `corrections_required`, `expired`, `review_required`; `expires_at`; versión revisada |
| `evidence_files` | Evidencias versionadas | Metadatos del archivo (MIME real, tamaño, sha256) o declaración |
| `evidence_blobs` | Contenido de las evidencias | `bytea`, separado de los metadatos; nunca se expone |
| `evidence_reviews` | **Revisiones inmutables** | Revisor, decisión, motivo, versión de la regla, fecha |
| `advisor_notes` | Orientaciones del asesor | Visibles para el prestador |
| `experience_categories` | Categorías | `required_activity`: actividad cuyos requisitos se exigen para publicar |
| `experiences` | Oferta comercial | Precio informativo y unidad, incluye/no incluye, costos adicionales, duración, zona, punto de encuentro, requisitos, cancelación, disponibilidad informativa, estado |
| `contact_requests` | Solicitudes **no pagadas** | `sent`, `responded`, `accepted`, `rejected`, `cancelled`, `closed` + marcas de realización por cada parte |
| `contact_request_events` | Historial y conversación | Cada transición y mensaje |
| `reviews` | Reseñas | 1 por solicitud cerrada (`UNIQUE`); `verification = interaction_confirmed_by_both`; respuesta del prestador; estado de moderación |
| `review_reports` | Reportes | 1 por persona y reseña; resolución |
| `editorial_places` | Lugares, rutas, eventos y novedades | No reservables; nota de fuente |
| `notifications` | Avisos dentro de la app | |
| `analytics_events` | Métricas agregadas | Sin datos personales: evento, experiencia, prestador, zona |
| `audit_logs` | **Bitácora inmutable** | Actor, acción, entidad, detalles sin datos personales |

## Decisiones

- **Sin `formalization_roadmaps` ni `roadmap_steps`:** la ruta se **deriva** de las reglas vigentes, el diagnóstico y los ítems (`buildRoadmap`). Así se evita que una ruta guardada quede desactualizada cuando cambia una regla.
- **Sin `experience_providers` ni `experience_locations`:** cada experiencia tiene un único prestador responsable y una ubicación textual (zona y punto de encuentro), porque no hay geolocalización.
- **Sin `availability_slots`:** no hay disponibilidad real; solo una nota informativa del prestador.
- **Soft delete:** no se borra historial. Las experiencias se despublican (`draft`) o se suspenden; los prestadores se suspenden.
- **Separación de datos privados:** el diagnóstico, las evidencias y las revisiones nunca salen en endpoints públicos. El perfil público muestra solo el nombre del requisito aprobado, su clasificación, la fecha de revisión y la vigencia.

## Estados

**Prestador** (derivado por `recomputeProvider`): `draft` → `diagnosis_completed` → `in_progress` / `under_review` / `corrections_required` → `eligible` → `published`; `suspended` si pierde la habilitación teniendo publicaciones, o por decisión administrativa.

**Experiencia:** `draft` ⇄ `published`; `suspended` (automático por requisitos o manual por administración).

**Solicitud:**

```text
sent ──reply──▶ responded
sent/responded ──accept──▶ accepted ──mark_done (prestador)──▶ accepted* ──confirm_done (turista)──▶ closed ──▶ reseña habilitada
sent/responded ──reject──▶ rejected
sent/responded/accepted ──cancel (turista)──▶ cancelled
```
