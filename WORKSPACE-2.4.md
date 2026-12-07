# SYNAX Workspace 2.4 — Friend Match & Five in a Row

Base: SYNAX 2.3.2 YouTube Music. The previously requested song title removal from the chat header is also included.

- Settings → Games contains Friend Match and Five in a Row (Gomoku) alongside Chess, Ludo, Tic-tac-toe and Connect Four.
- Friend Match selects 10 distinct random questions from a curated bank of 36, with four options each. Each user submits independently; the server hides the other user's current answer until both submit. No right or wrong answers. Both advance automatically, see the previous question's answers, and can review completed rounds. The score is matching answers / completed rounds, not a friendship assessment. Incomplete matches are marked accordingly.
- Gomoku: 15 × 15 board, alternate moves, black goes first, five or more in a line wins (freestyle rules), full board without winner draws.
- Removed the Focus Session entry and page. Legacy focus data is retained for compatibility, ignored in responses and reset to zero on status saves. New nonzero timers are rejected. Xiangqi is no longer accessible from the games list or public workspace API; legacy records and rules remain in source/database for compatibility.
- Uses existing authenticated game endpoints, optimistic version checking, D1 game table and realtime refresh. A concurrent quiz answer conflict triggers one bounded retry only if the same question remains open. No new services, tables, credentials or migrations.
- No changes to chess artwork, chess board, existing music catalog, Wrangler configuration or original backend server.

Verification: 99/99 offline tests passed, including 8 new tests; 58 TS/TSX files transpile without syntax diagnostics. One old UI regression assertion was updated to reflect removal of Focus. Full production build, browser rendering, live multiplayer and real-device testing were not performed.
