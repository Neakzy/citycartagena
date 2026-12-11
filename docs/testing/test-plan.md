# Plan de pruebas

## Automatizadas (`npm test`)

Resultado de la última ejecución (11 de diciembre de 2026, Node 25.8.1, Windows, PostgreSQL vía PGlite): **28 pruebas, 28 aprobadas.**

| Archivo | Cobertura |
|---|---|
| `tests/eligibility.test.js` | Motor de requisitos (unitarias): un obligatorio pendiente bloquea; lo que no aplica no bloquea; recomendados e informativos no bloquean; “no estoy seguro” aplica y pide asesoría; sin respuesta aplica (criterio conservador); vencido, rechazado o en corrección bloquean; la habilitación es por actividad |
| `tests/api.test.js` | Flujo completo (registro → diagnóstico → evidencia → corrección → reenvío → aprobación → publicación → búsqueda → solicitud → reseña); el turista no ve documentos privados; enlace firmado atado al usuario, manipulado o sin sesión; el prestador no aprueba lo suyo ni con rol de revisor; el editor no cambia cumplimiento ni reglas; el revisor no modera; lo no aplicable no bloquea (artesanía); un requisito vencido suspende la publicación; un cambio de regla se versiona, se audita y exige nueva revisión; historial inmutable; marcar como verificada exige URL oficial; sin rutas ni tablas de pago y campos financieros descartados; una solicitud nunca es una reserva confirmada ni un pago; validaciones, JSON inválido, CSRF, origen ajeno, sesión expirada, archivo falso, tipo no coincidente, archivo grande o vacío, duplicados, transiciones inválidas, recursos ajenos |
| `tests/assistant.test.js` | Referencias inexistentes eliminadas; modo guiado cita solo fichas publicadas con su precio real; sin resultados lo dice; las herramientas no inventan ni exponen perfiles no públicos; no hay herramienta de pagos; no se crean solicitudes sin confirmación; otra persona no puede confirmar; cancelar no crea nada; una acción no se reutiliza |
| `tests/security.test.js` | Rate limiting en login y asistente; CSP, nosniff, DENY; sin CORS; sin stack traces; sin path traversal; base de datos no accesible |

## Manuales realizadas (navegador integrado, 11 de diciembre de 2026)

| Prueba | Resultado |
|---|---|
| Inicio, explorar, ficha (escritorio y móvil, ~460 px de ancho) | OK, sin errores de consola |
| Turista demo envía una solicitud desde el móvil | OK, estado “Solicitud enviada (sin confirmar)” y aviso de que no es una reserva |
| Registro de un prestador nuevo → perfil (gastronomía + náutica) → diagnóstico con “no estoy seguro” → ruta | OK: 7 obligatorios que bloquean, avisos de asesoría, 8 no aplicables listados |
| Declaración enviada → revisor abre un PDF por enlace firmado (200, `application/pdf`) → aprueba | OK |
| `prestador2` publica su experiencia | OK |
| Asistente en modo guiado con sugerencia | OK, cita una ficha real con su precio |

## Interfaz bilingüe (manual, 11 de diciembre de 2026)

Se recorrieron automáticamente en inglés las vistas públicas, de turista, de prestador, de revisor, de asesora y de editor, listando los textos que seguían en español. Quedan en español, a propósito, el contenido escrito por los prestadores (fichas, reseñas, contenido editorial demo), los nombres de barrios y las citas normativas.

## Pendientes

- **Con la clave de IA:** probar el modo LLM en vivo (no se probó en esta sesión porque no había `OPENAI_API_KEY`).
- **En el despliegue público:** abrir el enlace desde un teléfono real, recorrer el guion de demo y verificar cookies `Secure` sobre HTTPS.
- **Lectores de pantalla:** etiquetas, foco y `aria-live` están implementados, pero no se probaron con NVDA ni VoiceOver.

## Plantilla de validación con usuarios reales

> **Importante:** no registres validaciones que no ocurrieron. La competencia exige al menos una sesión con un usuario real.

| Campo | Registro |
|---|---|
| Fecha y lugar | |
| Tipo de usuario | Prestador (actividad, barrio) / Turista (nacional, extranjero) |
| Perfil (sin datos personales) | Ej.: “cocinera, 50 años, usa WhatsApp a diario, no ha usado plataformas web” |
| Consentimiento para participar | Sí / No |
| Tareas pedidas | 1) Registrarse como prestador y ver su ruta · 2) Encontrar una experiencia en La Boquilla y enviar una solicitud · 3) … |
| ¿Completó cada tarea? | Sí / Con ayuda / No |
| Tiempo aproximado | |
| Observaciones (lo que hizo y dijo) | |
| Problemas encontrados | |
| Citas textuales relevantes | |
| Cambios realizados por esta sesión | |
| Responsable de la sesión | |

Preguntas guía para prestadores: ¿Entiendes por qué se pide cada documento? ¿Qué te frenaría a subirlo? ¿Qué ganarías en tu día a día? ¿Publicarías tu precio así?

Preguntas guía para turistas: ¿Confías en esta experiencia? ¿Por qué? ¿Entiendes que no estás pagando ni reservando? ¿Qué información te falta?
