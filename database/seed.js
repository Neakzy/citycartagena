// Datos de demostración FICTICIOS. Ningún prestador, persona, número de RNT ni teléfono es real.
// Las aprobaciones de requisitos son SIMULADAS y no acreditan habilitación real.
// Uso: `npm run seed` (borra la base local y la evidencia privada y recarga la demo).
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { dropAll } from '../server/db.js';
import { hashPassword, randomToken, sha256 } from '../server/lib/security.js';
import { ACTIVITIES, CATEGORIES } from '../server/modules/catalog.js';
import { insertRule, syncComplianceItems, recomputeProvider, currentRules, defaultExpiry } from '../server/modules/requirements.js';
import { INITIAL_RULES } from './seeds/rules.js';

export const DEMO_PASSWORD = process.env.DEMO_PASSWORD || 'demo-cartagena';
export const DEMO_ACCOUNTS = [
  { email: 'turista@demo.local', name: 'Ana (turista demo)', roles: ['tourist'] },
  { email: 'prestador@demo.local', name: 'Rosa (prestadora demo)', roles: ['tourist', 'provider'] },
  { email: 'prestador2@demo.local', name: 'Julio (prestador demo)', roles: ['tourist', 'provider'] },
  { email: 'revisor@demo.local', name: 'Revisor documental demo', roles: ['document_reviewer'] },
  { email: 'asesor@demo.local', name: 'Asesora de formalización demo', roles: ['formalization_advisor'] },
  { email: 'editor@demo.local', name: 'Editor de contenidos demo', roles: ['content_editor'] },
  { email: 'moderador@demo.local', name: 'Moderador demo', roles: ['moderator'] },
];

const SIMULATED = 'Aprobación SIMULADA para datos de demostración. No acredita habilitación real ni sustituye la consulta en registros oficiales.';
const DAY = 86400_000;

async function user(db, email, name, roles, password) {
  const id = Number((await db.run('INSERT INTO users (email, password_hash, display_name, is_demo) VALUES (?,?,?,1) RETURNING id', email, hashPassword(password), name)).id);
  for (const r of roles) (await db.run('INSERT INTO user_roles (user_id, role) VALUES (?,?)', id, r));
  (await db.run("INSERT INTO consents (user_id, purpose, policy_version, granted) VALUES (?, 'account', 'demo', 1)", id));
  return id;
}

async function provider(db, userId, p) {
  const id = Number((await db.run(`INSERT INTO provider_profiles (user_id, business_name, public_description, zone, community_based, public_rnt_number, diagnosis_json, is_demo)
    VALUES (?,?,?,?,?,?,?,1) RETURNING id`, userId, p.name, p.description, p.zone, p.community ? 1 : 0, p.rnt ?? null, p.answers ? JSON.stringify(p.answers) : null)).id);
  for (const a of p.activities) (await db.run('INSERT INTO provider_activities (provider_id, activity_code) VALUES (?,?)', id, a));
  await syncComplianceItems(db, id);
  return id;
}

