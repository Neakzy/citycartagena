// Punto de entrada. `npm start`
import http from 'node:http';
import { loadConfig } from './config.js';
import { openDb } from './db.js';
import { createApp } from './app.js';
import { seedDemo, seedReference, ensureAdmin } from '../database/seed.js';
import { log } from './lib/audit.js';

const config = loadConfig();
const db = await openDb(config);

// Si la base está vacía (primer arranque) carga los datos de referencia y, solo si SEED_DEMO=true, la demo. Nunca borra datos existentes.
if ((await db.get('SELECT COUNT(*) AS n FROM requirement_rules')).n === 0) {
  if (config.seedDemo) {
    if (config.isProd && !process.env.DEMO_PASSWORD) throw new Error('SEED_DEMO=true en producción exige DEMO_PASSWORD (contraseña propia para las cuentas de demostración).');
    await seedDemo(db, config);
    log('info', 'demo_data_seeded', { target: config.databaseUrl ? 'postgres' : 'pglite' });
  } else {
    await db.tx((t) => seedReference(t));
    log('info', 'reference_data_seeded', { target: config.databaseUrl ? 'postgres' : 'pglite' });
  }
}
await ensureAdmin(db, config);

const server = http.createServer(createApp({ db, config }));
server.requestTimeout = 30_000;
server.headersTimeout = 15_000;
server.listen(config.port, () => {
  log('info', 'server_started', { port: config.port, database: db.kind, assistant: config.openaiKey ? 'llm' : 'guided' });
});

for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => { server.close(); db.close().finally(() => process.exit(0)); });
