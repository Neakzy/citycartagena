# Matriz de requisitos legales y de política

> **Aviso.** Este documento NO es un concepto jurídico ni una certificación de cumplimiento. Registra qué se leyó en fuente oficial y qué queda pendiente. La interpretación final debe hacerla un abogado colombiano con experiencia en derecho turístico.

## 1. Registro de verificación en fuentes oficiales (consulta: 11 de diciembre de 2026)

| Norma | Artículos leídos | URL oficial consultada | Conclusión para la plataforma |
|---|---|---|---|
| Ley 300 de 1996 (texto compilado, normograma DIAN) | 61 (mod. DL 2106/2019), 62 (mod. DL 2106/2019), 71, 77, 94 (mod. Ley 2068/2020 art. 23) | https://normograma.dian.gov.co/dian/compilacion/docs/ley_0300_1996.htm | El RNT es requisito previo y obligatorio para operar, con actualización anual (art. 61). Lista de prestadores en el art. 62: alojamiento y viviendas turísticas, agencias, guías, gastronomía y bares *turísticos* (los define MinCIT), transporte terrestre turístico, entre otros. Ser guía exige inscripción en el RNT y tarjeta otorgada por MinCIT (art. 94). Se debe ajustar la publicidad a los servicios y precios (art. 77 num. 3), y se sanciona la publicidad engañosa y operar sin registro (art. 71). |
| Ley 2068 de 2020 (normograma DIAN) | 3 nums. 7, 8 y 9; 23; 28; 36; 37; 38; 39 | https://normograma.dian.gov.co/dian/compilacion/docs/ley_2068_2020.htm | Define la plataforma electrónica o digital de servicios turísticos (art. 3 num. 8) y sus obligaciones (art. 38): RNT propio, interoperar con el RNT, espacio visible para el número de RNT del prestador, campos de condiciones y cancelación, no publicar o retirar ofertas sin RNT activo, atención de PQR y contribución parafiscal. El operador responde por publicidad engañosa si permite prestadores sin RNT (art. 39). Turismo de aventura y deportes náuticos aparecen como aportantes de la contribución parafiscal (art. 37 num. 2.2). |
| Decreto 1836 de 2021 (modifica el Decreto 1074 de 2015), PDF oficial de MinCIT | 2.2.4.1.1.8, 2.2.4.1.1.11, 2.2.4.1.1.12, 2.2.4.1.1.13, 2.2.4.1.2.2, 2.2.4.1.2.7, 2.2.4.1.2.13, 2.2.4.1.3.1, 2.2.4.1.3.2 | https://www.mincit.gov.co/getattachment/47dffac9-64fe-47bd-81d2-10aabc0a21cd/Decreto-1836-del-24-de-diciembre-de-2021.aspx | Lista vigente de prestadores obligados (art. 2.2.4.1.1.13). Para **restaurantes y bares, la inscripción es VOLUNTARIA** (num. 15). Las plataformas digitales están obligadas (num. 14). El RNT se renueva **entre el 1 de enero y el 31 de marzo**; si no, se suspende automáticamente. El prestador debe incluir su número de RNT en su publicidad y en la plataforma donde oferte (art. 2.2.4.1.1.11). Las cámaras de comercio solo inscriben guías con tarjeta (art. 2.2.4.1.2.7). |
| Ley 1480 de 2011, Estatuto del Consumidor (normograma DIAN) | 23, 26, 30 | https://normograma.dian.gov.co/dian/compilacion/docs/ley_1480_2011.htm | Información clara, veraz, suficiente y oportuna (art. 23). Precio en pesos colombianos con todos los impuestos (art. 26). Publicidad engañosa prohibida (art. 30). |
| Ley 1581 de 2012, protección de datos (normograma DIAN) | 8, 9, 12 | https://normograma.dian.gov.co/dian/compilacion/docs/ley_1581_2012.htm | Autorización previa e informada (art. 9), deber de informar la finalidad (art. 12) y derechos del titular (art. 8). La app pide consentimientos por finalidad y tiene un canal de derechos. |
| DIMAR — transporte marítimo de pasajeros en Cartagena | — | https://dimar.mil.co/sites/default/files/informes/PDFAresolucion_transporte_cartagena_final_0.pdf | **No verificable:** el documento es un **proyecto** de resolución de 2015 ("XXXX-2015"), no una norma expedida. Los requisitos náuticos siguen pendientes de validación. |

No se pudo consultar el Gestor Normativo de Función Pública (error de certificado TLS del sitio). Se usaron el normograma de la DIAN y el PDF oficial de MinCIT.

## 1.1 Decisión de producto del 11 de diciembre de 2026 y su riesgo jurídico

El equipo decidió que **cualquier vendedor pueda aparecer y vender sin documentos**, porque la informalidad existe y la plataforma busca acompañarla hacia la formalización con un sistema de niveles y puntaje (ver README). En consecuencia, **los requisitos ya no bloquean la publicación**: solo determinan el puntaje y el nivel (Registrado, Verificado, En camino, Formalizado).

