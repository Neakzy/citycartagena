# CartagenaConecta

**Plataforma de formalización, confianza y descubrimiento turístico local para Cartagena de Indias.**
Prototipo funcional del **Reto 1 “Turismo con sello local: turismo inclusivo y formal”** (Secretaría de Turismo, Alcaldía Mayor de Cartagena de Indias).

> ¿Cómo podríamos ayudar a los prestadores turísticos locales, en su mayoría informales, a formalizarse, ganarse la confianza del turista y vender más a precios justos en Cartagena, incluido el Gran Malecón del Mar?

## La idea: una escalera de confianza para vendedores informales

La informalidad existe y seguirá existiendo, así que CartagenaConecta **no pide documentos para aparecer ni para vender**. En lugar de una puerta, ofrece una escalera:

| Nivel | Qué significa | Cómo se llega |
|---|---|---|
| **Registrado** | Existe en la plataforma | Celular + qué vende + un precio (menos de un minuto, sin correo ni contraseña) |
| **Verificado** | Una persona revisó su identidad | Revisión humana de su documento (la imagen se borra tras revisarla) |
| **En camino** | Verificado y avanzando en sus registros | Puntaje desde 55 |
| **Formalizado** | Tiene los registros que aplican a su actividad, revisados por la plataforma | Puntaje desde 75 **y** todos los requisitos obligatorios de su actividad aprobados |

- **Puntaje de 0 a 100**: presencia (15), identidad (20), confianza (20) y formalización (45). Solo suman hechos verificados; los documentos vencidos restan.
- **Incentivos reales**: más visibilidad en el catálogo (orden explicable, sin pagos), un carnet con QR que el turista puede escanear y un panel con cuántas personas lo escanearon y qué paso da más puntos.
- **Carnet con QR**: el turista lo escanea y ve, sin iniciar sesión, la foto, el nivel, lo que se revisó y la **lista de precios**, con un botón para reportar. Nunca muestra documento ni celular. Si se pierde, se reemplaza y el QR anterior deja de servir.
- Los niveles describen lo que revisó la plataforma; **no son una certificación del Estado**.

> **Decisión de producto (11 de diciembre de 2026):** cualquier vendedor puede publicar sin documentos. Hay un riesgo jurídico abierto: si CartagenaConecta se considera una "plataforma digital de servicios turísticos" (Ley 2068 de 2020, art. 3 num. 8), el art. 38 num. 4 la obliga a no publicar ofertas de prestadores sin RNT activo y el art. 39 la hace responder por publicidad engañosa. Debe resolverlo un abogado antes de operar con usuarios reales. Ver la [matriz legal](docs/legal-compliance/legal-requirements-matrix.md).

## Qué hace

| Para prestadores (La Boquilla, Crespo, Marbella…) | Para turistas |
|---|---|
| Se registran con el celular y un código | Exploran experiencias por barrio, categoría, precio y duración |
| Responden un **diagnóstico adaptativo** según la actividad | Ven **precio informativo**, qué incluye y qué no, costos adicionales y condiciones |
| Reciben una **ruta de formalización** con requisitos aplicables y por qué se piden | Ven el **prestador responsable** y qué requisitos revisó la plataforma (sin documentos) |
| Suben **evidencias privadas** que revisa una persona; reciben un **carnet con QR** | Escanean el carnet y verifican nivel y precios; envían **solicitudes de información/reserva no pagadas** |
| Publican su oferta y precios **sin documentos**; suben de nivel con puntos | Reseñan **solo** tras una interacción confirmada por ambas partes |
| Responden solicitudes y reseñas, y ven estadísticas | Usan un **asistente** que recomienda solo fichas reales |

**Decisiones no negociables:**
- **Sin pagos.** No hay checkout, carrito, comisiones, billeteras ni datos financieros. El acuerdo comercial ocurre fuera de la plataforma.
- **Sin geolocalización.** Por decisión del equipo no hay mapas, PostGIS ni cálculo de rutas: el descubrimiento es por barrio o zona.
- **La revisión de la plataforma no es una certificación oficial.** La plataforma no expide RNT, tarjetas profesionales ni permisos.
- **Normativa verificada en fuentes oficiales el 11 de diciembre de 2026** (Ley 300 de 1996, Ley 2068 de 2020, Decreto 1836 de 2021, Ley 1480 de 2011 y Ley 1581 de 2012). Lo que no se pudo verificar (requisitos náuticos de DIMAR, sanitarios) queda marcado como pendiente de validación jurídica. Ver la [matriz legal](docs/legal-compliance/legal-requirements-matrix.md).
- **Bilingüe:** el usuario elige español o inglés en la cabecera.

## Demo

- **Enlace público:** *(pendiente: completar tras el despliegue, ver “Despliegue”)*
- **Cuentas demo** (contraseña `demo-cartagena`; ninguna es administradora):

| Correo | Rol | Para mostrar |
|---|---|---|
| `turista@demo.local` | Turista | Explorar, solicitar, reseñar |
| `prestador@demo.local` | Prestadora con experiencias publicadas | Recibir y responder solicitudes |
| `prestador2@demo.local` | Prestador habilitado sin publicar | Publicar su primera experiencia |
| `revisor@demo.local` | Revisor documental | Aprobar o pedir correcciones |
| `asesor@demo.local` | Asesora de formalización | Orientar a prestadores |
| `editor@demo.local` | Editor de contenidos | Lugares y novedades |
| `moderador@demo.local` | Moderador | Reseñas reportadas |

Todos los prestadores, experiencias y reseñas de la demo son **ficticios** y sus aprobaciones son **simuladas**. El guion está en [docs/demo-script.md](docs/demo-script.md).

## Requisitos

- **Node.js 20 o superior** (probado con Node 25).
- **Base de datos:** PostgreSQL. En producción, **Supabase**; en local, sin configurar nada, se usa **PGlite** (Postgres embebido en `./data/pglite`).

## Instalación y ejecución local

```bash
npm install          # dependencias: pg, @electric-sql/pglite, openai
cp .env.example .env # opcional; sin .env usa PGlite local y modo guiado
npm run seed         # crea las tablas y carga datos demo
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

28 pruebas (`node:test`, sin dependencias) cubren: reglas de elegibilidad de publicación, permisos por rol y por propiedad del recurso, aislamiento de archivos privados y enlaces firmados, bloqueo y suspensión por requisitos pendientes o vencidos, versionado y auditoría de reglas, ausencia de rutas o tablas de pago, estados de solicitudes, verificación de reseñas, asistente sin invenciones ni solicitudes sin confirmación, validaciones, CSRF, sesión expirada, archivos no permitidos o grandes y rate limiting. Ver [docs/testing/test-plan.md](docs/testing/test-plan.md).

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
- **El código de acceso por celular es de demostración:** se muestra en pantalla. Para operar de verdad hay que conectar un proveedor de WhatsApp o SMS.
- El carnet es digital (imprimible desde el navegador). El carnet físico y los gestores de campo que registran vendedores desde su propio celular son el siguiente paso.
- Las fotos de las experiencias son portadas generadas por categoría: no se usan imágenes de terceros.
- La interfaz está en **español e inglés** (selector ES | EN). El contenido escrito por los prestadores (fichas, reseñas) y las citas normativas se muestran en su idioma original.

## Licencia

MIT. Datos demo ficticios.
