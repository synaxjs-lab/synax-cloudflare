# Workspace 1.2 release notes

- New local SVG and PNG brand mark; iris, mint, amber and rose chat accents.
- Activity and last-seen display settings, including five-minute precision and hidden display. These are UI preferences, not alterations to server presence or administrator records.
- Persistent focus sessions: 25 minutes, 50 minutes, or 1–180 custom minutes; the partner can see the focus indicator. Focus is independent of administrator time limits.
- Games: chess (local chess.js rules library, green board, legal-move indicators, promotion, invitations, turn validation), two-player simplified Ludo (four tokens, no blockade rule), tic-tac-toe, Connect Four. State is shared through D1; the game panel polls every five seconds while visible. No wagering, external accounts or paid game service.
- Authenticated native wallpaper upload/download and preset selection. Existing relative media URLs are supported. JPG/PNG/WebP uploads are bounded at 1.5 MB after optimization. Wallpaper uses existing KV quota/30-day expiration; upload again when expired. Shared status and wallpaper updates poll every 30 seconds in visible chat.
- Existing D1/KV/Durable Object architecture, two separate accounts and security/stability patches retained. Schema initialization includes two new idempotent tables.
- No R2 or new paid service required. Free-tier quotas still apply.

## Verification
31 automated offline tests passed (25 inherited tests plus 6 new game-rule tests).
40 TypeScript/TSX files passed syntax transpilation; this is not a full type check.
New migration executes twice successfully on SQLite.
The new chess.js dependency and Vite production build could not be verified in this environment: npm registry was unavailable and local Vite could not run. The chess UI, chess move library, actual Cloudflare requests, browser rendering, simultaneous two-device gameplay, wallpaper and live login/admin/chat flows need deployment testing. No live deployment or database changes were performed.