Esto choca con lo que se leyó en fuente oficial, **si** CartagenaConecta se considera una "plataforma electrónica o digital de servicios turísticos":
- Ley 2068 de 2020, art. 38 num. 4: la plataforma debe "no publicar o retirar" las ofertas de prestadores sin inscripción activa y vigente en el RNT.
- Ley 2068 de 2020, art. 39: el operador responde ante el consumidor por publicidad engañosa si lo permite.
- Ley 300 de 1996, art. 61: el RNT es requisito previo y obligatorio para operar los prestadores de servicios turísticos de la lista del art. 62 (alojamiento, agencias, guías, transporte turístico, entre otros).

Mitigaciones ya implementadas: el nivel "Registrado" se muestra con la leyenda "aún sin verificar su identidad: confirma precios y condiciones directamente con él"; los niveles nunca se presentan como certificación del Estado; "Formalizado" exige los requisitos obligatorios de la actividad; la plataforma no cobra, no recauda pagos ni cobra comisión; y la suspensión administrativa retira a un vendedor del catálogo y del QR.

**Pendiente para un abogado:** (1) si el modelo encaja en la definición de plataforma del art. 3 num. 8 (la definición habla de intermediarios que cobran comisión y de permitir reservar o pagar; el prototipo no cobra ni reserva); (2) qué categorías de vendedores están realmente obligadas al RNT (la lista del art. 62 no incluye, por ejemplo, artesanías ni ventas de comida en la calle); (3) si conviene limitar o etiquetar de otra forma a los prestadores de la lista del RNT que operen sin registro (guías, alojamiento, agencias, transporte), por ejemplo permitir su carnet pero no promoverlos en el catálogo.

**Datos personales (Ley 1581):** la foto y el nombre del negocio son públicos con consentimiento expreso al registrarse. La imagen del documento de identidad se borra automáticamente al registrar la decisión del revisor; solo queda el resultado y la bitácora. El celular nunca se muestra públicamente. Pendiente de validación jurídica si el tratamiento de la foto (dato personal) exige condiciones adicionales.

## 2. Clasificación usada en el motor

| Clasificación | Significado | Reglas |
|---|---|---|
| 1. Obligación legal verificada (`legal_verified`) | Texto leído en fuente oficial, con URL y fecha | GUIA-TARJETA, GUIA-RNT, ALOJ-RNT, AGEN-RNT, GAST-RNT (voluntario), GEN-DATOS |
| 2. Política interna (`internal_policy`) | Decisión de la plataforma; puede tener fundamento legal verificado | GEN-IDENT, GEN-TRANSPARENCIA (fundamento verificado: Ley 1480 y Ley 300), NAUT-OPERADOR, ART-INFO |
| 3. Recomendación de diseño (`design_recommendation`) | Buena práctica; no bloquea | RECR-SEGURIDAD |
| 4. Pendiente de validación (`pending_legal_validation`) | No verificado; se aplica con criterio conservador | GEN-RUT, GEN-MERCANTIL, NAUT-RNT, NAUT-EMBARCACION, NAUT-TRIPULACION, NAUT-SEGURIDAD, GAST-MANIPULACION, GAST-SANITARIO, RECR-RNT |

## 3. Matriz por requisito

