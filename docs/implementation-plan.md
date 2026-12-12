# Plan de implementación

*Actualizado: 11 de diciembre de 2026.*

## 1. Estado inicial (Fase 0)

- El repositorio estaba **vacío**: solo había una configuración de FTP del editor, que el equipo retiró. No había stack, código, migraciones ni documentos.
- Documentos del reto disponibles fuera del repo (PDF): Reto 1 “Turismo con sello local”, entregables de ByteArena (cierre: **sábado 12 de diciembre, 11:00 a. m.**, por confirmar en el portal oficial), Plan Regional de Competitividad 2025–2040 y Plan de Desarrollo Distrital 2024–2027.
- No había textos normativos en el repositorio. Sin verificación web en esta sesión, todas las referencias legales quedan **pendientes de validación jurídica**.
- **Decisión del equipo:** se elimina la geolocalización (sin mapas, sin PostGIS, sin `calculate_route`).

## 2. Arquitectura elegida

Monolito modular en Node.js con frontend HTML/CSS/JS sin framework. Ver [overview](architecture/overview.md) y los ADR.

| Pedido en el brief | Decisión | Motivo |
|---|---|---|
| PostgreSQL + Supabase | PostgreSQL: Supabase en producción, PGlite (Postgres embebido) en local y pruebas | Datos persistentes en la nube; pruebas sin servicios externos (ADR-001) |
| Supabase Auth | Sesiones propias con cookie HttpOnly + CSRF + scrypt | Sin dependencias; control de acceso en backend (ADR-002) |
| Supabase Storage privado | Tabla privada `evidence_blobs` + URLs firmadas temporales | Persiste con la base; sin otra API key (ADR-003) |
| PostGIS / mapas | **Eliminado** | Decisión del equipo; el descubrimiento es por zona |
| IA con tool calling | OpenAI (SDK oficial, *function calling*) + modo guiado sin clave | Decisión del equipo; la demo funciona sin credenciales (ADR-004) |

## 3. Brechas frente al producto y estado

| Área | Estado |
|---|---|
| Registro, roles, cambio de modo turista/prestador | Hecho |
| Caracterización y diagnóstico adaptativo | Hecho |
| Motor de requisitos versionado | Hecho (reglas iniciales **pendientes de validación jurídica**) |
| Evidencias privadas, revisión humana, historial inmutable | Hecho |
| Bloqueo y suspensión automáticos de la publicación | Hecho |
| Catálogo, búsqueda, filtros, ranking explicable | Hecho |
| Contenido editorial (Gran Malecón como punto de interés) | Hecho |
| Solicitudes no pagadas con estados y conversación | Hecho |
| Reseñas verificadas, respuesta, reportes, moderación | Hecho |
| Asistente con herramientas y confirmación explícita | Hecho (IA real solo si se configura la clave) |
| Métricas de contribución | Hecho |
| Derechos del titular (Ley 1581) | Formulario de solicitudes; la atención es manual |
| Notificaciones externas (correo/WhatsApp) | No implementado (solo dentro de la app) |
| Validación con un usuario real | **Pendiente del equipo** (plantilla lista) |
| Despliegue público | Configurado (`render.yaml`); **pendiente de ejecutar** |

## 4. Riesgos

**Legales:** quién está obligado al RNT (sobre todo gastronomía y recreación); requisitos de guianza; requisitos marítimos (DIMAR) para actividades náuticas; obligaciones de plataformas digitales (Ley 2068 de 2020, arts. 38–39, según el brief); Ley 1581 (política, autorizaciones, atención de derechos); Estatuto del Consumidor (información de precios). Mitigación: reglas configurables y marcadas como pendientes, criterio conservador (si hay duda, el requisito aplica y se pide asesoría) y textos que nunca presentan la revisión como certificación.

**Técnicos:** rate limiting en memoria (una instancia); el plan gratuito de Supabase pausa proyectos inactivos; dependencia de la clave del LLM (mitigado con el modo guiado).

**De demo:** las cuentas demo son públicas, así que cualquiera puede aprobar evidencias de datos demo con la cuenta revisora. Antes de la presentación se puede reiniciar la demo con `npm run seed -- --yes`.

## 5. Plan priorizado (ejecutado)

1. Esquema, migraciones y seed demo.
2. Auth, roles, CSRF y rate limiting.
3. Motor de requisitos, diagnóstico, ruta, evidencias, revisión y suspensión.
4. Experiencias, catálogo, ranking y editorial.
5. Solicitudes, reseñas y moderación.
6. Asistente.
7. Pruebas automatizadas y prueba manual en navegador (escritorio y móvil).
8. Documentación y configuración de despliegue.

## 6. Próximos pasos

1. Desplegar y probar el enlace público.
2. Hacer la sesión de validación con al menos un prestador o turista real y registrarla (plantilla en `testing/test-plan.md`).
3. Revisión jurídica de la matriz legal; actualizar reglas a `legal_verified` con URL oficial.
4. Migrar las evidencias a Supabase Storage (bucket privado) si crece el volumen.
5. Notificaciones por correo o WhatsApp con plantillas aprobadas por el prestador.
6. Traducción de contenidos de prestadores (hoy se muestran en su idioma original).

## 7. Alineación con los planes (verificada en los documentos)

| Documento | Programa o eje | Meta o diagnóstico | Cómo contribuye CartagenaConecta (sin afirmar que cumple la meta) |
|---|---|---|---|
| Plan de Desarrollo Distrital 2024–2027 | 6.5.2 Turismo Sostenible e Incluyente con las Comunidades | Fortalecer la cadena de prestadores "fomentando la transición hacia la formalidad"; crear 8 rutas comunitarias; crear un Portal Único de Información Turística sobre la Oferta; implementar una tecnología de destino turístico inteligente | Acompaña la formalización (diagnóstico, ruta, revisión). Es un catálogo verificable de oferta local con experiencias comunitarias. Mide la distribución territorial |
| Plan de Desarrollo Distrital 2024–2027 | 6.5.1 Seguridad, Vigilancia y Control para un Turismo Responsable | Control y prevención de prestadores; información y orientación al turista | Muestra al turista el responsable del servicio, los requisitos revisados, los precios y las condiciones |
| Plan Regional de Competitividad 2025–2040 | Eje 5 Turismo | Turismo concentrado en Cartagena, necesidad de "descentralizar los beneficios hacia áreas periféricas", débil integración de las comunidades, adopción tecnológica limitada, falta de bilingüismo | Ranking con impulso territorial explicable; interfaz en español e inglés; métricas de visitas fuera de las zonas tradicionales |

## 8. Supuestos

- La fecha de cierre debe confirmarse en el portal oficial.
- No hay modelo de ingresos acordado. Hipótesis futuras para el pitch, no implementadas: alianzas institucionales, patrocinios transparentes y formación financiada por terceros.
