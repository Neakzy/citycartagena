// Motor de requisitos configurable y versionado + reglas de elegibilidad de publicación.
// Reglas más sensibles del producto: cubiertas por tests/eligibility.test.js
import { now } from '../db.js';
import { audit, notify } from '../lib/audit.js';

const RULE_COLUMNS = `rv.name, rv.description, rv.why_text, rv.activity_code, rv.level, rv.condition_json, rv.blocks_publication,
  rv.legal_basis, rv.article, rv.authority, rv.official_url, rv.classification, rv.evidence_type, rv.expected_evidence,
  rv.verification_method, rv.verifier_role, rv.evidence_validity_days, rv.expiry_policy, rv.verified_on, rv.effective_from, rv.change_reason, rv.version`;

/** Reglas activas con su versión vigente. */
export async function currentRules(db) {
  const rows = await db.all(`SELECT r.id AS rule_id, r.code, ${RULE_COLUMNS}
    FROM requirement_rules r JOIN requirement_rule_versions rv ON rv.rule_id = r.id AND rv.version = r.current_version
    WHERE r.active = 1 ORDER BY r.code`);
  return rows.map((r) => ({ ...r, condition: r.condition_json ? JSON.parse(r.condition_json) : null }));
}

export async function insertRule(db, rule, actorId = null) {
  const { id } = await db.run('INSERT INTO requirement_rules (code, current_version) VALUES (?, 1) RETURNING id', rule.code);
  await insertRuleVersion(db, id, 1, rule, actorId, rule.change_reason || 'Versión inicial');
  return id;
}

