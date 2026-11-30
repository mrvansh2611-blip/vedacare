const encoder = new TextEncoder();
export const hex = bytes => Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, '0')).join('');
export const token = () => hex(crypto.getRandomValues(new Uint8Array(32)));
export async function digest(value) { return hex(await crypto.subtle.digest('SHA-256', encoder.encode(value))); }
export async function hashPassword(password, salt = token()) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
  const hash = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: encoder.encode(salt), iterations: 600000 }, key, 256);
  return `${salt}:${hex(hash)}`;
}
export async function verifyPassword(password, stored) {
  const candidate = await hashPassword(password, stored.split(':')[0]);
  let difference = candidate.length ^ stored.length;
  for (let i = 0; i < candidate.length; i++) difference |= candidate.charCodeAt(i) ^ (stored.charCodeAt(i) || 0);
  return difference === 0;
}
export async function identity(request, env) {
  // Only the Sites dispatch may supply these headers. Local HTTP ignores them entirely.
  if (env.AUTH_MODE === 'sites') {
    const email = request.headers.get('oai-authenticated-user-email')?.toLowerCase();
    const userId = request.headers.get('oai-authenticated-user-id');
    const allowed = (env.ADMIN_EMAILS || '').toLowerCase().split(',').map(s => s.trim()).filter(Boolean);
    return email && userId && allowed.includes(email) ? { email } : null;
  }
  const cookie = request.headers.get('cookie')?.match(/(?:^|;\s*)veda_session=([a-f0-9]{64})(?:;|$)/)?.[1];
  if (!cookie) return null;
  return env.DB.prepare('SELECT email FROM sessions WHERE token_hash=? AND expires_at>?').bind(await digest(cookie), Date.now()).first();
}
export function cookieHeader(value, request, clear = false) {
  return `veda_session=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${clear ? 0 : 28800}${new URL(request.url).protocol === 'https:' ? '; Secure' : ''}`;
}
