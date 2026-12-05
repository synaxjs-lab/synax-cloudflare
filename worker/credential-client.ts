// Private Durable Object RPC. Never return raw upstream error text to browsers.
export class CredentialServiceError extends Error {
  readonly code: string;
  constructor(code: string) { super(code); this.name = 'CredentialServiceError'; this.code = code; }
}

function classifyTransport(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  if (/cpu time|resource limit|exceeded.*cpu/i.test(message)) return 'CREDENTIAL_CPU';
  if (/quota|daily limit|free plan|too many requests|overloaded/i.test(message)) return 'CREDENTIAL_LIMIT';
  if (/reset|restart|disconnected|network|timeout|timed out/i.test(message)) return 'CREDENTIAL_TRANSPORT';
  return 'CREDENTIAL_DO_FAILURE';
}

export async function callCredentialService(binding: any, operation: 'hash' | 'compare', password: string, hash?: string): Promise<any> {
  if (!binding) throw new CredentialServiceError('REALTIME_BINDING');
  let response: Response;
  try {
    response = await binding.get(binding.idFromName('credentials-v1')).fetch(new Request('https://synax.internal/credentials', {
      method:'POST', headers:{'content-type':'application/json'}, body:JSON.stringify({operation,password,hash})
    }));
  } catch (error) { throw new CredentialServiceError(classifyTransport(error)); }
  if (!response.ok) {
    const code = response.headers.get('X-Synax-Credential-Error');
    if (code === 'CREDENTIAL_HASH_FAILURE') throw new CredentialServiceError(code);
    if (response.status === 400) throw new CredentialServiceError('CREDENTIAL_INPUT');
    if (response.status === 404 || response.status === 405 || response.status === 426) throw new CredentialServiceError('CREDENTIAL_ROUTE');
    if (response.status === 429) throw new CredentialServiceError('CREDENTIAL_LIMIT');
    throw new CredentialServiceError('CREDENTIAL_HTTP_FAILURE');
  }
  let result: any;
  try { result = await response.json(); } catch { throw new CredentialServiceError('CREDENTIAL_RESPONSE'); }
  if (operation === 'hash' && typeof result?.hash === 'string' && /^\$2[aby]\$10\$[./A-Za-z0-9]{53}$/.test(result.hash)) return result.hash;
  if (operation === 'compare' && typeof result?.valid === 'boolean') return result.valid;
  throw new CredentialServiceError('CREDENTIAL_RESPONSE');
}
