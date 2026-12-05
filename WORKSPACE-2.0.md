# SYNAX Workspace 2.0 — Transfer & Chess Stability

Based on the supplied complete Workspace 1.9 source. Existing Cburnett artwork and license, games, chat, focus, settings, and Cloudflare deployment model are preserved.

## Transfers
- Both signed-in users must be online to request a transfer. The recipient sees a modal with file name, byte size, transport, Accept and Decline.
- An approval is persisted in D1, expires after 3 minutes if unanswered, and is checked on the server before stored uploads and WebRTC offer/answer. An approved stored upload is single-use. Recorded voice notes keep their existing path.
- Photos and documents up to 5 MiB use the existing authenticated `/api/upload` endpoint after approval. All videos and attachments over 5 MiB use WebRTC (direct); video bytes are never uploaded to the external image host. Direct video/file transfers appear in the transfer panel with a local Save link, not permanent chat history.
- Small uploads use inactivity and storage-confirmation deadlines rather than one fixed total duration. Direct transfers wait separately for approval, ICE negotiation and progress. Progress is acknowledged by the recipient and throttled to reduce UI redraws. The receiver uses disk-backed browser storage when available; memory-only devices retain the previous 100 MiB cap. A network interruption that cannot recover requires a fresh request; no automatic resume across sessions.
- Direct transfers use two STUN endpoints and optionally short-lived TURN credentials. STUN alone cannot connect all networks (especially carrier NAT/restricted Wi-Fi). TURN is not automatically enabled, and may incur charges; do not enable it without reviewing your provider's plan. Both participants must keep the app open. Existing conservative direct transfer feature switches remain in force: files, images and voice must all be enabled.
- Completed files remain available to save individually until dismissed or leaving/reloading the chat. Save before closing the app. Incoming requests are routed to one active recipient tab.

## External image host: optional Cloudinary
The app continues to work with its private KV storage if no external host is configured. Cloudinary offers a free tier with usage limits; no provider account or API key is bundled. Images sent through the normal attachment picker are eligible for the external host only if supported raster format (JPEG/PNG/WebP/GIF/AVIF) and up to 5 MiB. Larger or unsupported images can use explicit direct transfer. Existing small media and voice notes remain on KV.

To enable external hosting, create/use an authorized Cloudinary account on its free plan (review age/account requirements, usage limits and terms). Set the following three Worker **secrets**, not plaintext project variables. Do not paste secret values in chat or Git. From a configured local Wrangler project, run:

```powershell
npx wrangler secret put SYNAX_IMAGE_CLOUD_NAME
npx wrangler secret put SYNAX_IMAGE_API_KEY
npx wrangler secret put SYNAX_IMAGE_API_SECRET
```

Alternatively enter them as encrypted secrets in the Cloudflare Worker dashboard. A partial configuration fails closed. The API uses authenticated signed uploads with `type=authenticated`; SYNAX stores only a provider reference in KV and fetches images through its existing same-origin authenticated `/api/media/:id` route. No API secret or public image URL is returned to the browser. The provider can process/store image content; this is not end-to-end encryption. Do not upload sensitive personal images to a third-party host without consent. Provider assets are not automatically removed when SYNAX's 30-day KV reference expires; manage deletion/usage in the provider account. Cloudinary outages will fail the upload rather than silently publish an image publicly. No plan upgrades or paid service activation are performed by this project.

Provider docs:
- https://cloudinary.com/pricing
- https://cloudinary.com/documentation/upload_images
- https://cloudinary.com/documentation/control_access_to_media
- https://cloudinary.com/documentation/delivery_url_signatures
- https://developers.cloudflare.com/realtime/turn/generate-credentials/

## Chess
- No FEN-key remount. Legal destinations, board markup, captures and move-history rendering are memoized; piece assets preloaded.
- Server-confirmed moves animate for 180 ms using compositor-friendly transforms, including the rook on castling. Existing theme and imported pieces remain. Reduced-motion preference honored.
- After an authorized game update the Worker broadcasts a game-changed notification via the internal Durable Object. Clients fetch canonical state, with the existing five-second polling fallback.
- A server round trip is still needed for the move; this is not a guarantee of a particular frame rate or zero network latency.

## Deployment
Preserve your live `wrangler.jsonc` (D1/KV binding IDs) and existing secrets. Do not replace production data. `ensureSynaxSchema` automatically adds the new `synax_transfer_approvals` table and index; the explicit migration is `migrations/0004_transfer_approval.sql`. If automatic migration is blocked, apply that migration to your existing D1 database via Wrangler. Deploy all files together, then hard-refresh both browsers (old and new signaling protocols are incompatible). The Cloudinary integration needs the credentials above to be activated.

## Verification checklist after deploying
1. Open both accounts on two devices; send a small PDF, decline, verify no upload; retry and accept, verify inline attachment.
2. Send a small JPEG, decline then accept; verify private inline display, with/without configured Cloudinary. Try a broken provider key; it should fail without publicly hosting the image.
3. Send a small MP4 and a large MP4; verify the receiver sees approval first, then live progress and Save.
4. Test on same Wi-Fi, different Wi-Fi/mobile data, deliberate connection interruption, and offline recipient. Configure TURN only if appropriate; no guarantee for restrictive networks.
5. Play chess on both browsers, verify legal move marker, opponent update, move animation, castling, promotion, and reduced motion. Verify focus/chat/admin functionality.
6. Test disabled messaging, revoked session and expiration restrictions. No full live security audit has been performed.
