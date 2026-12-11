# ADR-004: Asistente con OpenAI (opcional) y modo guiado

**Estado:** aceptado · **Fecha:** 2026-12-11

**Decisión.** Las herramientas del backend son la única fuente de datos del asistente. Con `OPENAI_API_KEY`, un modelo de OpenAI (`OPENAI_MODEL`, por defecto `gpt-4.1-mini`) orquesta las herramientas con *function calling* de Chat Completions, en un bucle manual que permite la confirmación humana. Sin la clave, o si el servicio falla, un modo guiado basado en palabras clave usa las mismas consultas. La creación de solicitudes exige confirmación explícita en la interfaz.

**Consecuencias.** La demo funciona sin credenciales. Las respuestas se validan después de generarse: toda referencia `[exp:ID]` debe existir y estar publicada. El modo guiado entiende menos lenguaje natural, y así se declara en la interfaz.
