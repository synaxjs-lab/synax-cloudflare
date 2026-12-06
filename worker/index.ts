import { httpServerHandler } from 'cloudflare:node';
import { withCloudflareRuntime, createCloudflareHttpServer, ensureCloudflareDatabaseReady, SynaxStartupError, runDailyUsageReset } from '../server.cloudflare';
import { SynaxRealtimeHub } from './realtime';
import { handleNativeLogin } from './native-login';
import { handleWorkspace } from './workspace';
import { ensureSynaxSchema } from './ensure-schema';
import { maintainYoutubeMetadata } from './youtube-catalog';

export { SynaxRealtimeHub };

interface Env {
  ASSETS: Fetcher;
  SYNAX_REALTIME_HUB: DurableObjectNamespace;
  SYNAX_DB: D1Database;
  SYNAX_MEDIA: KVNamespace;
  // Cloudflare TURN credentials must be stored as Worker Secrets.
  CLOUDFLARE_TURN_KEY_ID?: string;
  CLOUDFLARE_TURN_API_TOKEN?: string;
  YOUTUBE_API_KEY?: string;
  IMAGEKIT_PUBLIC_KEY?: string;
  IMAGEKIT_PRIVATE_KEY?: string;
  IMAGEKIT_URL_ENDPOINT?: string;
  SYNAX_IMAGE_CLOUD_NAME?: string;
  SYNAX_IMAGE_API_KEY?: string;
  SYNAX_IMAGE_API_SECRET?: string;
}

// Never share a pending D1/DO I/O promise between Worker requests.
// Only the synchronous Node HTTP bridge is cached across invocations.
let apiHandler: any = null;
// Cache only a completed schema check, never an in-flight I/O promise.
let schemaReady = false;
async function checkSchema(env: Env) {
  if (!schemaReady) {
    try {
      await ensureSynaxSchema(env.SYNAX_DB);
      schemaReady = true;
    } catch (error) { throw new SynaxStartupError('D1_SCHEMA', error); }
  }
}

async function getApiHandler(env: Env, ctx: ExecutionContext) {
  await ensureCloudflareDatabaseReady();
  if (!apiHandler) {
    try {
      apiHandler = httpServerHandler(createCloudflareHttpServer()) as any;
      if (typeof apiHandler?.fetch !== 'function') throw new Error('Invalid API handler');
    } catch (error) {
      apiHandler = null;
      throw new SynaxStartupError('API_BRIDGE', error);
    }
  }
  return apiHandler;
}

const diagnosticCodes = new Set(['D1_SCHEMA','D1_BINDING','D1_READ','D1_WRITE','INITIAL_SECRETS','REALTIME_BINDING','CREDENTIAL_SERVICE','CREDENTIAL_CPU','CREDENTIAL_LIMIT','CREDENTIAL_TRANSPORT','CREDENTIAL_DO_FAILURE','CREDENTIAL_INPUT','CREDENTIAL_ROUTE','CREDENTIAL_HTTP_FAILURE','CREDENTIAL_HASH_FAILURE','CREDENTIAL_RESPONSE','INVALID_STATE','API_BRIDGE']);

export default {
  async scheduled(controller: ScheduledController, env: Env, ctx: ExecutionContext) {
    return withCloudflareRuntime(env, ctx, async () => {
      await checkSchema(env);
      await runDailyUsageReset(controller.scheduledTime);
      try { await maintainYoutubeMetadata(env.SYNAX_DB,env.YOUTUBE_API_KEY); } catch { console.warn('SYNAX music metadata cleanup failed'); }
    });
  },

  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);

    // WebSocket traffic gets its own Cloudflare-native durable connection layer.
    if (url.pathname === '/ws' && request.headers.get('Upgrade')?.toLowerCase() === 'websocket') {
      const origin = request.headers.get('Origin');
      if (origin && origin !== url.origin) return new Response('Forbidden origin',{status:403});
      const id = env.SYNAX_REALTIME_HUB.idFromName('main');
      const stub = env.SYNAX_REALTIME_HUB.get(id);
      return stub.fetch(request);
    }

    if (url.pathname === '/api' || url.pathname.startsWith('/api/')) {
      const origin = request.headers.get('Origin');
      if (origin && origin !== url.origin) return new Response('Forbidden origin',{status:403});
      return withCloudflareRuntime(env, ctx, async () => {
      try {
      await checkSchema(env);
      if (url.pathname.startsWith('/api/workspace/')) return await handleWorkspace(request, env, ctx);
      // Login is handled natively, with per-request D1 and credential bindings.
      if (request.method === 'POST' && (url.pathname === '/api/auth/login' || url.pathname === '/api/auth/admin-login')) {
        await ensureCloudflareDatabaseReady();
        return await handleNativeLogin(request, env, url.pathname === '/api/auth/admin-login');
      }
        const apiHandler = await getApiHandler(env, ctx);
        if (!apiHandler || typeof apiHandler.fetch !== 'function') {
          throw new Error('Cloudflare httpServerHandler did not create a fetch handler.');
        }
        const response = await apiHandler.fetch(request, env, ctx);
        if (url.pathname === '/api/health') {
          const health = new Response(response.body, response);
          health.headers.set('X-Synax-Startup-Revision', 'workspace-r6');
          health.headers.set('X-Synax-Auth-Revision', 'native-login-r2');
          return health;
        }
        return response;
      } catch (error) {
        console.error('SYNAX API Worker error:', error);
        // Keep upstream/runtime details in Worker logs only. Returning raw
        // Supabase or runtime errors to unauthenticated callers can expose
        // internal paths, schema details or provider responses.
        return new Response(JSON.stringify({
          error: 'SYNAX backend is temporarily unavailable. Please retry.',
          ...(url.pathname === '/api/health' ? { revision: 'workspace-r6', code: error instanceof SynaxStartupError && diagnosticCodes.has(error.code) ? error.code : 'API_RUNTIME' } : {}),
        }), {
          status: 503,
          headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' },
        });
      }
      });
    }

    // Static React SPA.
    const response = await env.ASSETS.fetch(request);
    const secured = new Response(response.body,response);
    secured.headers.set('X-Frame-Options','DENY');
    secured.headers.set('X-Content-Type-Options','nosniff');
    secured.headers.set('Referrer-Policy','no-referrer');
    secured.headers.set('Permissions-Policy','camera=(self), microphone=(self)');
    return secured;
  },
};
