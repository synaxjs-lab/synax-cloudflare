# ImageKit diagnostic update

Based on SYNAX 2.2.0. Existing private image handling and P2P routing are unchanged. Upload failures now return safe stage-specific codes rather than a generic storage error. No credentials, upstream response bodies, or file names are logged by the new diagnostic handler. IK_HTTP_401: private-key authentication; IK_HTTP_403: permissions/restrictions; IK_HTTP_400: provider rejected image or parameters; IK_D1: database reference write failed; IK_PRIVATE_CONFIRM: provider response did not establish expected private asset; IK_NETWORK/IK_TIMEOUT: upstream transport; IK_INTERNAL: other processing failure.

Preserve the deployed wrangler.jsonc with real D1 and KV bindings. No schema reset required. All 70 offline tests passed on Node 22.16.0. No production build or live ImageKit request verified. This diagnostic update does not claim to fix an unidentified live failure.
