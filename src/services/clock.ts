let offsetMs = 0;
let synced = false;

export const ServerClock = {
  sync(serverTimestamp: unknown) {
    const value = Number(serverTimestamp);
    if (!Number.isFinite(value) || value <= 0) return;
    // Smooth tiny jitter but immediately correct large device-clock drift.
    const nextOffset = value - Date.now();
    offsetMs = synced ? Math.round(offsetMs * 0.35 + nextOffset * 0.65) : nextOffset;
    synced = true;
  },

  syncFromHeaders(headers: Headers) {
    const value = headers.get('X-Synax-Server-Time');
    if (value) this.sync(Number(value));
  },

  now() {
    return Date.now() + offsetMs;
  },

  getOffsetMs() {
    return offsetMs;
  },
};

/** Project the server allowance only while its active lease is valid. */
export function estimateRemaining(status: { remainingSeconds: number; serverTimestamp: number; timerActiveUntil?: number | null }, now = ServerClock.now()): number {
  const remaining = Math.max(0, Number(status.remainingSeconds) || 0);
  const start = Number(status.serverTimestamp) || now;
  if (status.timerActiveUntil === null) return remaining;
  const end = typeof status.timerActiveUntil === 'number' ? Math.min(now, status.timerActiveUntil) : now;
  return Math.max(0, remaining - Math.max(0, Math.floor((end - start) / 1000)));
}
