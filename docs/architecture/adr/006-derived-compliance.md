# ADR-006: Estado de cumplimiento derivado por reglas versionadas

**Estado:** aceptado · **Fecha:** 2026-12-11

**Decisión.** No existe un booleano “verificado”. Cada regla tiene versiones inmutables con nivel (obligatorio, condicional, recomendado, informativo), condición sobre el diagnóstico, actividad, fundamento, autoridad, tipo de evidencia, vigencia y **clasificación** (legal verificada, política interna, recomendación o pendiente de validación jurídica). La elegibilidad para publicar se calcula **por actividad**: requisitos generales más los de la actividad que exige la categoría de la experiencia. Los vencimientos, rechazos y cambios de regla con nueva revisión suspenden automáticamente las publicaciones afectadas.

**Consecuencias.** La lógica es auditable y está probada (`tests/eligibility.test.js`). Las reglas se configuran sin desplegar código. Con poca información se aplica un criterio conservador: si falta una respuesta o es “no estoy seguro”, el requisito aplica.
