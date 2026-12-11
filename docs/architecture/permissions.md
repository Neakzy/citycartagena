# Permisos

Todos los permisos se validan en el **backend** (`requireRole` más comprobaciones de propiedad). Ocultar botones en la interfaz no es un control de seguridad. El rol `admin` **no** hereda los demás roles.

| Acción | tourist | provider | document_reviewer | formalization_advisor | content_editor | moderator | admin |
|---|:-:|:-:|:-:|:-:|:-:|:-:|:-:|
| Explorar catálogo, fichas, perfiles públicos, lugares | ✓ (también anónimo) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Enviar solicitudes no pagadas | ✓ | — (salvo a sí mismo: prohibido) | | | | | |
| Ver una solicitud | solo las suyas | solo las de su perfil | | | | | |
| Reseñar | solo con solicitud `closed` propia | ✗ | | | | | |
| Responder reseñas | | solo las de su perfil | | | | | |
| Reportar reseñas | ✓ (no la propia) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Perfil, diagnóstico, ruta | | solo el propio | | | | | |
| Subir evidencias | | solo a sus ítems | | | | | |
| Ver archivos de evidencias | ✗ | solo los propios (URL firmada) | ✓ (URL firmada) | ✗ | ✗ | ✗ | ✗ |
| Aprobar, rechazar o pedir corrección | ✗ | ✗ | ✓ **excepto su propio perfil** | ✗ | ✗ | ✗ | ✗ |
| Ver avance y bloqueos de prestadores | | | cola de revisión | ✓ (sin documentos) | | | |
| Dejar orientaciones | | | | ✓ (no a sí mismo) | | | |
| Gestionar experiencias propias | | ✓ (publicar solo si es elegible) | | | | | |
| Gestionar contenido editorial | | | | | ✓ | | |
| Moderar reseñas | | | | | | ✓ | |
| Gestionar roles, reglas, suspensiones, auditoría, métricas completas | | | | (métricas) | | | ✓ |

**Mínimo privilegio:** el editor no puede aprobar documentos ni cambiar reglas; el revisor no puede moderar reseñas ni cambiar reglas; el moderador no ve documentos. Todo esto está cubierto por pruebas.

## Protección contra enumeración

- Un turista que pide una solicitud ajena recibe `404`, no `403`.
- Los perfiles de prestadores no elegibles responden `404` en el endpoint público.

## Cuentas demo

Las cuentas demo públicas no incluyen `admin`. La cuenta administradora se crea solo si se definen `ADMIN_EMAIL` y `ADMIN_PASSWORD` (al menos 12 caracteres) en el entorno.

## Equivalente RLS (para una futura migración a Supabase)

- `provider_profiles`, `provider_compliance_items`, `evidence_files`: `select` solo para el `user_id` propietario o para quien tenga el rol `document_reviewer` (sin acceso al propio perfil en `insert` de revisiones).
- `evidence_reviews`: solo `insert` por `document_reviewer` cuando `provider.user_id <> auth.uid()`; sin `update` ni `delete`.
- `experiences`: `select` público solo si `status = 'published'` y el prestador es elegible.
- `contact_requests`: `select` solo para el turista o el prestador involucrado.
- Bucket de evidencias privado; URLs firmadas de vida corta.