| Código | Actividad | Fundamento | Evidencia | Autoridad | Verificado | Efecto en la plataforma |
|---|---|---|---|---|---|---|
| GEN-IDENT | Todas | Política interna | Documento de identidad o certificado de existencia | Plataforma | n/a | Obligatorio, bloquea |
| GEN-TRANSPARENCIA | Todas | Ley 1480 arts. 23, 26, 30; Ley 300 art. 77 num. 3 | Declaración | Plataforma | ✅ 2026-12-11 (fundamento) | Obligatorio, bloquea |
| GEN-RUT | Todas | Decreto 1074 art. 2.2.4.1.1.8 par. 1 (identificación ante el RNT); obligación tributaria general pendiente | RUT | DIAN | Parcial | Recomendado |
| GEN-MERCANTIL | Si opera como negocio | Código de Comercio (pendiente); excepción para guías y alojamientos no comerciantes (Decreto 1074 art. 2.2.4.1.1.8) | Matrícula | Cámara de Comercio | Parcial | Condicional, no bloquea |
| GEN-DATOS | Todas | Ley 1581 arts. 8, 9, 12 | — | SIC | ✅ | Informativo |
| GUIA-TARJETA | Guianza | Ley 300 art. 94 (mod. Ley 2068 art. 23); Decreto 1074 art. 2.2.4.1.2.7 | Tarjeta profesional | MinCIT | ✅ | Obligatorio, bloquea |
| GUIA-RNT | Guianza | Ley 300 arts. 61, 62 num. 4; Decreto 1074 arts. 2.2.4.1.1.13 num. 4, 2.2.4.1.3.1 | Certificado RNT | MinCIT / cámaras de comercio | ✅ | Obligatorio, bloquea; vence el 31 de marzo siguiente |
| ALOJ-RNT | Alojamiento | Decreto 1074 art. 2.2.4.1.1.13 num. 1 | Certificado RNT | MinCIT / cámaras | ✅ | Obligatorio, bloquea; vence el 31 de marzo |
| AGEN-RNT | Agencias | Decreto 1074 art. 2.2.4.1.1.13 num. 2 | Certificado RNT | MinCIT / cámaras | ✅ | Obligatorio, bloquea; vence el 31 de marzo |
| NAUT-RNT | Náutica | Decreto 1074 art. 2.2.4.1.1.13 nums. 2 y 17 (aplicación pendiente) | Certificado RNT o concepto | MinCIT | ❌ Pendiente | Obligatorio (conservador), bloquea |
| NAUT-EMBARCACION | Náutica, embarcación propia | DIMAR (solo un proyecto de 2015) | Documentos de la embarcación | DIMAR | ❌ | Condicional, bloquea |
| NAUT-OPERADOR | Náutica, embarcación ajena | Política interna | Acuerdo con el operador | Plataforma | n/a | Condicional, bloquea |
| NAUT-TRIPULACION | Náutica | DIMAR (pendiente) | Licencia | DIMAR | ❌ | Obligatorio, bloquea |
| NAUT-SEGURIDAD | Náutica | DIMAR (pendiente) | Declaración | DIMAR | ❌ | Recomendado |
| **GAST-RNT** | Gastronomía | **Decreto 1074 art. 2.2.4.1.1.13 num. 15: inscripción voluntaria** | Certificado RNT (si lo tiene) | MinCIT | ✅ | **Recomendado, NO bloquea** (corregido: antes era condicional y bloqueaba) |
| GAST-MANIPULACION | Gastronomía | Normativa sanitaria (pendiente) | Certificado de curso | Autoridad sanitaria | ❌ | Obligatorio (conservador), bloquea |
| GAST-SANITARIO | Gastronomía | Normativa sanitaria (pendiente) | Concepto sanitario | Autoridad sanitaria | ❌ | Recomendado |
| RECR-RNT | Recreativa, si opera como negocio | Decreto 1074 art. 2.2.4.1.1.13 nums. 2, 13, 17 (aplicación pendiente) | Certificado RNT o concepto | MinCIT | ❌ | Condicional, bloquea |
| RECR-SEGURIDAD | Recreativa | Recomendación | Declaración | Plataforma | n/a | Recomendado |
| ART-INFO | Artesanía | No figura en la lista del art. 2.2.4.1.1.13 | — | Plataforma | ✅ (lista leída) | Informativo |

## 4. Obligaciones de la propia plataforma

**Pregunta abierta para el abogado:** ¿CartagenaConecta es una "plataforma electrónica o digital de servicios turísticos" en el sentido del art. 3 num. 8 de la Ley 2068? La definición habla de plataformas que permiten buscar, contactar, reservar y/o pagar, cuyos intermediarios "cobran una comisión, remuneración o tarifa de uso". También excluye a quienes solo prestan servicios de publicidad o difunden contenidos sin un modelo de negocio de intermediación. CartagenaConecta no cobra comisiones, no procesa pagos ni confirma reservas. Si **sí** encaja, la plataforma debería inscribirse en el RNT (Decreto 1074 art. 2.2.4.1.1.13 num. 14) y cumplir el art. 38.

Aun sin resolver esa pregunta, el prototipo **ya adopta voluntariamente** las obligaciones del art. 38 que puede cumplir:

| Art. 38 Ley 2068 | Estado en el prototipo |
|---|---|
| Num. 1: RNT propio de la plataforma | ❌ No aplica al prototipo; decidir según la pregunta abierta |
| Num. 2: interoperar con el RNT y dar un espacio visible para el número de RNT del prestador | Parcial: hay campo de RNT, que se muestra solo cuando la evidencia fue aprobada. No hay interoperabilidad técnica con el RNT (requiere convenio con MinCIT y las cámaras de comercio) |
| Num. 3: campos de servicios, condiciones y cancelación | ✅ Campos obligatorios en cada ficha |
| Num. 4: no publicar o retirar ofertas sin RNT activo | ✅ Para las categorías donde el RNT es obligatorio: bloqueo de publicación y suspensión automática al vencer (31 de marzo) |
| Num. 5–6: entregar información a MinCIT o a las autoridades | Parcial: métricas agregadas y bitácora; no hay un canal formal |
| Num. 7: atención de PQR | Parcial: formulario de derechos de datos (incluye quejas) y reportes de reseñas |
| Num. 8: contribución parafiscal | n/a mientras no haya ingresos ni comisiones |

## 5. Cómo actualizar una regla tras la validación jurídica

1. Entrar como admin → **Admin → Reglas** → editar la regla.
2. Escribir la referencia exacta y la **URL oficial consultada**, y marcarla como "Obligación legal verificada". El sistema rechaza esa clasificación si no hay URL.
3. Indicar el motivo, por ejemplo: "Validado por [abogado] el [fecha] en [fuente]".
4. Si cambia lo que se exige, marcar "Exigir nueva revisión". Todo queda versionado y auditado.