/** Marca ítems como aprobados (simulado), corregir o enviados, dejando historial de revisión. */
async function setItems(db, providerId, reviewerId, userId, map) {
  const rules = await currentRules(db);
  for (const [code, state] of Object.entries(map)) {
    const rule = rules.find((r) => r.code === code);
    const item = (await db.get('SELECT * FROM provider_compliance_items WHERE provider_id = ? AND rule_id = ?', providerId, rule.rule_id));
    if (!item) throw new Error(`Seed: ${code} no aplica al prestador ${providerId}`);
    let evId;
    if (state === 'submitted_file') {
      const buf = Buffer.from(`%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj 2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj 3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 300 120]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>endobj 4 0 obj<</Length 66>>stream\nBT /F1 12 Tf 20 60 Td (DOCUMENTO DEMO - SIN VALIDEZ - DATOS FICTICIOS) Tj ET\nendstream endobj 5 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n`);
      evId = Number((await db.run(`INSERT INTO evidence_files (compliance_item_id, provider_id, kind, original_name, mime, size_bytes, sha256, version, uploaded_by) VALUES (?,?,?,?,?,?,?,1,?) RETURNING id`, item.id, providerId, 'file', 'documento-demo.pdf', 'application/pdf', buf.length, sha256(buf), userId)).id);
      await db.run('INSERT INTO evidence_blobs (evidence_id, data) VALUES (?, ?)', evId, buf);
      (await db.run("UPDATE provider_compliance_items SET status='submitted' WHERE id=?", item.id));
      continue;
    }
    evId = Number((await db.run(`INSERT INTO evidence_files (compliance_item_id, provider_id, kind, declaration_text, version, uploaded_by) VALUES (?,?,'declaration',?,1,?) RETURNING id`, item.id, providerId, 'EVIDENCIA SIMULADA (datos de demostración).', userId)).id);
    if (state === 'approved') {
      const exp = defaultExpiry(rule);
      (await db.run('INSERT INTO evidence_reviews (evidence_id, compliance_item_id, rule_version, reviewer_id, decision, reason) VALUES (?,?,?,?,?,?)', evId, item.id, rule.version, reviewerId, 'approved', SIMULATED));
      (await db.run("UPDATE provider_compliance_items SET status='approved', expires_at=?, last_reason=? WHERE id=?", exp, SIMULATED, item.id));
    } else if (state === 'corrections_required') {
      const reason = 'DEMO: el documento está borroso y no se lee la fecha de vigencia. Sube una foto más nítida o el PDF original.';
      (await db.run('INSERT INTO evidence_reviews (evidence_id, compliance_item_id, rule_version, reviewer_id, decision, reason) VALUES (?,?,?,?,?,?)', evId, item.id, rule.version, reviewerId, 'corrections_required', reason));
      (await db.run("UPDATE provider_compliance_items SET status='corrections_required', last_reason=? WHERE id=?", reason, item.id));
    }
  }
}

const EXP_DEFAULTS = {
  price_notes: '', requirements: '', recommendations: '', availability_note: '', languages: 'Español', max_group_size: 10,
  cancellation_policy: 'Avisa con 24 horas de anticipación para reprogramar sin costo. Condiciones finales acordadas directamente con el prestador.',
};
async function experience(db, providerId, e, publish = true) {
  const x = { ...EXP_DEFAULTS, ...e };
  return Number((await db.run(`INSERT INTO experiences (provider_id, category_code, title, description, price_amount, price_unit, price_notes, includes, excludes, extra_costs,
      duration_minutes, zone, meeting_point, requirements, recommendations, cancellation_policy, availability_note, max_group_size, languages, community_based, status, is_demo, published_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,1,?) RETURNING id`, providerId, x.category, x.title, x.description, x.price, x.unit, x.price_notes, x.includes, x.excludes, x.extra_costs,
    x.duration, x.zone, x.meeting_point, x.requirements, x.recommendations, x.cancellation_policy, x.availability_note, x.max_group_size, x.languages, x.community ? 1 : 0,
    publish ? 'published' : 'draft', publish ? new Date(Date.now() - Math.floor(Math.random() * 20) * DAY).toISOString() : null)).id);
}

async function closedRequestWithReview(db, { experienceId, providerId, touristId, providerUserId, rating, comment, daysAgo }) {
  const at = new Date(Date.now() - daysAgo * DAY).toISOString();
  const id = Number((await db.run(`INSERT INTO contact_requests (experience_id, provider_id, tourist_id, group_size, message, status, provider_marked_done, tourist_confirmed_done, created_at, updated_at)
    VALUES (?,?,?,?,?,'closed',1,1,?,?) RETURNING id`, experienceId, providerId, touristId, 2, 'Hola, ¿tienen cupo para dos personas? (demo)', at, at)).id);
  const ev = (...a) => db.run('INSERT INTO contact_request_events (request_id, actor_id, event, from_status, to_status, message, created_at) VALUES (?,?,?,?,?,?,?)', ...a);
  await ev(id, touristId, 'created', null, 'sent', 'Hola, ¿tienen cupo para dos personas? (demo)', at);
  await ev(id, providerUserId, 'accept', 'sent', 'accepted', null, at);
  await ev(id, providerUserId, 'mark_done', 'accepted', 'accepted', null, at);
  await ev(id, touristId, 'confirm_done', 'accepted', 'closed', null, at);
  (await db.run(`INSERT INTO reviews (experience_id, provider_id, tourist_id, contact_request_id, rating, comment, verification, created_at) VALUES (?,?,?,?,?,?,'interaction_confirmed_by_both',?)`, experienceId, providerId, touristId, id, rating, comment, at));
}

