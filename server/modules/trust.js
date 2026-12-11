// Puntaje (0–100) y niveles de confianza del vendedor.
//
// Principios:
//  - Nadie queda bloqueado por no tener documentos: el puntaje solo sube cuando hay hechos verificados.
//  - Solo suman eventos verificados por la plataforma (nunca autodeclaraciones, salvo la declaración
//    de transparencia, que es un compromiso explícito revisado por una persona).
//  - "Formalizado" exige TODOS los requisitos obligatorios aplicables a su actividad, además del puntaje.
//  - Los niveles describen lo que la plataforma revisó. No son una certificación del Estado.
import { now } from '../db.js';
import { audit, notify } from '../lib/audit.js';

export const BLOCKS = { presence: 15, identity: 20, trust: 20, formalization: 45 };
export const THRESHOLDS = { on_the_way: 55, formalized: 75 };
export const LEVELS = ['registered', 'verified', 'on_the_way', 'formalized'];
export const LEVEL_LABELS = { registered: 'Registrado', verified: 'Verificado', on_the_way: 'En camino', formalized: 'Formalizado' };

const WEIGHT = { mandatory: 3, conditional: 2, recommended: 1 };
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

/**
 * Cálculo puro. facts: hechos de la cuenta; evaluation: resultado de evaluate() del motor de requisitos.
 * Devuelve puntaje, nivel, desglose por bloque y los próximos pasos que más puntos dan.
 */
export function computeTrust({ facts, evaluation }) {
  const items = [];
  const add = (block, code, label, max, points, action) => items.push({ block, code, label, max, points: Math.round(points * 10) / 10, done: points >= max - 1e-9, action });

  // ── Presencia (15) ──
  add('presence', 'phone', 'Celular verificado', 5, facts.phoneVerified ? 5 : 0, '#/prestador/carnet');
  add('presence', 'photo', 'Foto de perfil', 3, facts.hasPhoto ? 3 : 0, '#/prestador/carnet');
  add('presence', 'offer', 'Lista de precios publicada', 5, facts.offers > 0 ? 5 : 0, '#/prestador/experiencias');
  add('presence', 'description', 'Descripción de tu negocio', 2, (facts.descriptionLength || 0) >= 20 ? 2 : 0, '#/prestador/perfil');

  // ── Identidad (20) ──
  const identity = evaluation.results.find((r) => r.code === 'GEN-IDENT');
  const identityApproved = !!identity && identity.applies && identity.status === 'approved';
  add('identity', 'identity', 'Identidad verificada por una persona', 20, identityApproved ? 20 : 0, '#/prestador/ruta');

  // ── Confianza (20) ──
  add('trust', 'reviews', 'Reseñas de clientes', 10, Math.min(10, (facts.reviews || 0) * 3), '#/prestador/resenas');
  add('trust', 'responses', 'Respondes las solicitudes', 5, (facts.responded || 0) > 0 ? 5 : 0, '#/prestador/solicitudes');
  add('trust', 'clean', 'Buen historial (sin reseñas ocultas por moderación)', 5, (facts.hiddenReviews || 0) === 0 ? 5 : 0, null);

  // ── Formalización (45): requisitos aplicables con evidencia, ponderados por obligatoriedad ──
  const rules = evaluation.results.filter((r) => r.applies && r.code !== 'GEN-IDENT' && r.evidence_type !== 'none' && WEIGHT[r.level]);
  const total = rules.reduce((s, r) => s + WEIGHT[r.level], 0);
  for (const r of rules) {
    const max = total ? (BLOCKS.formalization * WEIGHT[r.level]) / total : 0;
    add('formalization', r.code, r.name, max, r.status === 'approved' ? max : 0, '#/prestador/ruta');
  }

  const score = clamp(Math.round(items.reduce((s, i) => s + i.points, 0)), 0, 100);
  const gateOk = evaluation.generalBlockers.length === 0 && Object.values(evaluation.byActivity).every((a) => a.eligible);

  let level = 'registered';
  if (identityApproved) level = 'verified';
  if (identityApproved && score >= THRESHOLDS.on_the_way) level = 'on_the_way';
  if (gateOk && score >= THRESHOLDS.formalized) level = 'formalized';

  const blocks = Object.fromEntries(Object.keys(BLOCKS).map((b) => {
    const list = items.filter((i) => i.block === b);
    return [b, { max: BLOCKS[b], points: Math.round(list.reduce((s, i) => s + i.points, 0)) }];
  }));
  const next = items.filter((i) => !i.done && i.max - i.points >= 1).sort((a, b) => (b.max - b.points) - (a.max - a.points)).slice(0, 3)
    .map((i) => ({ code: i.code, label: i.label, gain: Math.round(i.max - i.points), action: i.action }));
  const nextLevel = level === 'formalized' ? null : LEVELS[LEVELS.indexOf(level) + 1];
  return { score, level, nextLevel, blocks, items, next, identityApproved, gateOk };
}

/** Hechos de la cuenta que alimentan el puntaje. */
export async function loadFacts(db, provider) {
  const u = await db.get('SELECT phone_verified_at FROM users WHERE id = ?', provider.user_id);
  const q = (sql) => db.get(sql, provider.id).then((r) => r.n);
  return {
    phoneVerified: !!u?.phone_verified_at,
    hasPhoto: (await q('SELECT COUNT(*) AS n FROM vendor_photos WHERE provider_id = ?')) > 0,
    offers: await q("SELECT COUNT(*) AS n FROM experiences WHERE provider_id = ? AND status = 'published'"),
    descriptionLength: (provider.public_description || '').trim().length,
    reviews: await q("SELECT COUNT(*) AS n FROM reviews WHERE provider_id = ? AND status = 'visible'"),
    hiddenReviews: await q("SELECT COUNT(*) AS n FROM reviews WHERE provider_id = ? AND status = 'hidden'"),
    responded: await q("SELECT COUNT(*) AS n FROM contact_requests WHERE provider_id = ? AND status <> 'sent'"),
  };
}

/** Calcula y guarda puntaje y nivel; registra y avisa los cambios de nivel. */
export async function applyTrust(db, ev, actorId = null) {
  const { provider, evaluation } = ev;
  const report = computeTrust({ facts: await loadFacts(db, provider), evaluation });
  if (report.score !== provider.score || report.level !== provider.trust_level) {
    const changed = report.level !== provider.trust_level;
    await db.run('UPDATE provider_profiles SET score = ?, trust_level = ?, level_since = ? WHERE id = ?',
      report.score, report.level, changed ? now() : provider.level_since, provider.id);
    if (changed) {
      await audit(db, actorId, 'trust.level_changed', 'provider_profile', provider.id, { from: provider.trust_level, to: report.level, score: report.score });
      if (LEVELS.indexOf(report.level) > LEVELS.indexOf(provider.trust_level)) {
        await notify(db, provider.user_id, `¡Subiste al nivel ${LEVEL_LABELS[report.level]}! Tu carnet ya lo muestra.`, '#/prestador/carnet');
      }
    }
  }
  return report;
}
