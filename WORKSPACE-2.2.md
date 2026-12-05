# SYNAX 2.2 — automatic media routing

Base: complete Workspace 2.1. Chat attachment picker retains its previous paperclip and multi-select workflow. One picker for all files; removed duplicate direct-transfer picker, kept direct-transfer progress and approval dialog.

- JPEG, PNG, WebP, GIF and AVIF photos: authenticated server-side upload to ImageKit, no recipient approval, no P2P and no requirement for recipient to be online. Up to 10 MiB per image. Larger or unsupported photos show an error instead of silently switching to P2P. No automatic image compression in this release.
- Videos, selected audio files, documents and other non-image attachments: direct WebRTC transfer, recipient acceptance required. Both users must be online; restrictive networks may still need TURN. Existing server policy for direct transfers requires the image, file and voice feature switches to remain enabled.
- Recorded voice notes remain in existing private KV storage (5 MiB, inherited 30-day expiry). Profile photo upload uses the shared image upload endpoint; wallpaper retains its existing separate KV path.
- New images live in ImageKit's `/synax` folder, with private-file flag and random filenames. D1 stores a stable provider reference in `synax_hosted_images`; no 30-day expiration for new image references. The authenticated same-origin media endpoint obtains a fresh five-minute signed URL server-side, checks returned raster content and serves it without exposing provider credentials or URLs to the browser. The Worker proxies image delivery; not end-to-end encryption. Historical KV and Cloudinary delivery paths remain supported. No new Cloudinary uploads.
- ImageKit is required for new photo uploads; missing or invalid configuration produces an error instead of falling back to P2P or public hosting.
- Deleting a chat message does not automatically delete the underlying ImageKit asset in this release. Manage unused assets through ImageKit; deleting a still-referenced asset will break that image. Failed metadata inserts attempt provider cleanup. Storage and bandwidth remain subject to provider quota; no paid tier configured by this project.

## Deployment
Use existing Cloudflare Worker runtime bindings:
`IMAGEKIT_PUBLIC_KEY` (Text, optional for server upload), `IMAGEKIT_PRIVATE_KEY` (Secret), `IMAGEKIT_URL_ENDPOINT` (Text, standard https://ik.imagekit.io/<id> endpoint).
Private key is never put in frontend or repository. No new dependencies. Preserve your real deployed wrangler.jsonc (the ZIP includes the inherited placeholder D1 ID). No database reset. Existing startup schema routine creates the new table automatically; `migrations/0005_hosted_images.sql` is also provided.

Once deployed, refresh both devices. Send a harmless test photo while the other account is offline, reopen recipient chat, reload both and check the image. Verify the ImageKit dashboard shows a private asset. Try a tiny PDF and video; the recipient should see the P2P approval dialog. Test existing messages and admin time settings. Verify quota in ImageKit dashboard. If desired, enable ImageKit's restrict unsigned URLs setting and avoid publicly accessible named transformations.

## Verification limitations
69/69 offline tests passed (Node 22.16.0), 52 TS/TSX files syntax-transpiled without error. ImageKit HTTP tests are mocked; no live credentials used, no browser, actual Worker deployment, production build or full semantic typecheck performed. One inherited routing assertion updated to match the new requirement. Admin and game implementations unchanged.

Official API docs: https://imagekit.io/docs/api-overview and https://imagekit.io/docs/media-delivery-basic-security
