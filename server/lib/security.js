// Hash de contraseñas, tokens, firmas de URL y rate limiting en memoria.
import crypto from 'node:crypto';

export function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1 });
  return `scrypt$${salt.toString('hex')}$${hash.toString('hex')}`;
}

export function verifyPassword(password, stored) {
  const [alg, saltHex, hashHex] = String(stored).split('$');
  if (alg !== 'scrypt' || !saltHex || !hashHex) return false;
  const hash = crypto.scryptSync(password, Buffer.from(saltHex, 'hex'), 64, { N: 16384, r: 8, p: 1 });
  const expected = Buffer.from(hashHex, 'hex');
  return expected.length === hash.length && crypto.timingSafeEqual(hash, expected);
}

export const randomToken = (bytes = 32) => crypto.randomBytes(bytes).toString('base64url');
export const sha256 = (v) => crypto.createHash('sha256').update(v).digest('hex');

/** Firma HMAC para URLs temporales de evidencias. */
export function signValue(secret, value) {
  return crypto.createHmac('sha256', secret).update(value).digest('base64url');
}
export function safeEqual(a, b) {
  const ba = Buffer.from(String(a));
  const bb = Buffer.from(String(b));
  return ba.length === bb.length && crypto.timingSafeEqual(ba, bb);
}

/** Rate limiter de ventana fija en memoria (suficiente para un monolito de una instancia). */
export function createRateLimiter() {
  const buckets = new Map();
  setInterval(() => {
    const t = Date.now();
    for (const [k, b] of buckets) if (b.reset < t) buckets.delete(k);
  }, 60_000).unref();
  return function hit(key, limit, windowMs) {
    const t = Date.now();
    let b = buckets.get(key);
    if (!b || b.reset < t) { b = { count: 0, reset: t + windowMs }; buckets.set(key, b); }
    b.count += 1;
    return { allowed: b.count <= limit, retryAfter: Math.ceil((b.reset - t) / 1000) };
  };
}
