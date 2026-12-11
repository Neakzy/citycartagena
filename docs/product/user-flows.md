# Flujos de usuario

## 1. Prestador: de informal a publicado

1. **Registro** (`#/registro`), con la opción “Ofrezco una experiencia”. Acepta el tratamiento de datos de la cuenta y de formalización.
2. **Caracterización** (`#/prestador/perfil`): nombre, descripción, barrio, actividades, iniciativa comunitaria y, opcionalmente, WhatsApp y número de RNT.
3. **Diagnóstico** (`#/prestador/diagnostico`): preguntas adaptativas según las actividades (embarcación propia, umbral de ingresos en gastronomía, etc.). Siempre se puede responder “no estoy seguro/a”.
4. **Ruta** (`#/prestador/ruta`): requisitos aplicables ordenados (primero los que bloquean), con el porqué de cada uno, la evidencia esperada, la referencia normativa y su clasificación. Muestra por actividad si ya puede publicar y qué falta. Los requisitos que no aplican se listan aparte con el motivo.
5. **Evidencias**: carga de PDF, JPG o PNG (≤ 5 MB) o declaración. El estado pasa a “Enviado · en revisión”.
6. **Revisión humana** (`#/revision`): el revisor aprueba, pide corrección o rechaza con un motivo. El prestador recibe un aviso y ve la observación.
7. **Habilitación interna**: cuando se aprueban todos los obligatorios aplicables, el estado pasa a “Habilitado internamente para publicar”.
8. **Experiencias** (`#/prestador/experiencias`): crea la ficha con todos los campos de transparencia y la **publica**. El servidor lo bloquea si la categoría exige una actividad sin requisitos completos.
9. **Solicitudes**: recibe avisos, conversa, acepta o rechaza, y marca “experiencia realizada”.
10. **Reseñas**: responde públicamente o reporta a moderación.

Si un requisito **vence**, es **rechazado** o una **regla cambia con nueva revisión**, las experiencias afectadas se suspenden solas y el prestador recibe un aviso.

## 2. Turista: descubrir, contactar, reseñar

1. **Inicio** → búsqueda libre, experiencias comunitarias, barrios.
2. **Explorar** (`#/explorar`): filtros por texto, categoría, zona, precio máximo, duración, valoración y solo comunitarias. Ordenes: relevancia (explicada), novedades, mejor valoradas (con número de reseñas) o precio.
3. **Ficha**: precio informativo y su unidad, costos adicionales, incluye/no incluye, duración, punto de encuentro, idiomas, requisitos, cancelación, disponibilidad informativa, prestador responsable y requisitos revisados (con la aclaración de que no es una certificación oficial).
4. **Contacto**: WhatsApp (si el prestador lo publicó) o **solicitud no pagada** con consentimiento explícito.
5. **Seguimiento** (`#/mi-cuenta`, `#/solicitud/:id`): estado, conversación y cancelación.
6. **Reseña**: solo cuando el prestador marcó la experiencia como realizada y el turista lo confirmó.

## 3. Asistente (`#/asistente`)

El turista escribe sus preferencias. El asistente responde con fichas reales enlazadas y fuentes, explica por qué recomienda cada opción y arma un itinerario orientativo por zona. Para contactar a un prestador, prepara la solicitud y muestra la tarjeta **“Confirmar envío”**: solo al confirmar se crea la solicitud.

## 4. Equipo

- **Revisor:** cola → detalle (regla vigente, historial, archivo por enlace temporal) → decisión con motivo.
- **Asesora:** lista de prestadores con avance, bloqueos y dudas (“no estoy seguro”) → orientación.
- **Editor:** lugares, rutas y novedades (el Gran Malecón del Mar como punto de interés, sin negocios asociados).
- **Moderador:** reportes → mantener u ocultar con motivo.
- **Admin:** métricas, reglas versionadas, roles, suspensiones, auditoría y solicitudes de derechos de datos.
