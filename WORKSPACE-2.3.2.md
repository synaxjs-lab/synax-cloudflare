# SYNAX 2.3.2 — YouTube music status

New music searches and new song verification use the official YouTube Data API v3 instead of the Apple catalog. Existing Apple song records continue to play through their existing embed; select a new song to switch them to YouTube. No database reset or schema migration required. The header, chess, ImageKit and transfer code were not changed.

## One-time setup
1. Open https://console.cloud.google.com/ and create or select a project.
2. Enable YouTube Data API v3: https://console.cloud.google.com/apis/library/youtube.googleapis.com
3. In APIs & Services → Credentials, create an API key, and restrict API access to YouTube Data API v3. Do not share the key or commit it. A server-to-server key cannot use a browser HTTP-referrer restriction; an IP restriction is only appropriate with a known fixed egress IP.
4. In Cloudflare Workers & Pages → synax-cloudflare → Settings → Variables and Secrets, add `YOUTUBE_API_KEY` as an encrypted Secret. Deploy.
5. Deploy this ZIP, reload SYNAX, open Settings → Activity status, search, select a song, and save. Click the profile ring from the other account to open the official player. The provider controls availability, ads and playback restrictions. No audio extraction, downloading or audio-only/background playback is implemented.

Search requests use strict SafeSearch, music category, embeddable and syndicated results, and India region. The worker verifies the video IDs against videos.list and filters age-restricted, private, non-embeddable and region-blocked tracks when the relevant flags are available. The visible player is responsive; the embedded player may still be blocked by the device or rights holder, so an official provider link is included. The public catalog is subject to API quotas and third-party availability. Quota errors and missing/invalid key errors are distinct. Song metadata is refreshed during daily scheduled maintenance after 25 days and removed when no longer available or past 29 days if refresh fails. No additional song data is sent to the catalog beyond the search or selected ID.

## Verification
91 offline tests passed (including 6 new tests); TypeScript strict check for new catalog and shared song metadata; project syntax transpilation checked. No live API key or device playback test available. Production dependency install/build not performed. Existing wrangler.jsonc retained verbatim from 2.3.1.
