# SYNAX Workspace 2.1 — Admin & Classic Ludo

Base: SYNAX Workspace 2.0 Full. Existing Railway server unchanged.

## Admin repairs
- Removed undefined person_1/person_2 password references from reset-time route. They previously threw after saving, so a 500 could mean the write had already succeeded.
- Validate time payloads before writes, cap configured finite allowance at 10,080 minutes (consistent with identity editor), preserve minimum 1 minute.
- Usage reset uses an atomic D1 UPSERT, increments usage_version, retains active status and restarts active timing at reset. Other account is not touched.
- Shared state admin updates queue one audit/state save rather than two consecutive writes.
- Logout no longer rewrites the shared settings document after D1 session removal. Session deletion and revocation remain enabled.
- Legacy optional timer display fields accepted. Existing fixed daily-midnight policy remains in force.
- Admin failures carry a safe error category; raw internal details stay in worker logs. Refresh overview before retrying a time adjustment.
- Unauthorized (401) responses are separate from the fixed reset-time 500; no auth bypass, reset or password changes.

## Ludo
- Full 15x15 cross-shaped track, four colored yards and center triangles, red/yellow opposing active colors, green/blue inactive.
- Four local pawn SVGs per player (two color assets), safe stars, color entry squares, selectable pawns and dice/turn/home count indicators.
- Shared server/client movement validation. New matches follow 51 shared positions per color and six home-lane steps, ending at progress 56; existing legacy matches retain their original 57-step endpoint.
- New matches: exact finish, six to enter, extra roll on six/capture/home, third consecutive six ends turn. No blockades; same-color tokens may share squares.
- Rules and board references: Wikimedia Commons CC0 board by Vadmium, and Wikipedia Ludo. Downloading the external SVG was blocked; local pawn art is original rather than imported.
- No new services, schema reset, dependency, or runtime image request.

## Deployment
Preserve your deployed wrangler.jsonc with its actual D1 and KV IDs, existing Worker secrets and database. Deploy normally and hard-refresh both devices. Do not reset D1. Start a new Ludo match for the corrected movement rules.
If admin still fails: Network tab > failing request > Response; inspect Cloudflare Worker logs at the same time. Do not share auth tokens or passwords. TURN warning is unrelated to the admin endpoint.

## Verification
62 offline tests pass (including SQL against local SQLite, reset route static regression, paths, safe squares, triple six, existing game compatibility). TypeScript syntax transpilation across 51 files passes. Two SVG assets parse. No production build, browser-rendered UI verification, or live Cloudflare admin/multiplayer test: dependencies and external network unavailable.
