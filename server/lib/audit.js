// Bitácora de auditoría (solo inserción, protegida por triggers), avisos y log estructurado.

/** details no debe contener datos personales ni contenido de documentos. */
export async function audit(db, actorId, action, entity, entityId, details) {
  await db.run('INSERT INTO audit_logs (actor_id, action, entity, entity_id, details) VALUES (?,?,?,?,?)',
    actorId ?? null, action, entity, entityId == null ? null : String(entityId), details ? JSON.stringify(details) : null);
}

export async function notify(db, userId, message, link) {
  await db.run('INSERT INTO notifications (user_id, message, link) VALUES (?,?,?)', userId, message, link ?? null);
}

export function log(level, msg, fields = {}) {
  if (process.env.NODE_ENV === 'test' && level !== 'error') return;
  process.stdout.write(JSON.stringify({ t: new Date().toISOString(), level, msg, ...fields }) + '\n');
}
