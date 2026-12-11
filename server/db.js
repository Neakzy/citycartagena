// Acceso a PostgreSQL. Producción: Supabase (DATABASE_URL, driver `pg`). Local y pruebas: PGlite
// (Postgres embebido, mismo dialecto). API común y asíncrona:
//   await db.get(sql, ...params)  → primera fila o undefined
//   await db.all(sql, ...params)  → filas
//   await db.run(sql, ...params)  → { rowCount, id }  (id si la sentencia hace RETURNING id)
//   await db.tx(async (t) => …)   → transacción; t tiene la misma API (las anidadas se reutilizan)
// En el SQL se usan marcadores `?`, que se traducen a $1, $2…
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './config.js';

const MIGRATIONS_DIR = path.join(ROOT, 'database', 'migrations');
const toNumber = (v) => (v === null ? null : Number(v));

function translate(sql) {
  let i = 0;
  return sql.replace(/\?/g, () => `$${++i}`);
}

function wrap(query, txRunner, exec) {
  const api = {
    exec,
    query: (sql, params = []) => query(translate(sql), params),
    async get(sql, ...params) { return (await api.query(sql, params)).rows[0]; },
    async all(sql, ...params) { return (await api.query(sql, params)).rows; },
    async run(sql, ...params) {
      const r = await api.query(sql, params);
      return { rowCount: r.rowCount ?? r.affectedRows ?? 0, id: r.rows?.[0]?.id };
    },
    tx: txRunner,
  };
  return api;
}

async function openPg(url, config) {
  const { default: pg } = await import('pg');
  pg.types.setTypeParser(20, toNumber);   // bigint (COUNT) → number
  pg.types.setTypeParser(1700, toNumber); // numeric (AVG/ROUND) → number
  const pool = new pg.Pool({
    connectionString: url,
    max: 5,
    // Supabase exige TLS. Con DATABASE_CA_CERT se verifica el certificado del servidor.
    ssl: config.databaseCaCert ? { ca: config.databaseCaCert } : (config.databaseSsl ? { rejectUnauthorized: false } : undefined),
  });
  const runTx = async (fn) => {
    const client = await pool.connect();
    const inner = wrap((s, p) => client.query(s, p), (f) => f(inner), (sql) => client.query(sql));
    try {
      await client.query('BEGIN');
      const r = await fn(inner);
      await client.query('COMMIT');
      return r;
    } catch (e) {
      await client.query('ROLLBACK').catch(() => {});
      throw e;
    } finally {
      client.release();
    }
  };
  const db = wrap((s, p) => pool.query(s, p), runTx, (sql) => pool.query(sql));
  db.close = () => pool.end();
  db.kind = 'postgres';
  return db;
}

async function openPglite(dataDir) {
  const { PGlite } = await import('@electric-sql/pglite');
  if (dataDir !== 'memory://') fs.mkdirSync(dataDir, { recursive: true });
  const lite = new PGlite(dataDir, { parsers: { 20: toNumber, 1700: toNumber } });
  await lite.waitReady;
  const runTx = (fn) => lite.transaction(async (t) => {
    const inner = wrap((s, p) => t.query(s, p), (f) => f(inner), (sql) => t.exec(sql));
    return fn(inner);
  });
  const db = wrap((s, p) => lite.query(s, p), runTx, (sql) => lite.exec(sql));
  db.close = () => lite.close();
  db.kind = 'pglite';
  return db;
}

export async function openDb(config) {
  const db = config.databaseUrl ? await openPg(config.databaseUrl, config) : await openPglite(config.pgliteDir);
  await migrate(db);
  return db;
}

async function migrate(db) {
  await db.exec(`CREATE TABLE IF NOT EXISTS schema_migrations (version text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())`);
  const applied = new Set((await db.all('SELECT version FROM schema_migrations')).map((r) => r.version));
  const files = fs.readdirSync(MIGRATIONS_DIR).filter((f) => f.endsWith('.sql')).sort();
  for (const f of files) {
    if (applied.has(f)) continue;
    const sql = fs.readFileSync(path.join(MIGRATIONS_DIR, f), 'utf8');
    await db.tx(async (t) => {
      await t.exec(sql);
      await t.run('INSERT INTO schema_migrations (version) VALUES (?)', f);
    });
  }
}

/** Tablas propias de la app, según la migración (nunca se tocan otras tablas del proyecto Supabase). */
export function appTables() {
  const sql = fs.readdirSync(MIGRATIONS_DIR).filter((f) => f.endsWith('.sql')).map((f) => fs.readFileSync(path.join(MIGRATIONS_DIR, f), 'utf8')).join('\n');
  return [...sql.matchAll(/^CREATE TABLE (\w+)/gm)].map((m) => m[1]);
}

/** Borra SOLO las tablas y funciones de la app y vuelve a migrar (reinicio de la demo). */
export async function dropAll(db) {
  const list = [...appTables(), 'schema_migrations'].map((t) => `"${t}"`).join(', ');
  await db.exec(`DROP TABLE IF EXISTS ${list} CASCADE; DROP FUNCTION IF EXISTS cc_forbid_change() CASCADE; DROP FUNCTION IF EXISTS cc_iso_now() CASCADE;`);
  await migrate(db);
}

export const now = () => new Date().toISOString();
