// Shared security rules for the HTTP API and Durable Object.
export const SESSION_LIFETIME_MS = 7 * 86400000;
export const ADMIN_SESSION_LIFETIME_MS = 8 * 3600000;
export const validPassword = (value: unknown): value is string => typeof value === 'string' && value.trim().length >= 12 && new TextEncoder().encode(value).length <= 72;
export const validLoginPassword = (value: unknown): value is string => typeof value === 'string' && value.length > 0 && new TextEncoder().encode(value).length <= 72;
export function createSessionToken(): string { return Array.from(crypto.getRandomValues(new Uint8Array(32)), b => b.toString(16).padStart(2, '0')).join(''); }
export const validSessionToken = (value: unknown): value is string => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
export function isSessionValid(row: any, now = Date.now()): boolean {
  if (!row || !['person_1','person_2','admin'].includes(row.user_id) || row.ended_at || row.is_expired) return false;
  const start = Number(row.session_start);
  return Number.isFinite(start) && start > 0 && start <= now && now - start < (row.user_id === 'admin' ? ADMIN_SESSION_LIFETIME_MS : SESSION_LIFETIME_MS);
}
export function redactCredentials(key: string, value: any): any { return /^(passwordHash|password_hash)$/i.test(key) ? undefined : value; }
export const safeMediaPath = (value: unknown): value is string => typeof value === 'string' && /^\/api\/media\/[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(value);
// A fixed account-wide window prevents distributed password guessing. This is
// intentionally conservative; repeated attacks can temporarily lock an account.
export async function reserveLoginAttempt(db: any, account: string, now = Date.now()): Promise<boolean> {
  if (!['person_1','person_2','admin'].includes(account)) return false;
  const cutoff = now - 15 * 60000;
  const row = await db.prepare(`INSERT INTO synax_login_attempts (attempt_key,window_started_at,failure_count,updated_at)
    VALUES (?, ?, 1, ?) ON CONFLICT(attempt_key) DO UPDATE SET
    failure_count=CASE WHEN window_started_at <= ? THEN 1 ELSE failure_count+1 END,
    window_started_at=CASE WHEN window_started_at <= ? THEN excluded.window_started_at ELSE window_started_at END,
    updated_at=excluded.updated_at
    WHERE window_started_at <= ? OR failure_count < 5 RETURNING failure_count`)
    .bind(account,now,now,cutoff,cutoff,cutoff).first();
  return !!row;
}