/** Datos de referencia (actividades, categorías y reglas versionadas). Es lo único que necesita una base de producción. */
export async function seedReference(t) {
  for (const a of ACTIVITIES) (await t.run('INSERT INTO activities (code, name, description) VALUES (?,?,?)', a.code, a.name, a.description));
  for (const c of CATEGORIES) (await t.run('INSERT INTO experience_categories (code, name, required_activity) VALUES (?,?,?)', c.code, c.name, c.required_activity));
  for (const r of INITIAL_RULES) await insertRule(t, r);
}

/** Carga la demo (con datos de referencia) sobre una base RECIÉN creada (vacía). */
export async function seedDemo(db, config) {
  await db.tx(async (t) => {
    await seedReference(t);

    const ids = {};
    const demoPassword = process.env.DEMO_PASSWORD || DEMO_PASSWORD; // se lee aquí: .env ya está cargado
    for (const a of DEMO_ACCOUNTS) ids[a.email] = await user(t, a.email, a.name, a.roles, demoPassword);
    const rnd = () => randomToken(16); // cuentas sin acceso público
    const owners = {
      manglar: await user(t, 'manglar@demo.invalid', 'Prestador demo (Manglar)', ['tourist', 'provider'], rnd()),
      crespo: await user(t, 'crespo@demo.invalid', 'Prestador demo (Crespo)', ['tourist', 'provider'], rnd()),
      marbella: await user(t, 'marbella@demo.invalid', 'Prestador demo (Marbella)', ['tourist', 'provider'], rnd()),
      tierrabomba: await user(t, 'tierrabomba@demo.invalid', 'Prestadora demo (Tierra Bomba)', ['tourist', 'provider'], rnd()),
      getsemani: await user(t, 'getsemani@demo.invalid', 'Prestador demo (Getsemaní)', ['tourist', 'provider'], rnd()),
      luis: await user(t, 'luis@demo.invalid', 'Luis (vendedor informal demo)', ['tourist', 'provider'], rnd()),
      tourist2: await user(t, 'viajero@demo.invalid', 'Carlos (turista demo)', ['tourist'], rnd()),
      tourist3: await user(t, 'viajera@demo.invalid', 'Laura (turista demo)', ['tourist'], rnd()),
    };
    // Celulares FICTICIOS (el prefijo 57 seguido de ceros no corresponde a ningún celular real)
    const fakePhones = [[ids['prestador@demo.local'], '570000000001'], [ids['prestador2@demo.local'], '570000000002'], [owners.manglar, '570000000003'], [owners.crespo, '570000000004'], [owners.marbella, '570000000005'], [owners.getsemani, '570000000007'], [owners.luis, '570000000008']];
    for (const [uid, ph] of fakePhones) await t.run('UPDATE users SET phone = ?, phone_verified_at = ? WHERE id = ?', ph, new Date().toISOString(), uid);
    const reviewer = ids['revisor@demo.local'];

    // 1. Gastronomía comunitaria en La Boquilla — publicado (cumplimiento simulado)
    const p1 = await provider(t, ids['prestador@demo.local'], {
      name: 'Sabores de La Boquilla (demo)', zone: 'La Boquilla', community: true, activities: ['gastronomia'],
      description: 'Colectivo ficticio de cocineras del barrio que comparte la cocina del pescado y el coco. Perfil de demostración.',
      answers: { operates_as_business: 'no', has_rnt: 'no', gastro_rnt_threshold: 'no' },
    });
    await setItems(t, p1, reviewer, ids['prestador@demo.local'], { 'GEN-IDENT': 'approved', 'GEN-TRANSPARENCIA': 'approved', 'GAST-MANIPULACION': 'approved' });
    const e1 = await experience(t, p1, {
      category: 'gastronomia', zone: 'La Boquilla', community: true, title: 'Almuerzo de pescado frito con cocineras del barrio',
      description: 'Almuerzo tradicional en una casa del barrio: pescado del día frito, arroz con coco, patacón y ensalada, con la historia de la pesca artesanal contada por quienes la viven.',
      price: 45000, unit: 'per_person', includes: 'Almuerzo completo, bebida natural (limonada o jugo), conversación con las cocineras.',
      excludes: 'Transporte hasta La Boquilla, bebidas alcohólicas, propinas.', extra_costs: 'Bebidas adicionales según consumo (se informan en el lugar).',
      duration: 120, meeting_point: 'Entrada principal del barrio, frente a la cancha (punto demo).', recommendations: 'Avisa alergias alimentarias al enviar tu solicitud.',
      availability_note: 'Mediodía, de martes a domingo (informativo).',
    });
    await experience(t, p1, {
      category: 'gastronomia', zone: 'La Boquilla', community: true, title: 'Taller de arroz con coco y patacón',
      description: 'Aprende a preparar arroz con coco titoté y patacón paso a paso, desde rallar el coco hasta servir. Te llevas las recetas escritas.',
      price: 60000, unit: 'per_person', includes: 'Ingredientes, delantal, recetas impresas y degustación.', excludes: 'Transporte, bebidas alcohólicas.',
      extra_costs: 'Ninguno conocido.', duration: 180, meeting_point: 'Casa de la cocinera anfitriona (se comparte al aceptar la solicitud).', max_group_size: 8,
    });

    // 2. Náutica + naturaleza en el manglar — publicado (varios requisitos náuticos simulados)
    const p2 = await provider(t, owners.manglar, {
      name: 'Manglar Vivo (demo)', zone: 'La Boquilla', community: true, activities: ['nautica', 'recreativa'],
      description: 'Grupo ficticio de guías comunitarios del manglar. Perfil de demostración.',
      answers: { operates_as_business: 'yes', has_rnt: 'yes', own_vessel: 'no' },
    });
    await setItems(t, p2, reviewer, owners.manglar, { 'GEN-IDENT': 'approved', 'GEN-TRANSPARENCIA': 'approved', 'NAUT-RNT': 'approved', 'NAUT-OPERADOR': 'approved', 'NAUT-TRIPULACION': 'approved', 'RECR-RNT': 'approved', 'NAUT-SEGURIDAD': 'approved' });
    const e3 = await experience(t, p2, {
      category: 'nautica', zone: 'La Boquilla', community: true, title: 'Recorrido en canoa por los túneles de manglar',
      description: 'Paseo en canoa de remo por los caños y túneles de manglar de la ciénaga, con explicación sobre el ecosistema, la pesca artesanal y las aves.',
      price: 70000, unit: 'per_person', includes: 'Canoa con remero, chaleco salvavidas, guía comunitario.', excludes: 'Transporte hasta el punto de encuentro, alimentación.',
      extra_costs: 'Ninguno conocido.', duration: 150, meeting_point: 'Muelle comunitario de la ciénaga (punto demo).', requirements: 'Saber permanecer sentado 2 horas. Menores acompañados por un adulto.',
      recommendations: 'Lleva gorra, bloqueador y repelente.', max_group_size: 6, availability_note: 'Mañanas, según marea (informativo).',
    });
    await experience(t, p2, {
      category: 'naturaleza', zone: 'La Boquilla', community: true, title: 'Caminata de avistamiento de aves en el borde del manglar',
      description: 'Caminata suave al amanecer para observar aves del manglar con binoculares y una guía de identificación hecha por la comunidad.',
      price: 40000, unit: 'per_person', includes: 'Guía, préstamo de binoculares, guía impresa de aves.', excludes: 'Alimentación, transporte.',
      extra_costs: 'Ninguno conocido.', duration: 120, meeting_point: 'Muelle comunitario de la ciénaga (punto demo).', recommendations: 'Ropa clara y zapatos cerrados.',
    });

    // 3. Guianza en Crespo — publicado
    const p3 = await provider(t, owners.crespo, {
      name: 'Caminantes de Crespo (demo)', zone: 'Crespo', community: false, activities: ['guianza'], rnt: 'DEMO-0000',
      description: 'Guía ficticio que cuenta la historia barrial de Crespo. Perfil de demostración; el número de RNT mostrado es ficticio.',
      answers: { operates_as_business: 'yes', has_rnt: 'yes' },
    });
    await setItems(t, p3, reviewer, owners.crespo, { 'GEN-IDENT': 'approved', 'GEN-TRANSPARENCIA': 'approved', 'GEN-RUT': 'approved', 'GEN-MERCANTIL': 'approved', 'GUIA-TARJETA': 'approved', 'GUIA-RNT': 'approved' });
    await experience(t, p3, {
      category: 'cultura_historia', zone: 'Crespo', title: 'Caminata de historia barrial: Crespo y su frente de mar',
      description: 'Recorrido a pie por Crespo: cómo nació el barrio, sus casas republicanas, la relación con el mar y las transformaciones recientes del frente costero.',
      price: 35000, unit: 'per_person', includes: 'Guía durante el recorrido, agua.', excludes: 'Alimentación, transporte.', extra_costs: 'Ninguno conocido.',
      duration: 150, meeting_point: 'Parque principal de Crespo (punto demo).', recommendations: 'Lleva sombrero; recorrido a pleno sol.', languages: 'Español, inglés básico',
    });

    // 4. Experiencia comunitaria en Marbella — publicado
    const p4 = await provider(t, owners.marbella, {
      name: 'Tambores de Marbella (demo)', zone: 'Marbella', community: true, activities: ['recreativa'],
      description: 'Colectivo ficticio de música tradicional. Perfil de demostración.',
      answers: { operates_as_business: 'no', has_rnt: 'no' },
    });
    await setItems(t, p4, reviewer, owners.marbella, { 'GEN-IDENT': 'approved', 'GEN-TRANSPARENCIA': 'approved' });
    const e6 = await experience(t, p4, {
      category: 'comunitarias', zone: 'Marbella', community: true, title: 'Taller de tambor y bullerengue en comunidad',
      description: 'Taller práctico de ritmos tradicionales del Caribe: tambor alegre, llamador, palmas y canto de bullerengue con músicos del barrio.',
      price: 50000, unit: 'per_person', includes: 'Préstamo de instrumentos, taller de 2 horas, bebida.', excludes: 'Transporte.', extra_costs: 'Ninguno conocido.',
      duration: 120, meeting_point: 'Casa cultural del barrio (punto demo).', max_group_size: 12,
    });

    // 5. Prestador elegible SIN experiencias publicadas (para demostrar el paso de publicar)
    const p5 = await provider(t, ids['prestador2@demo.local'], {
      name: 'Café y Cuentos de Manga (demo)', zone: 'Manga', community: false, activities: ['gastronomia'],
      description: 'Pequeño café ficticio de barrio con dulces típicos. Perfil de demostración.',
      answers: { operates_as_business: 'yes', has_rnt: 'no', gastro_rnt_threshold: 'no' },
    });
    await setItems(t, p5, reviewer, ids['prestador2@demo.local'], { 'GEN-IDENT': 'approved', 'GEN-TRANSPARENCIA': 'approved' });
    await experience(t, p5, {
      category: 'gastronomia', zone: 'Manga', title: 'Tarde de café y dulces típicos en Manga',
      description: 'Degustación de café colombiano y dulces cartageneros (cocadas, alegrías, enyucado) con historias de las casas antiguas de Manga.',
      price: 30000, unit: 'per_person', includes: 'Dos bebidas de café y degustación de 4 dulces.', excludes: 'Transporte.', extra_costs: 'Ninguno conocido.',
      duration: 90, meeting_point: 'Café del prestador en Manga (dirección al aceptar la solicitud).',
    }, false);

    // 6. En proceso con correcciones (NO público)
    const p6 = await provider(t, owners.tierrabomba, {
      name: 'Posada Brisas de Tierra Bomba (demo)', zone: 'Tierra Bomba', community: true, activities: ['alojamiento', 'gastronomia'],
      description: 'Posada ficticia en proceso de formalización. Perfil de demostración.',
      answers: { operates_as_business: 'unsure', has_rnt: 'no', gastro_rnt_threshold: 'unsure' },
    });
    await setItems(t, p6, reviewer, owners.tierrabomba, { 'GEN-TRANSPARENCIA': 'approved', 'ALOJ-RNT': 'corrections_required', 'GEN-IDENT': 'submitted_file' });

    // 7. Zona tradicional (para contrastar el impulso territorial del ranking)
    const p7 = await provider(t, owners.getsemani, {
      name: 'Muros que Hablan Getsemaní (demo)', zone: 'Getsemaní', community: false, activities: ['guianza'],
      description: 'Guía ficticio de arte urbano. Perfil de demostración.',
      answers: { operates_as_business: 'yes', has_rnt: 'yes' },
    });
    await setItems(t, p7, reviewer, owners.getsemani, { 'GEN-IDENT': 'approved', 'GEN-TRANSPARENCIA': 'approved', 'GUIA-TARJETA': 'approved', 'GUIA-RNT': 'approved' });
    await experience(t, p7, {
      category: 'cultura_historia', zone: 'Getsemaní', title: 'Ruta de murales y arte urbano de Getsemaní',
      description: 'Recorrido por calles y plazas de Getsemaní leyendo sus murales: quién los pintó, qué cuentan del barrio y cómo convive el turismo con los vecinos.',
      price: 55000, unit: 'per_person', includes: 'Guía, agua.', excludes: 'Alimentación, transporte.', extra_costs: 'Ninguno conocido.',
      duration: 120, meeting_point: 'Plaza principal de Getsemaní (punto demo).',
    });

    // 8. Vendedor informal SIN ningún documento: aparece y vende igual (nivel "Registrado")
    const p8 = await provider(t, owners.luis, {
      name: 'Coco frío de Don Luis (demo)', zone: 'Bocagrande', community: false, activities: ['gastronomia'],
      description: 'Vendedor ficticio de playa que acaba de registrarse con su celular. Perfil de demostración.', answers: null,
    });
    const quick = { includes: 'A confirmar directamente con el vendedor', excludes: 'A confirmar directamente con el vendedor', extra_costs: 'Consúltalo con el vendedor antes de comprar', duration: 60, meeting_point: 'Donde esté el vendedor: confírmalo con él', cancellation_policy: 'A convenir directamente con el vendedor' };
    await experience(t, p8, { ...quick, category: 'gastronomia', zone: 'Bocagrande', title: 'Coco frío', description: 'Coco frío. A confirmar directamente con el vendedor.', price: 6000, unit: 'per_unit' });
    await experience(t, p8, { ...quick, category: 'gastronomia', zone: 'Bocagrande', title: 'Cocada de panela', description: 'Cocada de panela. A confirmar directamente con el vendedor.', price: 3000, unit: 'per_unit' });
    for (const pid of [p1, p2, p3, p4, p5, p6, p7, p8]) await recomputeProvider(t, pid, null);

    // Interacciones y reseñas (vinculadas a solicitudes cerradas por ambas partes)
    await closedRequestWithReview(t, { experienceId: e3, providerId: p2, touristId: owners.tourist2, providerUserId: owners.manglar, rating: 5, comment: 'Precio igual al publicado y explicaron todo sobre el manglar. (reseña demo)', daysAgo: 12 });
    await closedRequestWithReview(t, { experienceId: e1, providerId: p1, touristId: owners.tourist3, providerUserId: ids['prestador@demo.local'], rating: 4, comment: 'Comida deliciosa y trato cálido. Llegar fue un poco confuso. (reseña demo)', daysAgo: 6 });
    await closedRequestWithReview(t, { experienceId: e6, providerId: p4, touristId: owners.tourist2, providerUserId: owners.marbella, rating: 5, comment: 'Una experiencia muy auténtica con la gente del barrio. (reseña demo)', daysAgo: 3 });
    const open = Number((await t.run(`INSERT INTO contact_requests (experience_id, provider_id, tourist_id, preferred_date, group_size, message) VALUES (?,?,?,?,?,?) RETURNING id`, e1, p1, owners.tourist3, null, 4, '¿Pueden recibirnos a 4 personas el sábado al mediodía? (demo)')).id);
    (await t.run('INSERT INTO contact_request_events (request_id, actor_id, event, to_status, message) VALUES (?,?,?,?,?)', open, owners.tourist3, 'created', 'sent', '¿Pueden recibirnos a 4 personas el sábado al mediodía? (demo)'));

    // Contenido editorial (no se reserva). Textos generales marcados como demo.
    const place = (...a) => t.run('INSERT INTO editorial_places (kind, title, zone, summary, body, source_note, is_demo, created_by) VALUES (?,?,?,?,?,?,1,?)', ...a);
    const editor = ids['editor@demo.local'];
    await place('place', 'Gran Malecón del Mar', 'Otra zona de Cartagena',
      'Obra de espacio público costero de Cartagena: un eje para descubrir los barrios vecinos del frente de mar.',
      'El Gran Malecón del Mar se presenta aquí como punto de interés y eje de descubrimiento, no como un negocio. La plataforma no asocia experiencias comerciales a la obra. Antes de visitarlo, consulta en canales oficiales de la Alcaldía de Cartagena qué tramos están habilitados, horarios y condiciones de acceso.',
      'Contenido demo: verificar tramos, horarios y estado de la obra con fuentes oficiales antes de publicar.', editor);
    await place('place', 'Conoce La Boquilla', 'La Boquilla',
      'Comunidad de tradición pesquera al norte de la ciudad, con playa, ciénaga y manglar.',
      'La Boquilla combina playa, ciénaga y bosque de manglar. Sus habitantes ofrecen cocina tradicional, recorridos en canoa y experiencias culturales. Al visitar, prefiere prestadores que publiquen precios y condiciones claras, y acuerda todo antes de iniciar el servicio.',
      'Texto general de demostración.', editor);
    await place('route', 'Gastronomía cartagenera fuera del centro', 'Otra zona de Cartagena',
      'Pescado frito, arroz con coco, patacón y dulces típicos: dónde probarlos en los barrios.',
      'La cocina cartagenera vive también en los barrios: La Boquilla para el pescado y el coco, Manga para el café y los dulces. Usa el filtro "Gastronomía" del catálogo para ver las experiencias publicadas y sus precios informativos.',
      'Texto general de demostración.', editor);
    await place('news', 'Cómo funciona la verificación en CartagenaConecta', 'Otra zona de Cartagena',
      'Qué significa que un prestador aparezca en el catálogo y qué NO significa.',
      'Para publicar, cada prestador pasa por un diagnóstico y sube evidencias privadas que un revisor humano evalúa según reglas por actividad. Esto es una revisión interna de la plataforma: no es una licencia, permiso, certificación oficial ni acto administrativo. La plataforma no expide RNT ni tarjetas profesionales, y no procesa pagos.',
      'Política de la plataforma.', editor);
    // Formas de pago de las ofertas de ejemplo (variedad realista)
    await t.run("UPDATE experiences SET payment_methods = CASE id % 4 WHEN 0 THEN 'cash' WHEN 1 THEN 'cash,transfer' WHEN 2 THEN 'cash,transfer,card' ELSE 'cash,card' END WHERE is_demo = 1");
  });
}

