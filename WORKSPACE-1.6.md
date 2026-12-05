# SYNAX Workspace 1.6 — Classic Chess Pieces Edition

All 12 chess SVGs were redrawn as original traditional 2D artwork, using the reference's general ivory/charcoal color scheme and green/cream board. They are not extracted Chess.com assets or exact replicas.

The game board, captured pieces, player icons, promotion picker, move history, lobby and Personal Studio use a shared versioned local asset URL. Move history keeps its SAN text; decorative piece icons are additional.

No backend logic, game rules, database schema, authentication policy, passwords or Cloudflare bindings were modified in this revision. Existing functionality is retained from the supplied 1.5 source. This is not a comprehensive security audit.

## Deployment
Use a clean extracted project directory. Preserve your current production wrangler.jsonc from GitHub before committing. Check Git root, staged files and actual database and KV IDs. Run npm install, npm run test:offline and npm run build before deploying. See VERIFICATION-RESULTS.txt for limitations.
