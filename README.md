# SYNAX Workspace 1.9 — bundled Cburnett pieces

All 12 pieces already included. No importer needed. Preserve the deployed wrangler.jsonc before pushing. See DEPLOY-WORKSPACE.md for deployment. Artwork license and source in public/chess/. Production build and live gameplay not verified for this release.

# SYNAX Workspace 1.8 — Chessnut import-ready

Read [WORKSPACE-1.8.md](WORKSPACE-1.8.md) first. Run `npm run import:chess-art` to install the actual upstream Chessnut assets before deployment. The ZIP itself still contains the 1.7 fallback pieces.

See [DEPLOY-WORKSPACE.md](DEPLOY-WORKSPACE.md) for configuration and [VERIFICATION-RESULTS.txt](VERIFICATION-RESULTS.txt) for test limitations. Preserve your current Cloudflare configuration.


## Workspace 2.0
See [WORKSPACE-2.0.md](WORKSPACE-2.0.md) for transfer approvals, improved direct transfer, optional private image host setup, chess performance, deployment and live verification steps.


## Workspace 2.1
See [Admin & Classic Ludo release notes](WORKSPACE-2.1.md).

## Workspace 2.2 — ImageKit + automatic attachment routing
Read [WORKSPACE-2.2.md](WORKSPACE-2.2.md) for setup, privacy, file limits and deployment checks. Use the existing paperclip to select any file; supported photos are hosted privately, other selected files use direct transfer. Do not reset the database.

## 2.2.2 ImageKit configuration repair

See [WORKSPACE-2.2.2.md](WORKSPACE-2.2.2.md).

See [WORKSPACE-2.2.3.md](WORKSPACE-2.2.3.md) for ImageKit transport changes.

## Workspace 2.3
See [WORKSPACE-2.3.md](WORKSPACE-2.3.md) for activity, music, chess responsiveness and admin updates.

## Workspace 2.3.1

See [WORKSPACE-2.3.1.md](WORKSPACE-2.3.1.md) for presence formatting, music search retry, song versions and verification.

## Workspace 2.3.2

New music searches use YouTube Data API v3. See [setup instructions](WORKSPACE-2.3.2.md); add encrypted `YOUTUBE_API_KEY` before testing.


## Workspace 2.4
See [WORKSPACE-2.4.md](WORKSPACE-2.4.md) for the new games and removed features.

## Workspace 2.5
See [WORKSPACE-2.5.md](WORKSPACE-2.5.md) for Vibe Match and Dots & Boxes.


## 2.5.1 usage timer repair
See [WORKSPACE-2.5.1.md](WORKSPACE-2.5.1.md) for changes and verification.


## Workspace 2.6
See [release notes](WORKSPACE-2.6.md) for persistent Vibe Match history and rendering improvements.

## Workspace 2.7 — 1,500 Vibe Match questions
See [WORKSPACE-2.7.md](WORKSPACE-2.7.md) for the expanded server-side question bank, retained history, performance details and verification limits.
