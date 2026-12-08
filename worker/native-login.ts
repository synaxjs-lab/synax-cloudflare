import { createSessionToken, validLoginPassword, reserveLoginAttempt, redactCredentials, ADMIN_SESSION_LIFETIME_MS } from './security.ts';
import { callCredentialService, CredentialServiceError } from './credential-client.ts';

type Account = 'person_1' | 'person_2' | 'admin';
const revision = 'native-login-r2';
function reply(value: any, status = 200, extra: Record<string,string> = {}) {
  return new Response(JSON.stringify(value, redactCredentials), {status, headers: {'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff','x-frame-options':'DENY','referrer-policy':'no-referrer','x-synax-server-time':String(Date.now()),'x-synax-auth-revision':revision,...extra}});
}
function classify(error: unknown) {
  if (error instanceof CredentialServiceError) return error.code;
  const message = error instanceof Error ? error.message : String(error);
  if (/no such table/i.test(message)) return 'MISSING_TABLE';
  if (/no such column|has no column named/i.test(message)) return 'MISSING_COLUMN';
  if (/constraint/i.test(message)) return 'CONSTRAINT';
  if (/quota|daily limit|too many requests|exceeded.*limit/i.test(message)) return 'RESOURCE_LIMIT';
  if (/different request|another request|different invocation|I\/O objects created/i.test(message)) return 'CROSS_REQUEST_IO';
  return 'UNCLASSIFIED';
}
async function readBody(request: Request) {
  if (!request.body) throw new Error('Empty body');
  const reader = request.body.getReader();
  const decoder = new TextDecoder(); let size = 0, text = '';
  try {
    while (true) {
      const {done,value} = await reader.read(); if (done) break;
      size += value.byteLength;
      if (size > 4096) { await reader.cancel(); throw new Error('Body too large'); }
      text += decoder.decode(value,{stream:true});
    }
    text += decoder.decode(); return JSON.parse(text);
  } finally { reader.releaseLock(); }
}
export function timeFor(user: any, settings: any, usage: any, now: number) {
  const minutes = Number(user.allowedMinutes ?? 60);
  if (!Number.isFinite(minutes) || minutes < 0) throw new Error('Invalid usage policy');
  const hasLimit = minutes > 0, allowedSeconds = hasLimit ? minutes * 60 : 86400;
  let used = Number(usage.daily_used_seconds || 0);
  if (usage.active && usage.active_started_at) {
    const heartbeat = Number(usage.last_heartbeat || usage.active_started_at);
    used += Math.max(0,Math.floor((Math.min(now,heartbeat+15000)-Number(usage.active_started_at))/1000));
  }
  if (!Number.isFinite(used) || used < 0) throw new Error('Invalid usage row');
  const remainingSeconds = Math.max(0,allowedSeconds-used);
  return {hasLimit,mode:'daily',allowedSeconds,remainingSeconds,isExpired:hasLimit&&remainingSeconds<=0,customMessage:settings.timeOverMessage,serverTimestamp:now,timerActiveUntil:usage.active&&usage.active_started_at?Number(usage.last_heartbeat||usage.active_started_at)+15000:null,dailyUsageDate:usage.daily_usage_date||null,usageUpdatedAt:usage.updated_at||null,usageVersion:Number(usage.usage_version||0),warnings:(settings.warningMinutes||[10,5,1]).map((m:any)=>Number(m)*60)};
}
function publicUser(user:any, id: string) {
  return {id,slot:user.slot,name:user.name,username:user.username,logo:user.logo,pfpUrl:user.pfpUrl,nickname:user.nickname,bio:user.bio,allowedMinutes:user.allowedMinutes};
}
// All login I/O uses the current invocation's bindings. No Express bridge,
// shared database object, shared pending promises, or realtime hub revocation RPC.
// Admins use HTTP only; realtime.ts rejects admin WebSocket authentication.
export async function handleNativeLogin(request: Request, env: any, admin: boolean): Promise<Response> {
  const origin = request.headers.get('Origin');
  if (origin && origin !== new URL(request.url).origin) return reply({error:'Forbidden origin'},403);
  let input:any;
  try { input = await readBody(request); } catch { return reply({error:'Invalid login request.'},400); }
  const account: Account = admin ? 'admin' : input?.userId;
  if (!admin && account !== 'person_1' && account !== 'person_2') return reply({error:'Invalid user selection.'},400);
  if (!validLoginPassword(input?.password)) return reply({error:'Invalid credentials.'},401);
  const db = env.SYNAX_DB;
  let stage = 'RATE_LIMIT';
  try {
    if (!await reserveLoginAttempt(db,account)) return reply({error:'Too many login attempts. Try again in 15 minutes.'},429,{'retry-after':'900'});
    stage = 'STATE_READ';
    const row:any = await db.prepare('SELECT state FROM synax_state WHERE id=?').bind('main').first();
    const state = typeof row?.state === 'string' ? JSON.parse(row.state) : null;
    const user = admin ? state?.admin : state?.users?.[account];
    if (!user || !state?.settings || typeof user.passwordHash !== 'string') throw new Error('State unavailable');
    if (!admin && user.isLocked) return reply({error:'LOCKED',message:user.lockReason||'This identity has been locked by the Administrator.'},403);
    stage = 'CREDENTIAL';
    if (!await callCredentialService(env.SYNAX_REALTIME_HUB,'compare',input.password,user.passwordHash)) return reply({error:'Incorrect password.'},401);
    const now = Date.now();
    let timeStatus:any = null, otherUser:any = null;
    if (!admin) {
      stage = 'USAGE_READ';
      const otherId = account === 'person_1' ? 'person_2' : 'person_1';
      const other = state.users[otherId];
      // Preserve existing usage; initialize only an absent row, not a daily reset.
      const date = new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(now));
      await db.batch([account,otherId].map(id => db.prepare('INSERT INTO synax_user_usage (user_id,daily_usage_date) VALUES (?,?) ON CONFLICT(user_id) DO NOTHING').bind(id,date)));
      const rows:any = await db.prepare('SELECT * FROM synax_user_usage WHERE user_id IN (?,?)').bind(account,otherId).all();
      const usage = rows.results?.find((r:any)=>r.user_id===account);
      const partnerUsage = rows.results?.find((r:any)=>r.user_id===otherId);
      if (!usage || !partnerUsage || !other) throw new Error('Usage unavailable');
      timeStatus = timeFor(user,state.settings,usage,now);
      if (timeStatus.isExpired) return reply({error:'TIME_EXPIRED',message:timeStatus.customMessage,timeStatus},403);
      otherUser = {...publicUser(other,otherId),lastActiveTimestamp:Number(partnerUsage.last_seen||other.lastActiveTimestamp||0)||undefined};
    }
    stage = 'SESSION_WRITE';
    const token = createSessionToken();
    const hashPath = admin ? '$.admin.passwordHash' : `$.users.${account}.passwordHash`;
    const lockPath = `$.users.${account}.isLocked`;
    // Guard against password/lock changes during hashing. Batch is transactional;
    // only revoke previous admin sessions after a new authorized row is inserted.
    const statements = [db.prepare(`INSERT INTO synax_sessions(token,user_id,session_start,last_active,allowed_seconds,is_expired,active,ended_at)
      SELECT ?,?,?,?,?,0,0,NULL FROM synax_state WHERE id='main' AND json_extract(state,?)=? AND (?=1 OR COALESCE(json_extract(state,?),0)=0)`)
      .bind(token,account,now,now,admin?ADMIN_SESSION_LIFETIME_MS/1000:timeStatus.allowedSeconds,hashPath,user.passwordHash,admin?1:0,lockPath)];
    if (admin) statements.push(db.prepare("DELETE FROM synax_sessions WHERE user_id='admin' AND token<>? AND EXISTS (SELECT 1 FROM synax_sessions WHERE token=?)").bind(token,token));
    statements.push(db.prepare('DELETE FROM synax_login_attempts WHERE attempt_key=? AND EXISTS (SELECT 1 FROM synax_sessions WHERE token=?)').bind(account,token));
    const log = {id:crypto.randomUUID(),timestamp:now,actor:admin?'Admin Portal':account,action:admin?'Admin Login Success':'User Logged In',details:'Session authenticated',level:'info'};
    // Update only the logs array instead of overwriting settings or passwords.
    statements.push(db.prepare(`UPDATE synax_state SET state=json_set(state,'$.logs',json((SELECT json_group_array(json(value)) FROM (SELECT ? AS value,-1 AS ord UNION ALL SELECT value,key FROM json_each(synax_state.state,'$.logs') ORDER BY ord LIMIT 300)))),updated_at=? WHERE id='main' AND EXISTS (SELECT 1 FROM synax_sessions WHERE token=?)`).bind(JSON.stringify(log),new Date(now).toISOString(),token));
    const results:any = await db.batch(statements);
    if (!results?.[0]?.meta?.changes) return reply({error:'Account settings changed. Please retry.'},409);
    const settings = {...state.settings,dailyResetAtMidnight:true,timeStrategy:'daily'};
    const cookie = {'set-cookie':`synax_media=${token}; Path=/api/media/; HttpOnly; Secure; SameSite=Strict`};
    return admin ? reply({token,role:'admin',settings},200,cookie) : reply({token,user:publicUser(user,account),otherUser,timeStatus,settings},200,cookie);
  } catch (error) {
    const code = `${admin?'ADMIN':'USER'}_LOGIN_${stage}:${classify(error)}`;
    console.error('SYNAX native login failed:',code);
    return reply({error:`Login service unavailable (${code}).`,code,revision},503);
  }
}
