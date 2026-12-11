// Aplica las migraciones pendientes a la base configurada (DATABASE_URL = Supabase; sin ella, PGlite local).
// Uso:  npm run db:migrate           → migra y muestra el estado
//       npm run db:migrate -- --seed → además carga los datos de referencia si la base está vacía
//       npm run db:migrate -- --seed-demo → igual, con datos ficticios de demostración (exige DEMO_PASSWORD)
// Es idempotente: se puede ejecutar cuantas veces haga falta; nunca borra datos.
import { loadConfig } from '../server/config.js';
import { openDb } from '../server/db.js';
import { seedReference, seedDemo, ensureAdmin } from '../database/seed.js';

const args = new Set(process.argv.slice(2));
const config = loadConfig();
const target = config.databaseUrl ? `PostgreSQL remoto (${new URL(config.databaseUrl).host})` : `PGlite local (${config.pgliteDir})`;
console.log(`Base de datos: ${target}`);
const db = await openDb(config); // aplica las migraciones pendientes
const applied = await db.all('SELECT version, applied_at FROM schema_migrations ORDER BY version');
console.log('Migraciones aplicadas:');
for (const m of applied) console.log(`  ✔ ${m.version}`);

const empty = (await db.get('SELECT COUNT(*) AS n FROM requirement_rules')).n === 0;
if (empty && args.has('--seed-demo')) {
  if (config.isProd && !process.env.DEMO_PASSWORD) { console.error('Define DEMO_PASSWORD antes de cargar la demo en producción.'); process.exit(1); }
  await seedDemo(db, config);
  console.log('Datos de demostración cargados.');
} else if (empty && (args.has('--seed') || args.has('--seed-demo'))) {
  await db.tx((t) => seedReference(t));
  console.log('Datos de referencia cargados (actividades, categorías y reglas).');
} else if (empty) {
  console.log('La base no tiene datos de referencia: se cargarán al primer arranque del servidor, o ejecuta con --seed.');
}
await ensureAdmin(db, config);
const tables = await db.get("SELECT COUNT(*) AS n FROM information_schema.tables WHERE table_schema = 'public'");
console.log(`Tablas en el esquema public: ${tables.n}`);
await db.close();
