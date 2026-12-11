# Matriz de requisitos legales y de política

> **Aviso.** Este documento NO es un concepto jurídico ni una certificación de cumplimiento. En esta sesión de desarrollo **no se verificó ninguna norma en fuente oficial**: no se consultaron SUIN-Juriscol, Función Pública, MinCIT, el portal del RNT ni la DIMAR. Por eso **ninguna regla** está clasificada como “obligación legal verificada”. Las referencias normativas indican **dónde verificar**, no conclusiones. La interpretación final debe hacerla un abogado colombiano con experiencia en derecho turístico.

## Clasificación usada en el motor

| Clasificación | Significado | Reglas |
|---|---|---|
| 1. Obligación legal verificada en fuente oficial (`legal_verified`) | Norma vigente consultada, con URL oficial y fecha | **Ninguna todavía.** El sistema exige URL oficial para usar esta clasificación |
| 2. Política interna de la plataforma (`internal_policy`) | Decisión de la plataforma para dar confianza; no es una obligación legal | GEN-IDENT, GEN-TRANSPARENCIA, NAUT-OPERADOR, ART-INFO |
| 3. Recomendación de diseño (`design_recommendation`) | Buena práctica; no bloquea | RECR-SEGURIDAD |
| 4. Supuesto pendiente de validación (`pending_legal_validation`) | Probable obligación legal no verificada; se aplica con criterio conservador | El resto |

## Matriz

Columnas: requisito · actividad · referencia para verificar · artículo · evidencia · responsable o autoridad · fecha de verificación · estado jurídico · efecto en la plataforma.

| Código | Requisito | Actividad | Referencia a verificar | Artículo | Evidencia | Autoridad / responsable | Verificado | Estado jurídico | Efecto |
|---|---|---|---|---|---|---|---|---|---|
| GEN-IDENT | Identificación del responsable | Todas | — | — | Documento de identidad o certificado de existencia | Plataforma | n/a | Política interna | Obligatorio, bloquea |
| GEN-TRANSPARENCIA | Compromiso de transparencia de precios y condiciones | Todas | Ley 1480 de 2011 (deber de información) | Por identificar | Declaración | Plataforma | No | Política interna con referencia pendiente | Obligatorio, bloquea |
| GEN-RUT | RUT | Todas | Estatuto Tributario / DIAN | Por identificar | Copia del RUT | DIAN | No | Pendiente | Recomendado |
| GEN-MERCANTIL | Matrícula mercantil | Todas (si opera como negocio o no está seguro) | Código de Comercio | Por identificar | Certificado de matrícula | Cámara de Comercio | No | Pendiente | Condicional, no bloquea |
| GEN-DATOS | Tratamiento de datos de clientes | Todas | Ley 1581 de 2012 y reglamentación | Por identificar | — | SIC | No | Pendiente | Informativo |
| GUIA-TARJETA | Tarjeta profesional de guía de turismo | Guianza | Ley 300 de 1996 y normas reglamentarias | Art. 94 (a validar) | Tarjeta vigente | Consejo Profesional de Guías de Turismo / MinCIT (a validar) | No | Pendiente | Obligatorio, bloquea |
| GUIA-RNT | RNT vigente | Guianza | Ley 300 de 1996 y modificaciones (Ley 1101 de 2006, Ley 2068 de 2020) | Arts. 61–62 Ley 300 (a validar) | Certificado o consulta RNT | MinCIT / Cámaras de Comercio (a validar) | No | Pendiente | Obligatorio, bloquea; vigencia 365 días (supuesto) |
| ALOJ-RNT | RNT vigente | Alojamiento | Ley 300 de 1996 y modificaciones | Por identificar | Certificado RNT | MinCIT (a validar) | No | Pendiente | Obligatorio, bloquea |
| AGEN-RNT | RNT vigente | Agencia/operador | Ley 300 de 1996 y modificaciones | Por identificar | Certificado RNT | MinCIT (a validar) | No | Pendiente | Obligatorio, bloquea |
| NAUT-RNT | RNT del operador | Náutica | Ley 300 de 1996 y modificaciones | Por identificar | Certificado RNT | MinCIT (a validar) | No | Pendiente | Obligatorio, bloquea |
| NAUT-EMBARCACION | Documentos de la embarcación | Náutica (embarcación propia o no está seguro) | Normativa marítima DIMAR | Por identificar | Matrícula y permisos | DIMAR – Capitanía de Puerto de Cartagena (a validar) | No | Pendiente | Condicional, bloquea |
| NAUT-OPERADOR | Acuerdo con el operador de la embarcación | Náutica (embarcación ajena) | — | — | Acuerdo + documentos del operador | Plataforma | n/a | Política interna | Condicional, bloquea |
| NAUT-TRIPULACION | Licencia de quien conduce | Náutica | Normativa marítima DIMAR | Por identificar | Licencia o título vigente | DIMAR (a validar) | No | Pendiente | Obligatorio, bloquea |
| NAUT-SEGURIDAD | Equipos y protocolo de seguridad | Náutica | Normativa marítima DIMAR | Por identificar | Declaración | DIMAR (a validar) | No | Pendiente (podría ser obligatorio) | Recomendado |
| GAST-RNT | RNT si supera el umbral | Gastronomía (si supera el umbral o no está seguro) | Ley 300 de 1996 y modificaciones (umbral de ingresos) | Por identificar | Certificado RNT o concepto de que no aplica | MinCIT (a validar) | No | Pendiente | Condicional, bloquea |
| GAST-MANIPULACION | Formación en manipulación de alimentos | Gastronomía | Normativa sanitaria de alimentos (MinSalud/INVIMA) | Por identificar | Certificado del curso | Autoridad sanitaria distrital (a validar) | No | Pendiente | Obligatorio, bloquea |
| GAST-SANITARIO | Condiciones sanitarias del lugar | Gastronomía | Normativa sanitaria | Por identificar | Concepto sanitario | Autoridad sanitaria distrital (a validar) | No | Pendiente (podría ser obligatorio) | Recomendado |
| RECR-RNT | RNT según clasificación | Recreativa (si opera como negocio) | Ley 300 de 1996 y modificaciones | Por identificar | Certificado RNT o concepto | MinCIT (a validar) | No | Pendiente | Condicional, bloquea |
| RECR-SEGURIDAD | Requisitos físicos y de seguridad informados | Recreativa | — | — | Declaración | Plataforma | n/a | Recomendación | Recomendado |
| ART-INFO | Sin requisito registral adicional en la plataforma | Artesanía | — | — | — | Plataforma | n/a | Política interna | Informativo |

