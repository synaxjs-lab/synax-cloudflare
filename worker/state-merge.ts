// Three-way merge prevents unrelated requests from overwriting passwords,
// settings, or audit entries. Same-field conflicts are rejected.
const plain = (v: any): boolean => !!v && typeof v === 'object' && !Array.isArray(v);
const equal = (a: any, b: any): boolean => JSON.stringify(a) === JSON.stringify(b);
const forbidden = new Set(['__proto__','prototype','constructor']);
export class StateConflict extends Error {
  constructor() { super('Concurrent settings change; retry.'); }
}
export function mergeState(base: any, local: any, remote: any, path: string[] = []): any {
  if (equal(base, local)) return remote;
  if (equal(local, remote) || equal(base, remote)) return local;
  if (path.length === 1 && path[0] === 'logs' && [base, local, remote].every(Array.isArray)) {
    // Only merge append-only audit changes (including 300-entry trimming).
    const ids = new Set(base.map((v: any) => v.id));
    const known = local.filter((v: any) => ids.has(v.id));
    if (local.length > 0 && known.every((v: any, i: number) => equal(v, base[i])) &&
      (known.length > 0 || base.length === 0)) {
      const seen = new Set<string>();
      return [...local.filter((v: any) => !ids.has(v.id)), ...remote]
        .filter((v: any) => !seen.has(v.id) && !!seen.add(v.id))
        .sort((a: any,b: any) => Number(b.timestamp)-Number(a.timestamp)).slice(0,300);
    }
    throw new StateConflict();
  }
  if (plain(base) && plain(local) && plain(remote)) {
    const result: Record<string,any> = {};
    for (const key of new Set([...Object.keys(base), ...Object.keys(local), ...Object.keys(remote)])) {
      if (forbidden.has(key)) throw new StateConflict();
      const value = mergeState(base[key], local[key], remote[key], [...path,key]);
      if (value !== undefined) result[key] = value;
    }
    return result;
  }
  throw new StateConflict();
}
export async function persistStateChanges(binding: any, base: any, local: any): Promise<void> {
  if (equal(base,local)) return;
  for (let attempt = 0; attempt < 4; attempt++) {
    const row = await binding.prepare("SELECT state FROM synax_state WHERE id='main'").first();
    if (typeof row?.state !== 'string') throw new Error('SYNAX state missing');
    const merged = mergeState(base, local, JSON.parse(row.state));
    const result = await binding.prepare("UPDATE synax_state SET state=?,updated_at=? WHERE id='main' AND state=?")
      .bind(JSON.stringify(merged), new Date().toISOString(),row.state).run();
    if (result.meta?.changes === 1) return;
  }
  throw new StateConflict();
}
