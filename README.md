# CartagenaConecta

**Plataforma de formalización, confianza y descubrimiento turístico local para Cartagena de Indias.**
Prototipo funcional del **Reto 1 “Turismo con sello local: turismo inclusivo y formal”** (Secretaría de Turismo, Alcaldía Mayor de Cartagena de Indias).

> ¿Cómo podríamos ayudar a los prestadores turísticos locales, en su mayoría informales, a formalizarse, ganarse la confianza del turista y vender más a precios justos en Cartagena, incluido el Gran Malecón del Mar?

**Enlace público:** https://cartagenaconecta.onrender.com *(plan gratuito: si estuvo inactivo, la primera carga tarda hasta un minuto)*

## Índice

1. [En una frase](#en-una-frase)
2. [Acceso para el jurado](#acceso-para-el-jurado) (cuentas y contraseñas)
3. [Qué puede hacer cada persona](#qué-puede-hacer-cada-persona)
4. [La escalera de confianza](#la-escalera-de-confianza)
5. [Reglas que no se negocian](#reglas-que-no-se-negocian)
6. [Recorrido sugerido para evaluar](#recorrido-sugerido-para-evaluar-10-minutos)
7. [Instalación, variables, pruebas y despliegue](#requisitos)

## En una frase

El vendedor informal **aparece y vende sin documentos** (solo celular, qué vende y un precio). A cambio, la plataforma le da razones para querer formalizarse: puntaje, niveles, un carnet con QR que genera confianza y más visibilidad. El turista ve precios claros, formas de pago y quién lo respalda, y nunca paga dentro de la plataforma.

## Acceso para el jurado

Todo el contenido de estas cuentas es **ficticio** y las aprobaciones de requisitos son **simuladas**. Se entra en **Entrar** (arriba a la derecha) con correo y contraseña.

**Contraseña de todas las cuentas de prueba:** `oGaW5z3f6nKZ_2V0`

| Rol | Correo | Qué mirar con esta cuenta |
|---|---|---|
| Turista | `turista@demo.local` | Explorar, filtrar, solicitar, reseñar, asistente |
| Prestadora (Rosa) | `prestador@demo.local` | Panel con ofertas publicadas, carnet, solicitudes y reseñas |
| Prestador (Julio) | `prestador2@demo.local` | Prestador habilitado que aún no publica: publicar su primera oferta |
| Revisor documental | `revisor@demo.local` | Cola de evidencias: aprobar o pedir correcciones |
| Asesora de formalización | `asesor@demo.local` | Orientar a prestadores y dejar notas |
| Editor de contenidos | `editor@demo.local` | Lugares, eventos y noticias |
| Moderador | `moderador@demo.local` | Reseñas y carnets reportados |
| Administrador | *se entrega por separado* | Reglas, roles, publicaciones, auditoría, privacidad |

> La cuenta de **administrador** controla datos reales de la base de producción, por eso su correo y contraseña **no se publican en este repositorio**. El equipo los entrega al jurado por el canal privado de la competencia.

**Vendedor nuevo (sin cuenta de correo):** en la portada elige **Soy vendedor** (o `#/vender`), escribe un celular y recibe un código por SMS. Esa es la ruta real de un vendedor informal; no usa contraseña.

## Qué puede hacer cada persona

### Turista

- **Bienvenida:** la primera vez pregunta si eres turista o vendedor. Se puede cambiar de rol desde la portada.
- **Portada** con barrios, **destacados** en un deslizador (del momento, nuevos, mejor reseñados) y garantías de confianza.
- **Explorar** ofertas filtrando por barrio, categoría, precio, duración, nivel del vendedor (por ejemplo solo verificados) y **forma de pago aceptada** (efectivo, transferencia, datáfono). El orden es explicable y no se paga por subir.
- **Ficha de la oferta:** precio informativo y unidad, qué incluye y qué no, costos adicionales, condiciones, **formas de pago**, foto subida por el propio vendedor, y el prestador responsable con los requisitos que revisó la plataforma.
- **Descubre:** lugares, eventos y noticias de los barrios, escritos por editores.
- **Escanear el carnet QR** de un vendedor (sin iniciar sesión): ve nivel, lo que se revisó, lista de precios y puede **reportarlo**. Nunca se muestran documentos ni celular.
- **Solicitud de información o reserva sin pago:** se envía al prestador, que acepta o rechaza; el turista puede cancelar. Hay notificaciones dentro de la app.
- **Reseñas:** solo después de una interacción confirmada por ambas partes; se pueden reportar.
- **Asistente** (OpenAI, o modo guiado sin clave): recomienda solo fichas reales y **propone** solicitudes que el turista debe confirmar; nunca inventa ofertas ni envía nada solo.
- **Mi cuenta y privacidad:** consultar, corregir, eliminar o revocar datos (derechos de la Ley 1581).
- **Indicadores públicos** de la plataforma.
- **Idioma:** español o inglés desde la cabecera.

### Vendedor / prestador

- **Registro en menos de un minuto:** celular, código SMS, nombre y aceptación de datos, qué vende, barrio, y un precio con la oferta. Sin correo, sin contraseña y sin documentos.
- **Carnet digital con QR** inmediato, imprimible; si se pierde se reemplaza y el anterior deja de servir.
- **Panel** con pestañas: **Resumen**, **Mi carnet y puntaje** (de 0 a 100, qué paso da más puntos y cuánta gente escaneó), **Mis ofertas**, **Formalizar**, **Solicitudes**, **Reseñas**, **Perfil** y **Diagnóstico**.
- **Ofertas:** crear con formulario rápido o completo, subir o cambiar la **foto propia**, indicar **formas de pago** (solo informativo), publicar y despublicar.
- **Diagnóstico adaptativo** según la actividad (gastronomía, náutica, guía, alojamiento…) y **ruta de formalización** con los requisitos que aplican, por qué se piden y cuáles no aplican.
- **Evidencias privadas:** sube documentos o firma declaraciones; solo los ve el personal autorizado y la imagen del documento de identidad se borra tras revisarla.
- **Solicitudes y reseñas:** responder, aceptar o rechazar, responder públicamente a una reseña o reportarla.
- Si un administrador suspende su perfil u oferta, recibe una notificación con el motivo.

### Revisor documental (`#/revision`)

- **Cola de evidencias** pendientes con el prestador, la zona y el tiempo de espera.
- Abre cada requisito, ve la evidencia por un enlace firmado y temporal, y **aprueba, rechaza o pide correcciones** con motivo obligatorio.
- Historial inmutable de decisiones; los cambios recalculan el puntaje y el nivel del prestador.

### Asesor de formalización (`#/asesoria`)

- Lista de prestadores con su avance, requisitos pendientes y casos dudosos.
- Deja **notas de orientación** para cada prestador (sin poder aprobar documentos).

### Editor de contenidos (`#/editorial`)

- Crea, edita y publica **lugares, eventos, noticias y rutas** de los barrios, con la fuente anotada. Es contenido para descubrir; no se reserva ni se paga.

### Moderador (`#/moderacion`)

- Atiende **reseñas reportadas** (ocultar o mantener) y **reportes de carnets de vendedores**, con resolución escrita y registro de auditoría.

### Administrador (`#/admin`)

- **Métricas:** vendedores por nivel, ofertas, solicitudes y reseñas.
- **Reglas:** el motor de requisitos es versionable; un cambio de regla queda auditado y puede exigir nueva revisión (el nivel baja, el catálogo no se vacía).
- **Usuarios y roles:** otorgar o quitar cualquiera de los siete roles.
- **Publicaciones:** **suspender o reactivar** prestadores, y **suspender o eliminar** experiencias (si ya tienen solicitudes o reseñas se archivan para conservar el historial). Todo pide motivo y avisa al vendedor.
- **Auditoría:** registro de acciones sensibles.
- **Derechos de datos:** solicitudes de acceso, corrección, eliminación o revocación de los usuarios.

## La escalera de confianza

| Nivel | Qué significa | Cómo se llega |
|---|---|---|
| **Registrado** | Existe en la plataforma | Celular + qué vende + un precio |
| **Verificado** | Una persona revisó su identidad | Revisión humana de su documento (la imagen se borra tras revisarla) |
| **En camino** | Verificado y avanzando en sus registros | Puntaje desde 55 |
| **Formalizado** | Tiene los registros que aplican a su actividad, revisados por la plataforma | Puntaje desde 75 **y** todos los requisitos obligatorios de su actividad aprobados |

- **Puntaje de 0 a 100:** presencia (15), identidad (20), confianza (20) y formalización (45). Solo suman hechos verificados; los documentos vencidos restan.
- **Incentivos reales:** más visibilidad en el catálogo (orden explicable, sin pagos), carnet con QR y un panel que dice qué paso da más puntos.
- Los niveles describen lo que revisó la plataforma; **no son una certificación del Estado**.

> **Decisión de producto (11 de diciembre de 2026):** cualquier vendedor puede publicar sin documentos. Hay un riesgo jurídico abierto: si CartagenaConecta se considera una "plataforma digital de servicios turísticos" (Ley 2068 de 2020, art. 3 num. 8), el art. 38 num. 4 la obliga a no publicar ofertas de prestadores sin RNT activo y el art. 39 la hace responder por publicidad engañosa. Debe resolverlo un abogado antes de operar con usuarios reales. Ver la [matriz legal](docs/legal-compliance/legal-requirements-matrix.md).

## Reglas que no se negocian

- **Sin pagos.** No hay checkout, carrito, comisiones, billeteras ni datos financieros. Las formas de pago de cada oferta son solo informativas; el acuerdo comercial ocurre fuera de la plataforma.
- **Sin geolocalización.** No hay mapas ni cálculo de rutas: el descubrimiento es por barrio o zona.
- **La revisión de la plataforma no es una certificación oficial.** No expide RNT, tarjetas profesionales ni permisos.
- **Documentos privados:** nunca son públicos; acceso por rol y enlaces firmados temporales.
- **Normativa verificada en fuentes oficiales el 11 de diciembre de 2026** (Ley 300 de 1996, Ley 2068 de 2020, Decreto 1836 de 2021, Ley 1480 de 2011 y Ley 1581 de 2012). Lo no verificable (requisitos náuticos de DIMAR, sanitarios) queda marcado como pendiente de validación jurídica. Los textos legales de privacidad y términos también están pendientes de validación jurídica.
- **Bilingüe:** español e inglés.
- **Datos de demostración ficticios.** Los vendedores, ofertas y reseñas de ejemplo no son reales y sus aprobaciones son simuladas.

## Recorrido sugerido para evaluar (10 minutos)

1. **Sin iniciar sesión:** abre la portada, elige turista, recorre **Explorar** y filtra por barrio y forma de pago. Abre una ficha.
2. **Vendedor nuevo:** en `#/vender` registra un celular real (recibirás un SMS), publica una oferta y mira tu carnet con QR y tu puntaje.
3. **Turista:** entra con `turista@demo.local`, envía una solicitud (sin pago) a una oferta y prueba el asistente.
4. **Prestadora:** entra con `prestador@demo.local`, acepta la solicitud y revisa Carnet, Mis ofertas y Formalizar.
5. **Revisor:** `revisor@demo.local` aprueba una evidencia; el puntaje del prestador sube.
6. **Moderador, editor y asesora:** cada uno con su correo, en su sección.
7. **Administrador:** reglas, roles, publicaciones (suspender o eliminar) y auditoría.

El guion completo de demo está en [docs/demo-script.md](docs/demo-script.md).

## Requisitos

- **Node.js 20 o superior** (probado con Node 25).
- **Base de datos:** PostgreSQL. En producción, **Supabase**; en local, sin configurar nada, se usa **PGlite** (Postgres embebido en `./data/pglite`).

## Instalación y ejecución local

```bash
npm install          # dependencias: pg, @electric-sql/pglite, openai
cp .env.example .env # opcional; sin .env usa PGlite local y modo guiado
npm run seed         # crea las tablas y carga datos demo (en local la contraseña de las cuentas demo es demo-cartagena)
npm start            # http://localhost:3000
```

`npm run dev` reinicia el servidor al guardar cambios. Si la base está vacía, `npm start` crea las tablas y, en desarrollo, carga datos ficticios de demostración; nunca borra datos existentes.

> **Sobre este prototipo.** Los datos de demostración (vendedores, ofertas, reseñas) son ficticios y las aprobaciones de requisitos de la demo son simuladas: no acreditan habilitación real. La interfaz pública no lo repite; se aclara aquí y en `docs/`. Los textos legales (privacidad, términos) están pendientes de validación jurídica.

### Conectar Supabase

1. Crea un proyecto en [supabase.com](https://supabase.com).
2. Ve a **Connect** (o *Project Settings → Database*) → **Connection string** → **Session pooler** (compatible con IPv4) y copia la URI.
3. En `.env` escribe `DATABASE_URL=` seguido de esa URI, con tu contraseña de base de datos en lugar de `[YOUR-PASSWORD]`.
4. `npm run db:migrate`: aplica las migraciones a Supabase y muestra el estado (idempotente; nunca borra datos). Guía completa de nube en [`docs/deployment.md`](docs/deployment.md).
5. `npm start`: arranca contra Supabase. Con la base vacía carga solo los datos de referencia (y la demo si `SEED_DEMO=true`).
6. Para reiniciar la demo en Supabase: `npm run seed -- --yes`. Solo borra las tablas de CartagenaConecta.

Las tablas tienen RLS activo y los permisos de `anon` y `authenticated` revocados: la API REST pública de Supabase no expone ningún dato. El servidor se conecta como propietario por la cadena de conexión, que nunca llega al navegador.

## Variables de entorno

| Variable | Uso | Por defecto |
|---|---|---|
| `PORT` | Puerto HTTP | `3000` |
| `NODE_ENV` | `production` activa cookies `Secure`, HSTS y exige `URL_SIGNING_SECRET` | — |
| `DATABASE_URL` | PostgreSQL de Supabase (Session pooler). Vacío = PGlite local | — |
| `DATABASE_CA_CERT_PATH` | Certificado CA de Supabase para verificar TLS (opcional) | — |
| `PGLITE_DIR` | Carpeta de PGlite cuando no hay `DATABASE_URL` | `./data/pglite` |
| `URL_SIGNING_SECRET` | Firma de enlaces temporales a evidencias | aleatorio en desarrollo |
| `SESSION_TTL_HOURS` | Duración de sesión | `12` |
| `TRUST_PROXY` | `true` detrás de un proxy (usa `X-Forwarded-For` para rate limiting) | `false` |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Crea una cuenta admin (contraseña ≥ 12 caracteres). Sin ellas no hay admin | — |
| `OTP_MODE` | Acceso por celular: `inalambria`, `clicksend`, `infobip` o `twilio` envían el código por SMS/WhatsApp; `demo` lo muestra en pantalla (solo desarrollo: en producción se rechaza salvo `ALLOW_DEMO_OTP=true`) | `infobip` en producción, `demo` en desarrollo |
| `INALAMBRIA_API_KEY` | API key de Inalambria Express (proveedor colombiano de SMS) | — |
| `CLICKSEND_USERNAME`, `CLICKSEND_API_KEY`, `CLICKSEND_SENDER` | Credenciales de ClickSend (usuario y API key) y remitente opcional | — |
| `INFOBIP_API_KEY`, `INFOBIP_BASE_URL`, `INFOBIP_SENDER` | Credenciales de Infobip, dominio de la cuenta (`xxxxx.api.infobip.com`) y remitente opcional | — |
| `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM` | Credenciales de Twilio y remitente (`+1…` para SMS o `whatsapp:+1…`) | — |
| `SEED_DEMO` | Carga datos ficticios en una base vacía | `false` en producción, `true` en desarrollo |
| `PUBLIC_BASE_URL` | URL pública que se codifica en el QR (si se omite, se usa el host de la petición) | — |
| `OPENAI_API_KEY` | Activa el asistente con IA (OpenAI). Sin ella funciona en **modo guiado** | — |
| `OPENAI_MODEL` | Modelo de OpenAI del asistente | `gpt-4.1-mini` |
| `DEMO_PASSWORD` | Contraseña de las cuentas demo al hacer seed. **Obligatoria** en producción si `SEED_DEMO=true` | `demo-cartagena` (solo desarrollo) |

Nunca subas `.env` ni secretos al repositorio (`.gitignore` ya los excluye).

## Pruebas

```bash
npm test
```

54 pruebas (`node:test`, sin dependencias) cubren: reglas de elegibilidad de publicación, permisos por rol y por propiedad del recurso, aislamiento de archivos privados y enlaces firmados, bloqueo y suspensión por requisitos pendientes o vencidos, versionado y auditoría de reglas, ausencia de rutas o tablas de pago, estados de solicitudes, verificación de reseñas, asistente sin invenciones ni solicitudes sin confirmación, validaciones, CSRF, sesión expirada, archivos no permitidos o grandes y rate limiting. Ver [docs/testing/test-plan.md](docs/testing/test-plan.md).

## Despliegue

El repositorio incluye `render.yaml` (Render, plan gratuito):

1. Sube el repositorio a GitHub (público, como exige la competencia).
2. En Render: **New → Blueprint** y elige el repositorio. Render crea el servicio con `URL_SIGNING_SECRET` y `DEMO_PASSWORD` aleatorios.
3. Define `DATABASE_URL` (Supabase, Session pooler), las credenciales de Twilio, `ADMIN_EMAIL`/`ADMIN_PASSWORD` y, opcionalmente, `OPENAI_API_KEY`.
4. Copia la URL pública en este README y en ByteArena.

Paso a paso, verificación y solución de problemas: [`docs/deployment.md`](docs/deployment.md).

Los datos viven en Supabase, así que sobreviven a reinicios y despliegues. Cualquier hosting con Node ≥ 20 sirve (`npm ci --omit=dev && npm start`).

## Estructura

```text
server/
  index.js, app.js, config.js, db.js
  lib/          http, seguridad, auth/CSRF, validación, auditoría
  modules/      auth, providers, requirements (motor), evidence, experiences,
                contact-requests (+reseñas, moderación), admin (+editorial, métricas), assistant/
database/
  migrations/   001_init.sql (esquema PostgreSQL versionado, RLS)
  seeds/        rules.js (reglas iniciales del motor)
  seed.js       datos demo ficticios
public/         index.html, css/, js/ (SPA sin framework, rutas con hash)
tests/          pruebas unitarias e integración
docs/           plan, arquitectura, permisos, matriz legal, flujos, pruebas, guion de demo
```

## Documentación

- [Plan de implementación](docs/implementation-plan.md)
- [Arquitectura](docs/architecture/overview.md) · [Modelo de datos](docs/architecture/data-model.md) · [Permisos](docs/architecture/permissions.md) · [ADRs](docs/architecture/adr/)
- [Matriz de requisitos legales](docs/legal-compliance/legal-requirements-matrix.md)
- [Flujos de usuario](docs/product/user-flows.md)
- [Plan de pruebas y plantilla de validación con usuarios](docs/testing/test-plan.md)
- [Guion de demo](docs/demo-script.md)

## Limitaciones conocidas

- **La interpretación jurídica final está pendiente.** Hay seis reglas verificadas en fuente oficial y nueve pendientes; la pregunta de si CartagenaConecta es una "plataforma digital de servicios turísticos" (Ley 2068, art. 3 num. 8) debe resolverla un abogado.
- **La validación con usuarios reales aún no está hecha.** Hay una plantilla en el plan de pruebas; no se reportan resultados que no existen.
- Las evidencias se guardan en la base de datos (`bytea`, máximo 5 MB). Con más volumen convendría Supabase Storage.
- El rate limiting vive en memoria, así que funciona con una sola instancia del servidor.
- Notificaciones solo dentro de la aplicación (sin correo ni WhatsApp automáticos).
- **Acceso por celular:** el código llega por SMS (proveedor Inalambria). En local, con `OTP_MODE=demo`, el código se muestra en pantalla; esa modalidad se rechaza en producción.
- El carnet es digital (imprimible desde el navegador). El carnet físico y los gestores de campo que registran vendedores desde su propio celular son el siguiente paso.
- Las fotos reales son las de los barrios y las que sube cada vendedor para su oferta; las categorías usan ilustraciones propias.
- La interfaz está en **español e inglés** (selector ES | EN). El contenido escrito por los prestadores (fichas, reseñas) y las citas normativas se muestran en su idioma original.

## Licencia

MIT. Datos demo ficticios.