## Obligaciones de la propia plataforma (pendientes de validación)

| Tema | Referencia a verificar | Qué hace hoy el prototipo | Pendiente |
|---|---|---|---|
| Plataformas digitales de servicios turísticos | Ley 2068 de 2020, arts. 38 y 39 (según el brief) | Publica solo prestadores con requisitos revisados; muestra el RNT informado solo si su evidencia fue aprobada; no intermedia pagos | Verificar el texto vigente y las obligaciones concretas (p. ej., exigir y mostrar el RNT, deberes de información, reportes) |
| Protección de datos | Ley 1581 de 2012 y reglamentación | Consentimiento por finalidad, minimización, documentos privados, canal de derechos, auditoría | Política formal, registro de bases de datos si aplica, procedimiento y plazos de respuesta |
| Protección al consumidor | Ley 1480 de 2011 | Precio informativo y unidad, incluye/no incluye, costos adicionales, condiciones, responsable visible; sin precios “oficiales” ni “justos” | Confirmar los deberes de información aplicables a la plataforma frente a los prestadores |
| RNT de la plataforma | Normativa RNT | No se asume ninguna obligación | Determinar si la plataforma debe inscribirse en alguna categoría |

## Cómo actualizar una regla tras la validación jurídica

1. Entrar como admin → **Admin → Reglas** → editar la regla.
2. Escribir la referencia exacta y la **URL oficial consultada**, y marcarla como “Obligación legal verificada”. El sistema rechaza esta clasificación si no hay URL.
3. Indicar el motivo, por ejemplo: “Validado por [abogado] el [fecha] en [fuente]”.
4. Si cambia lo que se exige, marcar “Exigir nueva revisión”. Las evidencias aprobadas pasan a revisión y las publicaciones afectadas se suspenden hasta resolverlo. Todo queda versionado y auditado.

Registro de verificaciones (completar):

| Fecha | Norma | Artículo | URL oficial | Conclusión | Responsable |
|---|---|---|---|---|---|
| | | | | | |