async function insertRuleVersion(db, ruleId, version, r, actorId, reason) {
  await db.run(`INSERT INTO requirement_rule_versions (rule_id, version, name, description, why_text, activity_code, level, condition_json,
      blocks_publication, legal_basis, article, authority, official_url, classification, evidence_type, expected_evidence,
      verification_method, verifier_role, evidence_validity_days, expiry_policy, verified_on, effective_from, change_reason, created_by)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
  ruleId, version, r.name, r.description, r.why_text, r.activity_code, r.level,
  r.condition ? JSON.stringify(r.condition) : null, r.blocks_publication ? 1 : 0,
  r.legal_basis ?? null, r.article ?? null, r.authority ?? null, r.official_url ?? null, r.classification,
  r.evidence_type, r.expected_evidence, r.verification_method, r.verifier_role || 'document_reviewer',
  r.evidence_validity_days ?? null, r.expiry_policy || 'days', r.verified_on ?? null, r.effective_from || now().slice(0, 10), reason, actorId);
}

/**
 * ¿Aplica la regla a este prestador? Función pura.
 * - Debe coincidir la actividad ('*' aplica a todos).
 * - Si tiene condición, la respuesta del diagnóstico debe estar en la lista; sin respuesta → aplica (conservador).
 */
export function ruleApplies(rule, activities, answers) {
  if (rule.activity_code !== '*' && !activities.includes(rule.activity_code)) return { applies: false, reason: 'No corresponde a tus actividades.' };
  const cond = rule.condition;
  if (cond) {
    const answer = answers?.[cond.question];
    if (answer === undefined) return { applies: true, reason: 'Falta responder el diagnóstico; se asume que aplica.' };
    if (!cond.in.includes(answer)) return { applies: false, reason: 'Según tus respuestas del diagnóstico, no aplica.' };
    if (answer === 'unsure') return { applies: true, reason: 'Respondiste "no estoy seguro/a": requiere revisión con un asesor.', needsAdvice: true };
  }
  return { applies: true, reason: null };
}

/**
 * Fecha de vencimiento por defecto de una evidencia aprobada.
 * 'rnt_annual': el RNT se renueva entre el 1 de enero y el 31 de marzo de cada año
 * (Decreto 1074 de 2015, art. 2.2.4.1.3.1, modificado por el Decreto 1836 de 2021).
 */
export function defaultExpiry(rule, at = new Date()) {
  if (rule.expiry_policy === 'rnt_annual') {
    return new Date(`${at.getUTCFullYear() + 1}-03-31T23:59:59-05:00`).toISOString();
  }
  if (rule.evidence_validity_days) return new Date(at.getTime() + rule.evidence_validity_days * 86400_000).toISOString();
  return null;
}

/** Estado efectivo de un ítem considerando vencimiento. */
export function effectiveStatus(item, at = new Date()) {
  if (!item) return 'pending';
  if (item.status === 'approved' && item.expires_at && new Date(item.expires_at) < at) return 'expired';
  return item.status;
}

/**
 * Evaluación pura: dado reglas, actividades, respuestas e ítems, calcula qué bloquea y qué actividades
 * están habilitadas internamente para publicar. 'informative' nunca bloquea; 'recommended' tampoco.
 */
export function evaluate({ rules, activities, answers, items, at = new Date() }) {
  const byRule = new Map(items.map((i) => [i.rule_id, i]));
  const results = rules.map((rule) => {
    const ap = ruleApplies(rule, activities, answers);
    const item = byRule.get(rule.rule_id);
    const status = ap.applies ? effectiveStatus(item, at) : 'not_applicable';
    const blocking = ap.applies && rule.blocks_publication === 1 && status !== 'approved';
    return { ...rule, applies: ap.applies, applies_reason: ap.reason, needs_advice: !!ap.needsAdvice, status, blocking, item };
  });
  const generalBlocking = results.filter((r) => r.blocking && r.activity_code === '*');
  const byActivity = {};
  for (const a of activities) {
    const blockers = results.filter((r) => r.blocking && r.activity_code === a);
    byActivity[a] = { eligible: generalBlocking.length === 0 && blockers.length === 0, blockers: blockers.map((b) => b.code) };
  }
  return {
    results,
    generalBlockers: generalBlocking.map((b) => b.code),
    byActivity,
    eligibleAny: Object.values(byActivity).some((v) => v.eligible),
  };
}

/** ¿Puede publicarse una experiencia de esta categoría? */
export function canPublishCategory(evaluation, requiredActivity) {
  if (evaluation.generalBlockers.length) return { ok: false, reason: 'Faltan requisitos generales obligatorios.' };
  if (!requiredActivity) return { ok: true };
  const a = evaluation.byActivity[requiredActivity];
  if (!a) return { ok: false, reason: 'Esta categoría requiere una actividad que no tienes registrada en tu perfil.' };
  if (!a.eligible) return { ok: false, reason: `Faltan requisitos obligatorios de la actividad: ${a.blockers.join(', ')}.` };
  return { ok: true };
}

// ───────────── Acceso a datos ─────────────

export async function loadProviderContext(db, providerId) {
  const provider = await db.get('SELECT * FROM provider_profiles WHERE id = ?', providerId);
  if (!provider) return null;
  const activities = (await db.all('SELECT activity_code FROM provider_activities WHERE provider_id = ?', providerId)).map((r) => r.activity_code);
  const answers = provider.diagnosis_json ? JSON.parse(provider.diagnosis_json) : null;
  const items = await db.all('SELECT * FROM provider_compliance_items WHERE provider_id = ?', providerId);
  return { provider, activities, answers, items };
}

export async function evaluateProvider(db, providerId) {
  const ctx = await loadProviderContext(db, providerId);
  if (!ctx) return null;
  return { ...ctx, evaluation: evaluate({ rules: await currentRules(db), activities: ctx.activities, answers: ctx.answers || {}, items: ctx.items }) };
}

/** Crea ítems de cumplimiento faltantes para reglas aplicables (no borra historial). */
export async function syncComplianceItems(db, providerId) {
  const ctx = await loadProviderContext(db, providerId);
  const rules = await currentRules(db);
  const existing = new Set(ctx.items.map((i) => i.rule_id));
  for (const rule of rules) {
    if (existing.has(rule.rule_id) || rule.evidence_type === 'none') continue;
    if (ruleApplies(rule, ctx.activities, ctx.answers || {}).applies) {
      await db.run("INSERT INTO provider_compliance_items (provider_id, rule_id, rule_version, status) VALUES (?,?,?,'pending')", providerId, rule.rule_id, rule.version);
    }
  }
}

/**
 * Recalcula el estado del prestador a partir de la evaluación y suspende experiencias publicadas
 * que hayan perdido su habilitación interna (requisito vencido, rechazado o regla cambiada).
 */
export async function recomputeProvider(db, providerId, actorId = null) {
  const ev = await evaluateProvider(db, providerId);
  if (!ev) return null;
  const { provider, evaluation, answers } = ev;
  const ts = now();

  // Persistir vencimientos detectados
  for (const r of evaluation.results) {
    if (r.status === 'expired' && r.item?.status === 'approved') {
      await db.run("UPDATE provider_compliance_items SET status='expired', last_reason=?, updated_at=? WHERE id=?",
        'La evidencia venció. Sube una versión vigente.', ts, r.item.id);
      await audit(db, actorId, 'compliance.expired', 'provider_compliance_item', r.item.id, { rule: r.code });
      await notify(db, provider.user_id, `Tu evidencia "${r.name}" venció. Súbela de nuevo para mantener tus publicaciones.`, '#/prestador/ruta');
    }
  }

  // Suspender experiencias publicadas cuya categoría ya no es publicable
  const published = await db.all(`SELECT e.id, e.title, c.required_activity FROM experiences e JOIN experience_categories c ON c.code = e.category_code
    WHERE e.provider_id = ? AND e.status = 'published'`, providerId);
  let autoSuspended = 0;
  for (const e of published) {
    const check = canPublishCategory(evaluation, e.required_activity);
    if (!check.ok || provider.manually_suspended) {
      await db.run("UPDATE experiences SET status='suspended', suspended_reason=?, updated_at=? WHERE id=?",
        provider.manually_suspended ? 'Prestador suspendido por administración.' : `Suspensión automática: ${check.reason}`, ts, e.id);
      await audit(db, actorId, 'experience.auto_suspended', 'experience', e.id, { reason: check.reason || 'manual' });
      await notify(db, provider.user_id, `Tu experiencia "${e.title}" se suspendió: ${check.reason || 'suspensión administrativa'}`, '#/prestador/experiencias');
      autoSuspended += 1;
    }
  }

  const items = (await db.all('SELECT status FROM provider_compliance_items WHERE provider_id = ?', providerId)).map((r) => r.status);
  const stillPublished = (await db.get("SELECT COUNT(*) AS n FROM experiences WHERE provider_id = ? AND status = 'published'", providerId)).n;
  const hasSuspended = (await db.get("SELECT COUNT(*) AS n FROM experiences WHERE provider_id = ? AND status = 'suspended'", providerId)).n > 0;
  let status;
  if (provider.manually_suspended) status = 'suspended';
  else if (!answers) status = 'draft';
  else if (evaluation.eligibleAny) status = stillPublished > 0 ? 'published' : 'eligible';
  else if (autoSuspended > 0 || provider.status === 'published' || (provider.status === 'suspended' && hasSuspended)) status = 'suspended';
  else if (items.some((s) => s === 'corrections_required' || s === 'rejected' || s === 'expired')) status = 'corrections_required';
  else if (items.some((s) => s === 'submitted' || s === 'review_required')) status = 'under_review';
  else if (items.some((s) => s === 'approved')) status = 'in_progress';
  else status = 'diagnosis_completed';

  if (status !== provider.status) {
    await db.run('UPDATE provider_profiles SET status = ?, updated_at = ? WHERE id = ?', status, ts, providerId);
    await audit(db, actorId, 'provider.status_changed', 'provider_profile', providerId, { from: provider.status, to: status });
  }
  return { ...ev, status };
}

/**
 * Nueva versión de una regla (las versiones son inmutables). Si requiresRereview, los ítems aprobados
 * pasan a 'review_required' y se recalcula la elegibilidad de los prestadores afectados.
 */
export async function createRuleVersion(db, code, changes, { actorId, reason, requiresRereview }) {
  return db.tx(async (t) => {
    const rule = (await currentRules(t)).find((r) => r.code === code);
    if (!rule) return null;
    const next = { ...rule, ...changes };
    const version = rule.version + 1;
    await insertRuleVersion(t, rule.rule_id, version, next, actorId, reason);
    await t.run('UPDATE requirement_rules SET current_version = ? WHERE id = ?', version, rule.rule_id);
    await audit(t, actorId, 'rule.version_created', 'requirement_rule', code, { from: rule.version, to: version, requiresRereview: !!requiresRereview, reason });
    const affected = (await t.all('SELECT DISTINCT provider_id FROM provider_compliance_items WHERE rule_id = ?', rule.rule_id)).map((r) => r.provider_id);
    if (requiresRereview) {
      const ts = now();
      const items = await t.all("SELECT id, provider_id FROM provider_compliance_items WHERE rule_id = ? AND status = 'approved'", rule.rule_id);
      for (const it of items) {
        await t.run("UPDATE provider_compliance_items SET status='review_required', last_reason=?, updated_at=? WHERE id=?",
          `La regla cambió (v${version}): ${reason}`, ts, it.id);
        const p = await t.get('SELECT user_id FROM provider_profiles WHERE id = ?', it.provider_id);
        await notify(t, p.user_id, `Un requisito cambió y tu evidencia debe revisarse de nuevo: ${next.name}`, '#/prestador/ruta');
      }
    }
    for (const pid of affected) { await syncComplianceItems(t, pid); await recomputeProvider(t, pid, actorId); }
    return { code, version, affectedProviders: affected.length };
  });
}
