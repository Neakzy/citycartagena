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
  return {
    port: Number(env.PORT || 3000),
    isProd,
    // Con DATABASE_URL (Supabase) se usa PostgreSQL remoto; sin ella, PGlite local en PGLITE_DIR.
    databaseUrl: env.DATABASE_URL || '',
    databaseSsl: env.DATABASE_SSL !== 'false',
    databaseCaCert: env.DATABASE_CA_CERT_PATH ? fs.readFileSync(path.resolve(ROOT, env.DATABASE_CA_CERT_PATH), 'utf8') : '',
    pgliteDir: env.PGLITE_DIR === 'memory://' ? 'memory://' : path.resolve(ROOT, env.PGLITE_DIR || './data/pglite'),
    trustProxy: env.TRUST_PROXY === 'true',
    publicBaseUrl: (env.PUBLIC_BASE_URL || '').replace(/\/$/, ''),
    // Único modo implementado: 'demo' (el código se muestra en pantalla). Un proveedor de WhatsApp/SMS se conecta aquí.
    otpMode: env.OTP_MODE || 'demo',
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
