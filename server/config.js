// Configuración por variables de entorno. Carga .env si existe (sin dependencias).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function loadDotEnv() {
  const file = path.join(ROOT, '.env');
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!m || line.trim().startsWith('#')) continue;
    if (process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}

export function loadConfig(overrides = {}) {
  loadDotEnv();
  const env = process.env;
  const isProd = env.NODE_ENV === 'production';
  let signingSecret = env.URL_SIGNING_SECRET;
  if (!signingSecret || signingSecret.startsWith('cambia-esto')) {
    if (isProd) throw new Error('URL_SIGNING_SECRET es obligatorio en producción');
    signingSecret = crypto.randomBytes(32).toString('hex'); // efímero en desarrollo
  }
  if (isProd && !env.DATABASE_URL) {
    throw new Error('DATABASE_URL es obligatorio en producción (cadena del Session pooler de Supabase). Sin ella la app usaría la base embebida de desarrollo, que no sirve en un servidor.');
  }
  if (isProd && (env.OTP_MODE || 'twilio') === 'demo' && env.ALLOW_DEMO_OTP !== 'true') {
    throw new Error('OTP_MODE=demo muestra el código en pantalla y no se permite en producción (usa twilio, o ALLOW_DEMO_OTP=true bajo tu responsabilidad).');
  }
  return {
    port: Number(env.PORT || 3000),
    isProd,
    // Con DATABASE_URL (Supabase) se usa PostgreSQL remoto; sin ella, PGlite local en PGLITE_DIR.
    databaseUrl: env.DATABASE_URL || '',
    databaseSsl: env.DATABASE_SSL !== 'false',
    databaseCaCert: env.DATABASE_CA_CERT_PATH ? fs.readFileSync(path.resolve(ROOT, env.DATABASE_CA_CERT_PATH), 'utf8') : '',
    pgliteDir: env.PGLITE_DIR === 'memory://' ? 'memory://' : path.resolve(ROOT, env.PGLITE_DIR || './data/pglite'),
    trustProxy: env.TRUST_PROXY === 'true',
    publicBaseUrl: (env.PUBLIC_BASE_URL || env.RENDER_EXTERNAL_URL || '').replace(/\/$/, ''),
    // 'inalambria', 'clicksend', 'infobip' o 'twilio' envían el código por SMS/WhatsApp. 'demo' lo muestra en pantalla: solo para desarrollo y pruebas.
    otpMode: env.OTP_MODE || (isProd ? 'infobip' : 'demo'),
    inalambria: { key: env.INALAMBRIA_API_KEY || '' },
    clicksend: { username: env.CLICKSEND_USERNAME || '', key: env.CLICKSEND_API_KEY || '', sender: env.CLICKSEND_SENDER || '' },
    infobip: { key: env.INFOBIP_API_KEY || '', baseUrl: (env.INFOBIP_BASE_URL || '').replace(/^https?:\/\//, '').replace(/\/.*$/, ''), sender: env.INFOBIP_SENDER || '' },
    twilio: { sid: env.TWILIO_ACCOUNT_SID || '', token: env.TWILIO_AUTH_TOKEN || '', from: env.TWILIO_FROM || '' },
    // Carga datos ficticios de demostración en una base vacía. Por defecto: sí en desarrollo, no en producción.
    seedDemo: env.SEED_DEMO ? env.SEED_DEMO === 'true' : !isProd,
    publicDir: path.join(ROOT, 'public'),
    signingSecret,
    sessionTtlHours: Number(env.SESSION_TTL_HOURS || 12),
    adminEmail: env.ADMIN_EMAIL || '',
    adminPassword: env.ADMIN_PASSWORD || '',
    openaiKey: env.OPENAI_API_KEY || '',
    openaiModel: env.OPENAI_MODEL || 'gpt-4.1-mini',
    maxUploadBytes: 5 * 1024 * 1024,
    policyVersion: '2026-12-v1',
    ...overrides,
  };
}
