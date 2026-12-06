# SYNAX 2.3.1 — Presence and music search

Based on the full 2.3 project. Existing chess, Ludo, storage, admin and deployment settings are unchanged.

- Presence displays `Last seen HH:mm` in Asia/Kolkata, or Online/Offline as appropriate. The first five seconds show presence, the next five show the selected activity, focus or song; repeat if available. A change to the partner's selected status restarts the cycle. No additional network polling.
- Music search requests up to 50 clean song results from the official Apple iTunes Search API, prioritizes exact title matches and preserves versions with distinct track IDs. Artist, album, release year and duration distinguish versions. Playback continues through the official embedded player.
- Search and lookup use at most two upstream attempts (15 and 18 seconds); transient failures retry, rate limits do not. The client allows 50 seconds for music search and song verification, and presents readable errors. Editing a query cancels the previous result and ignores stale responses. Retry is available. Small-screen input, scrolling results, touch targets and keyboard search are improved.
- No new credentials or schema migration. Existing song records remain compatible. Deploy normally using the existing Wrangler configuration, then refresh both clients.

Verification: Node 22.16.0 offline suite: 85 passed, 0 failed. TypeScript transpile syntax diagnostics: 55 files, 0 errors. Live Apple catalog request not possible in this environment (DNS resolution failed); no production build, full typecheck, or real Android/Windows UI/playback tests performed. The actual upstream outage cause remains unconfirmed.
