# SYNAX Workspace 1.4 — dedicated game rooms

This full replacement is based on Workspace 1.3. Existing D1/KV, admin, authentication, media, focus and chat features are retained.

## Navigation and game UI
- Chat header no longer has Chat/Games/Focus tabs. Open Chat Settings > Games corner or Focus sessions.
- Games opens a standalone lobby and each selected game opens a dedicated match view, with a visible board preview, challenge/rematch controls and match status.
- In a game, Chat opens the existing conversation alongside the board on wide screens (1100px+). On smaller devices it toggles between the game and existing chat without unmounting the game. Use the Game button in chat to return, or Back in the game to leave it.
- Chess: original local SVG pieces, green/cream board, desktop drag-and-drop, touch selection, legal moves and history. Optional server-timestamped 3/5/10/15/30 minute clocks or untimed play. Timeout is confirmed on the server by a player action; this is casual chess, not a tournament service.
- Ludo: traditional four-color cross board with two active colors (red/yellow), shared dice and token state, simplified two-player rules.
- Added Chinese chess (Xiangqi): 9x10 board, standard pieces, server-validated moves, check and stalemate handling. Casual rules; tournament perpetual-check/repetition adjudication is not implemented.
- Tic-tac-toe and Connect Four retained. Game state is persisted in the existing D1 games table; no new cloud service or migration needed.
- Both screenshot references were used for general visual/layout direction. Original vector chess art, not extracted proprietary game sprites or copied logos.

## Deployment
IMPORTANT: the full archive contains a placeholder D1 database ID. Keep the actual working wrangler.jsonc from the current GitHub deployment, or verify and insert the actual D1 and KV IDs BEFORE pushing. The previously supplied KV namespace is already in the template. Keep runtime secrets in Cloudflare, never in Git.
Use a project-specific Git directory, not C:\Users\NA. Recommended: clone the current repository into a fresh folder, remove its tracked source, extract this archive, restore wrangler.jsonc from HEAD, run npm install, npm run test:offline, npm run build, commit and push. No force push necessary.

## Limitations
- Offline tests exercise rules, clock arithmetic, navigation source checks, and previous regression tests. They do not demonstrate successful live game play or device layout.
- Dependencies are not installed in the environment and the npm cache lacks the required packages. Production build, full type-check and real browser testing were not performed.
- Existing game synchronization uses polling while the Games screen is mounted (approximately 5 seconds, plus network latency); it is not instant WebSocket synchronization.
- No changes to communication-time restrictions or media quotas. Cloudflare Free limits still apply.
