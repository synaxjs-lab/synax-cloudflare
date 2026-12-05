# SYNAX Workspace 1.1 — Stability repair (stability-r4)

Apply to the current SYNAX Workspace 1.1 repository root. Do not initialize a new repository or overwrite wrangler.jsonc.

Changes:
- Worker automatically checks for the ten application tables and applies the existing idempotent schema statements when tables are missing. No existing rows are deleted. Existing tables with incompatible columns are not automatically rewritten.
- Realtime enqueue calls the actual persistMessageNow method, schedules an alarm before attempting D1 persistence, and reports the real persistence result. Durable queue entries remain available for retry on a temporary D1 failure.
- D1 duplicate-message insertion uses targeted ON CONFLICT DO NOTHING instead of INSERT OR IGNORE, so other database constraint failures are no longer silently ignored.
- Admin overview counts saved messages rather than loading complete history and contacting realtime. Separate message audit endpoint is unchanged.
- Client confirms automatic timer expiry with the server before logout. Server authorization and expiry enforcement are unchanged. Explicit logout clears the local token immediately so a slow old logout response cannot erase a subsequent login.
- Revision is stability-r4 (X-Synax-Startup-Revision response header).

Verification: 25/25 offline Node tests passed using SQLite and mocks; 36/36 TypeScript/TSX syntax transpilation checks passed. The message enqueue regression test is a static source check, not a real WebSocket integration test. Full production build, full type checking, Cloudflare D1/DO runtime, and two-device tests were not run here. The exact cause of the user's unexpected logout and admin portal error is unconfirmed.

After deploying, open /api/health, then log in and test sending and refreshing, and open the admin dashboard. Check the D1 table names if errors persist. Rotate any previously exposed passwords.
