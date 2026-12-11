# Arquitectura

## Vista general

```text
Navegador (SPA HTML/CSS/JS, rutas #/...)
   │  fetch same-origin · cookie HttpOnly cc_sid · cabecera X-CSRF-Token
   ▼
Node.js http (server/app.js) ── cabeceras de seguridad (CSP, nosniff, DENY, HSTS en prod)
   ├─ estáticos /public (sin fallback; nada fuera de /public es accesible)
   └─ /api/* → Router → loadSession → checkCsrf → handler de módulo
                     │
                     ├─ modules/auth            registro, sesión, modo, consentimientos, derechos del titular
                     ├─ modules/providers       perfil, caracterización, diagnóstico, ruta, perfil público, asesoría
                     ├─ modules/requirements    MOTOR de requisitos + elegibilidad + suspensión automática
                     ├─ modules/evidence        carga privada, revisión humana, URLs firmadas
                     ├─ modules/experiences     gestión, publicación bloqueada, catálogo, ranking explicable
                     ├─ modules/contact-requests solicitudes no pagadas, reseñas, moderación
                     ├─ modules/admin           roles, reglas, suspensiones, editorial, métricas, auditoría
                     └─ modules/assistant       herramientas + OpenAI (opcional) + modo guiado
   ▼
PostgreSQL ── Supabase (DATABASE_URL) o PGlite local · triggers de solo inserción · RLS + permisos revocados a anon/authenticated
            evidence_blobs ── contenido de evidencias, separado de los metadatos y nunca público
```

Es un **monolito modular**: un proceso y una base de datos, con módulos separados por dominio. La lógica crítica (elegibilidad, transiciones, permisos) vive en el backend. El frontend no decide nada de seguridad.

## Principios aplicados

- **Autorización en backend:** `requireRole` y comprobaciones de propiedad (`provider.user_id === user.id`) en cada handler. El administrador no hereda roles implícitamente (mínimo privilegio).
- **Validación en servidor:** `lib/validate.js` descarta campos no declarados (así, por ejemplo, nunca se guarda un número de tarjeta enviado por error).
- **Estado derivado, no booleanos:** el estado del prestador se recalcula desde las reglas vigentes, las respuestas del diagnóstico y los ítems revisados (`recomputeProvider`). No existe un campo “verificado = true”.
- **Historial inmutable:** `audit_logs`, `evidence_reviews` y `requirement_rule_versions` tienen triggers que impiden UPDATE y DELETE.
- **Sin datos personales en logs:** el log registra método, ruta sin query, estado, duración y un hash parcial de la IP.
- **Errores:** los mensajes son claros para el usuario y nunca incluyen el stack trace; en producción no se registran mensajes internos.

## Seguridad

| Riesgo | Control |
|---|---|
| XSS | La plantilla `html` escapa toda interpolación; CSP `script-src 'self'` sin inline; los textos de usuario se guardan como texto plano |
| CSRF | Token por sesión en la cabecera `X-CSRF-Token` + verificación de `Origin` + cookie `SameSite=Lax` |
| Inyección SQL | Solo sentencias preparadas con parámetros |
| Sesiones | Token aleatorio de 256 bits; se guarda solo su SHA-256; expiración (12 h por defecto); `HttpOnly`; `Secure` en producción |
| Contraseñas | scrypt (N=16384) con sal; comparación en tiempo constante |
| Fuerza bruta y abuso | Rate limiting en login, registro, solicitudes, subidas, reportes y asistente |
| Archivos | Límite de 5 MB; tipo real por firma binaria (PDF, PNG, JPEG); contenido en tabla privada `evidence_blobs`; enlace firmado HMAC de 5 minutos atado al usuario; acceso auditado |
| Path traversal | `path.normalize` y comprobación de prefijo en estáticos |
| CORS | Sin cabeceras CORS: solo mismo origen |
| Secretos | Variables de entorno; `.env` ignorado; `URL_SIGNING_SECRET` obligatorio en producción |

## Asistente IA

- **Herramientas** (`modules/assistant/tools.js`): `search_experiences`, `get_experience_details`, `get_provider_public_profile`, `build_itinerary` y `create_contact_request`. Esta última **solo prepara** una acción pendiente: la solicitud se crea únicamente con `POST /api/assistant/confirm` desde la sesión del turista que la confirma.
- `get_current_availability` y `calculate_route` **no existen**: no hay disponibilidad en tiempo real ni geolocalización. El itinerario usa solo duraciones y un margen fijo declarado.
- **Con `OPENAI_API_KEY`:** bucle manual de *function calling* con el SDK oficial de OpenAI (`OPENAI_MODEL`, por defecto `gpt-4.1-mini`). Si la llamada falla, se responde en modo guiado con un aviso.
- **Sin clave:** modo guiado que interpreta palabras clave y usa las mismas consultas reales.
- **Validación de salida:** toda referencia `[exp:ID]` se valida contra fichas publicadas; las inexistentes se reemplazan por “(ficha no encontrada)”. Las fuentes se muestran bajo cada respuesta.
- El asistente no accede a documentos privados ni a datos de formalización: sus herramientas solo leen datos públicos.

## ADRs

- [ADR-001 PostgreSQL: Supabase en producción, PGlite en local](adr/001-postgres.md)
- [ADR-002 Autenticación propia con sesiones](adr/002-auth.md)
- [ADR-003 Evidencias privadas en la base de datos con URLs firmadas](adr/003-private-storage.md)
- [ADR-004 Asistente con OpenAI (opcional) y modo guiado](adr/004-assistant.md)
- [ADR-005 Sin geolocalización](adr/005-no-geolocation.md)
- [ADR-006 Estado de cumplimiento derivado por reglas versionadas](adr/006-derived-compliance.md)
