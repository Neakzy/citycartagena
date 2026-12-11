// Arranca la app con base y almacenamiento temporales, y ofrece un cliente HTTP con cookies + CSRF.
import http from 'node:http';
import { loadConfig } from '../server/config.js';
import { openDb } from '../server/db.js';
import { createApp } from '../server/app.js';
import { seedDemo, ensureAdmin, DEMO_PASSWORD } from '../database/seed.js';

process.env.NODE_ENV = 'test';
// Las pruebas no dependen del .env de cada máquina: contraseña demo fija y sin base remota.
process.env.DEMO_PASSWORD = 'demo-cartagena';

export async function startApp(overrides = {}) {
  // Postgres embebido en memoria: mismo dialecto que Supabase, sin servicios externos
  const config = loadConfig({
    databaseUrl: '', pgliteDir: 'memory://',
    openaiKey: '', rateLimitScale: 1000, adminEmail: 'admin@test.local', adminPassword: 'admin-password-123', isProd: false, ...overrides,
  });
  const db = await openDb(config);
  await seedDemo(db, config);
  await ensureAdmin(db, config);
  const app = createApp({ db, config });
  const server = http.createServer(app);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  return {
    db, config, base, app,
    client: () => new Client(base),
    async login(email, password = DEMO_PASSWORD) { const c = new Client(base); await c.login(email, password); return c; },
    async close() { await new Promise((r) => server.close(r)); await db.close(); },
  };
}

export class Client {
  constructor(base) { this.base = base; this.cookie = ''; this.csrf = null; }
  async req(method, url, body, headers = {}) {
    const h = { ...headers };
    if (this.cookie) h.Cookie = this.cookie;
    if (method !== 'GET' && this.csrf && !('X-CSRF-Token' in h)) h['X-CSRF-Token'] = this.csrf;
    let payload = body;
    if (body !== undefined && !(body instanceof Buffer)) { h['Content-Type'] = 'application/json'; payload = JSON.stringify(body); }
    const res = await fetch(this.base + url, { method, headers: h, body: payload, redirect: 'manual' });
    const set = res.headers.get('set-cookie');
    if (set) this.cookie = set.split(';')[0];
    const text = await res.text();
    let data; try { data = JSON.parse(text); } catch { data = text; }
    return { status: res.status, data, headers: res.headers };
  }
  get(u) { return this.req('GET', u); }
  post(u, b = {}, h) { return this.req('POST', u, b, h); }
  put(u, b) { return this.req('PUT', u, b); }
  async refresh() { const me = await this.get('/api/auth/me'); this.csrf = me.data.csrf || null; return me.data; }
  async login(email, password) {
    const r = await this.post('/api/auth/login', { email, password });
    if (r.status !== 200) throw new Error(`login ${email}: ${r.status} ${JSON.stringify(r.data)}`);
    await this.refresh();
    return this;
  }
}

export const PDF = Buffer.from('%PDF-1.4\n% prueba\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n');
export const PNG = Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex');

/** Crea un prestador nuevo con perfil + diagnóstico. */
export async function newProvider(t, { email, activities, answers, name = 'Prestador de prueba' }) {
  const c = t.client();
  let r = await c.post('/api/auth/register', { email, password: 'clave-segura-1', display_name: name, accept_privacy: true, as_provider: true });
  if (r.status !== 200) throw new Error(JSON.stringify(r.data));
  await c.refresh();
  r = await c.put('/api/provider/me', { business_name: name, zone: 'La Boquilla', activities, public_description: 'Prueba' });
  if (r.status !== 200) throw new Error(JSON.stringify(r.data));
  r = await c.post('/api/provider/me/diagnosis', { answers });
  if (r.status !== 200) throw new Error(JSON.stringify(r.data));
  return c;
}

export async function roadmap(c) { return (await c.get('/api/provider/me/roadmap')).data.roadmap; }

export const EXPERIENCE = {
  category_code: 'gastronomia', title: 'Almuerzo de prueba', description: 'Una descripción suficientemente larga para pasar la validación de la ficha.',
  price_amount: 40000, price_unit: 'per_person', includes: 'Almuerzo', excludes: 'Transporte', extra_costs: 'Ninguno conocido',
  duration_minutes: 90, zone: 'La Boquilla', meeting_point: 'Punto de prueba', cancellation_policy: 'Avisar con 24 horas',
};
