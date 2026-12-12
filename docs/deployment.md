# Despliegue en la nube y migración de la base de datos

Arquitectura: **Render** (servidor Node) + **Supabase** (PostgreSQL) + **Twilio** (códigos por SMS/WhatsApp) + **OpenAI** (asistente, opcional).
El servidor es un solo proceso: sirve la API y los archivos estáticos. No hay build de frontend.

## 0. Antes de empezar
- Repositorio en GitHub con la rama `main` actualizada (ya está en `Neakzy/citycartagena`).
- Cuentas propias en Supabase, Render y Twilio. **Ningún secreto va al repositorio ni a un chat**: se pegan solo en el panel de cada servicio o en tu `.env` local (ignorado por git).

## 1. Base de datos en Supabase
1. [supabase.com](https://supabase.com) → **New project** (elige región cercana, guarda la contraseña de base de datos).
2. **Connect → Connection string → Session pooler** (compatible con IPv4). Copia la URI y reemplaza `[YOUR-PASSWORD]`.
3. Las tablas las crea la app, no las crees a mano.

## 2. Migrar la base de datos
Las migraciones están en `database/migrations/` (`001_init.sql`, `002_trust.sql`, `003_offer_photos.sql`) y se registran en la tabla `schema_migrations`. Son idempotentes: solo se aplican las que faltan y **nunca se borran datos**.

En tu máquina, con `DATABASE_URL=<la URI de Supabase>` en `.env`:

```powershell
npm run db:migrate              # migra y muestra el estado
npm run db:migrate -- --seed    # además carga actividades, categorías y reglas si la base está vacía
```

Resultado esperado: tres migraciones con ✔ y unas 30 tablas. Todas quedan con **RLS activo** y sin permisos para `anon`/`authenticated`: la API REST pública de Supabase no expone nada; solo el servidor, con la cadena de conexión, accede.

El servidor también aplica las migraciones pendientes al arrancar, así que en cada despliegue nuevo no hay un paso manual.

**Nuevas migraciones:** crea `database/migrations/00N_nombre.sql`, súbela con el código y se aplicará sola en el siguiente arranque.

**Pasar datos locales a Supabase:** los datos locales (PGlite) son de demostración, por eso no se copian. Si quieres contenido de ejemplo en la nube usa `SEED_DEMO=true` (paso 4). Para un traspaso real de datos entre dos bases Postgres usa `pg_dump --data-only --exclude-table=schema_migrations` y `psql`, después de migrar el destino.

## 3. Códigos de acceso por celular
Los vendedores entran con su celular y un código de 6 dígitos. Proveedores soportados: **Inalambria Express** (`OTP_MODE=inalambria`, el de `render.yaml`; proveedor colombiano), **Infobip** (`OTP_MODE=infobip`), **ClickSend** (`OTP_MODE=clicksend`) y **Twilio** (`OTP_MODE=twilio`).

### Inalambria Express (SMS en Colombia)
Documentación pública: https://api.inalambria.express/docs. En Render define `OTP_MODE=inalambria` y `INALAMBRIA_API_KEY` (token que empieza por `sk_live_` o `sk_test_`; el de prueba no entrega SMS reales). La cuenta necesita saldo; si falta, la API responde 402 y queda registrado en los logs como `otp_send_failed`.

### ClickSend (SMS)
En *Gestionar credenciales* de ClickSend están el *Username* y la *API Key*. En Render define `OTP_MODE=clicksend`, `CLICKSEND_USERNAME` y `CLICKSEND_API_KEY` (y `CLICKSEND_SENDER` solo si tienes un remitente aprobado; vacío usa el número compartido de ClickSend). Si una clave se muestra en un chat o captura, regenérala.

### Infobip (SMS)
1. En el portal de Infobip, *Comenzar como Desarrollador → SMS* muestra la **Clave API** y la **URL base de API** (algo como `xxxxx.api.infobip.com`).
2. En Render define `INFOBIP_API_KEY` (la clave), `INFOBIP_BASE_URL` (solo el dominio, sin `https://`) y, si tienes un remitente aprobado, `INFOBIP_SENDER`.
3. Una cuenta de prueba de Infobip normalmente solo envía SMS al número con el que te registraste; para otros números hay que activar la cuenta (confirma las condiciones en Infobip).

### Twilio (alternativa)
1. Crea una cuenta en [twilio.com](https://www.twilio.com) y copia **Account SID** y **Auth Token**.
2. Remitente (`TWILIO_FROM`):
   - SMS: un número de Twilio con capacidad SMS a Colombia, por ejemplo `+1415…`.
   - WhatsApp: `whatsapp:+14155238886` (sandbox para pruebas; para producción hace falta un remitente de WhatsApp Business aprobado).
3. Con una cuenta de prueba de Twilio solo se puede enviar a números verificados.

Si faltan las variables del proveedor elegido, `/api/auth/otp/request` responde 503 y el vendedor ve un aviso; el modo `demo` (código en pantalla) **se rechaza en producción**.

## 4. Servidor en Render
1. [render.com](https://render.com) → **New → Blueprint** → elige el repositorio. Render lee `render.yaml` (plan gratuito, health check `/api/health`).
2. Completa las variables marcadas como secretas:

| Variable | Valor |
|---|---|
| `DATABASE_URL` | URI del Session pooler de Supabase |
| `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM` | del paso 3 |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | tu cuenta de administración (contraseña ≥ 12 caracteres) |
| `OPENAI_API_KEY` | opcional; sin ella el asistente funciona en modo guiado |

   Render genera solo `URL_SIGNING_SECRET` y `DEMO_PASSWORD`. `NODE_ENV=production`, `TRUST_PROXY=true` y `PUBLIC_BASE_URL` (vía `RENDER_EXTERNAL_URL`) ya están resueltos.
3. `SEED_DEMO`: `true` carga, solo con la base vacía, vendedores y ofertas ficticias (rotuladas como dato de demostración) y cuentas demo protegidas por `DEMO_PASSWORD`. Para un lanzamiento con la base limpia, ponla en `false` **antes del primer arranque**.
4. **Deploy**. Cuando el estado sea *Live*, abre la URL `https://cartagenaconecta.onrender.com` (o la que asigne Render).

> Plan gratuito de Render: el servicio se duerme tras ~15 min sin visitas y tarda ~30–60 s en despertar. Antes de una demostración ábrelo con anticipación o usa un monitor (por ejemplo UptimeRobot a `/api/health`).

## 5. Verificación posterior al despliegue
- [ ] `GET /api/health` responde 200.
- [ ] La portada carga sin banners ni cuentas de prueba, y la primera visita muestra la bienvenida (turista / vendedor).
- [ ] Un celular real recibe el código y entra (`#/vender`).
- [ ] El carnet muestra un QR cuyo enlace usa la URL pública.
- [ ] Inicia sesión con `ADMIN_EMAIL` en `#/entrar` y entra a `#/admin`.
- [ ] En Supabase → *Table editor* las tablas aparecen con RLS activo.

## 6. Cuentas de demostración (si `SEED_DEMO=true`)
Correos `turista@`, `prestador@`, `prestador2@`, `revisor@`, `asesor@`, `editor@`, `moderador@` + `demo.local`. La contraseña es el valor de `DEMO_PASSWORD` (ver *Environment* en Render). Ninguna es administradora. Si no vas a usarlas, ponlas fuera de uso con `SEED_DEMO=false` en un despliegue nuevo, o bórralas desde Supabase.

## 7. Operación
- **Reiniciar la demo en la nube:** `npm run seed -- --yes` con `DATABASE_URL` (borra solo las tablas de CartagenaConecta y recarga). No lo ejecutes con datos reales.
- **Copias de seguridad:** Supabase las hace en planes de pago; en el gratuito exporta con `pg_dump` antes de cambios grandes.
- **Rotar secretos:** cambia la variable en Render y redeploya (cerrar sesiones: cambiar `URL_SIGNING_SECRET`).
- **Evidencias privadas** viven en la base (`bytea`, máx. 5 MB). Con mucho volumen conviene Supabase Storage.

## 8. Pendientes antes de operar con usuarios reales
Validación jurídica de privacidad y términos (Ley 1581 de 2012, Ley 2068 de 2020 art. 38–39), remitente de WhatsApp Business aprobado, plan de pago de Render/Supabase para evitar suspensión por inactividad.
