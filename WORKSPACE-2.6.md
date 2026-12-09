# SYNAX Workspace 2.6 — Fresh Vibe Match and performance

Based on Workspace 2.5.1 Timer Fix. The time-accounting implementation, chess appearance and rules, other games, ImageKit, music, admin, and authentication are unchanged.

## Vibe Match
- 100 active questions (36 retained plus 64 new); historic IDs are append-only and stay valid. Topics include cute romantic preferences, crushes, compliments, banter, quirky and spooky jokes.
- Ten questions per match. The server saves assigned question IDs in the existing version-checked D1 game record. This covers canceled or interrupted matches too; no separate database migration. The most recent pre-upgrade match is excluded; earlier matches overwritten by the old implementation cannot be recovered.
- No repeated question IDs until the active pool is exhausted. A fresh cycle begins then, excluding the immediately previous match. Question choices remain private until both players answer. The score is a preference-match percentage only.

## Performance
- Only a running timed chess match triggers one-second game UI ticks. Hidden tabs skip those ticks.
- Version-aware game reconciliation preserves identical state and ignores stale versions. Realtime notifications trigger refresh; queued hints received during requests are followed up. Fallback polling runs every 12 seconds when connected, every 5 seconds otherwise, and resumes on visibility.
- Memoized workspace, stable chat-to-game callbacks, memoized Ludo static artwork, reused Intl formatters and memoized message day keys. No design or rule changes to chess.

## Validation
114/114 offline tests and 60 TypeScript syntax transpilation checks passed on Node 22.16.0. These are not a full typecheck or production build. No dependencies were installed; no browser profiling, live D1 deployment, or two-device testing was performed. Performance improvements are code-level changes, not measured FPS gains.

Deploy the complete project with your existing Worker secrets and database. No reset required. Start a new Vibe Match after deploying on both devices.
