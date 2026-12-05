# SYNAX Workspace 1.7 — Rounded Classic Chess

Based on the complete Workspace 1.6 archive. The twelve local SVG files were replaced with original rounded, shaded vector artwork inspired by the supplied reference. No Chess.com assets, URLs or image extraction are used.

Run `npm run generate:chess-art` to reproduce all twelve SVGs from `scripts/generate-chess-art.mjs` (Node.js only; no extra dependencies). Change the palette in that script to recolor the pieces. All existing board and game interfaces continue to use the shared local URL helper, now with revision 17 to avoid cached 1.6 pieces.

Backend, database schema, authentication, storage bindings and game rules have not been modified.

**Deployment:** preserve the working production `wrangler.jsonc` from GitHub; the archived D1 ID is a placeholder. Run `npm install`, `npm run test:offline`, and `npm run build`. Confirm Git root and staged files before pushing. See verification report for limitations.
