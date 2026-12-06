# SYNAX 2.3 — Activity, music and responsiveness

Based on the complete 2.2.3 transport release. Existing Wrangler configuration, ImageKit upload implementation, direct transfers, chess rules and artwork, Ludo, and focus sessions are retained. The original Railway server is unchanged.

- Chat header removes 01/02 account badges. Activity and real online/last-seen alternate in five-second display slots (typing takes priority); last-seen display rounds down to five seconds. This does not change server presence sampling or admin time enforcement. No new five-second HTTP poll. Status changes use a realtime notification with the existing 30-second refresh as fallback.
- Settings → Activity status: no precision selector. Save closes the dialog only on success. Songs can be searched live in the Indian Apple music catalog; explicit/unknown-rating results are excluded. Select or remove a song and save. The server verifies new selections by track ID. A new D1 table is created automatically. The profile ring opens an official Apple Music embedded player with a provider link. No audio is downloaded, cached or hosted by SYNAX. Search requests go to Apple; opening the embedded player connects the browser to Apple. Preview availability and full playback depend on Apple, region and subscription. No new API key.
- Chess: legal local moves preview immediately while the existing authoritative server checks them. Server rejection rolls the board back and refreshes canonical state. Board design/rules/assets are unchanged; marker animations are simplified and permanent piece transforms removed. No measured FPS claim.
- Admin: single overview fetch, guarded mutation handlers, profile/lock update in one request instead of a redundant second lock request, validation, session revocation on newly locked users, and safe background realtime failure handling. Unknown production admin errors may still require the failing response or Worker logs. Both-account operations remain sequential.
- A new original short, low-volume synthesized entrance sound replaces the long chime; no copyrighted music is bundled.

Music documentation: https://artists.apple.com/support/1117-apple-music-marketing-tools and https://performance-partners.apple.com/search-api .

Deployment: use the complete ZIP, keep its Wrangler configuration (already includes the working database bindings and keep_vars), preserve encrypted Worker secrets, deploy and refresh both clients. No database reset. Automatic idempotent table creation adds synax_music_status without changing existing tables.

Verification: 79 offline tests passed (including mocked music catalog, five-second behavior, SQLite table migration and source-level admin checks). 54 TypeScript/TSX files passed syntax transpilation. Full typecheck/production build, actual Apple catalog/embed, live admin and multiplayer, and ImageKit transport remain unverified.