/** Crea o actualiza la cuenta administradora SOLO si ADMIN_EMAIL y ADMIN_PASSWORD están definidos. */
export async function ensureAdmin(db, config) {
  if (!config.adminEmail || !config.adminPassword) return;
  if (config.adminPassword.length < 12) throw new Error('ADMIN_PASSWORD debe tener al menos 12 caracteres.');
  const existing = (await db.get('SELECT id FROM users WHERE email = ?', config.adminEmail.toLowerCase()));
  const id = existing ? existing.id : Number((await db.run('INSERT INTO users (email, password_hash, display_name) VALUES (?,?,?) RETURNING id', config.adminEmail.toLowerCase(), hashPassword(config.adminPassword), 'Administración')).id);
  (await db.run("INSERT INTO user_roles (user_id, role) VALUES (?, 'admin') ON CONFLICT DO NOTHING", id));
}

// CLI: npm run seed  → borra SOLO las tablas de la app y recarga la demo.
// Contra una base remota (DATABASE_URL) exige confirmación explícita: npm run seed -- --yes
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { loadConfig } = await import('../server/config.js');
  const { openDb } = await import('../server/db.js');
  const config = loadConfig();
  if (config.databaseUrl && !process.argv.includes('--yes')) {
    console.error('DATABASE_URL apunta a una base remota. Esto BORRA las tablas de CartagenaConecta y recarga la demo.\nSi estás seguro, ejecuta: npm run seed -- --yes');
    process.exit(1);
  }
  const db = await openDb(config);
  await dropAll(db);
  await seedDemo(db, config);
  await ensureAdmin(db, config);
  await db.close();
  console.log(`Demo cargada en ${config.databaseUrl ? 'la base remota (DATABASE_URL)' : config.pgliteDir}. Contraseña de cuentas demo: ${DEMO_PASSWORD}`);
}
