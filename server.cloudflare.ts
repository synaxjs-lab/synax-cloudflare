import {ImageKitUploadError,imageKitConfig,uploadImageKit,fetchImageKit,removeImageKit} from './worker/imagekit';
import {IMAGE_UPLOAD_LIMIT,STORED_LIMIT} from './shared/transfer-policy';
import {imageHostConfig,rasterMime,privateDeliveryUrl} from './worker/image-host';
import { validReaction } from './shared/personalization.ts';
import { createSessionToken, validSessionToken, isSessionValid, validPassword, validLoginPassword, redactCredentials, safeMediaPath, reserveLoginAttempt } from './worker/security';
import { d1RestFetch } from './worker/d1-rest';
import express, { Request, Response, NextFunction } from 'express';
import http from 'http';
import { createRequestScope } from './worker/request-scope';
import { persistStateChanges, StateConflict } from './worker/state-merge';
import { callCredentialService, CredentialServiceError } from './worker/credential-client';
// Keep password hashing inside the private Durable Object.
async function credentialOperation(operation: 'hash' | 'compare', password: string, hash?: string): Promise<any> {
  return callCredentialService(runtime().cloudflareEnv?.SYNAX_REALTIME_HUB, operation, password, hash);
}

// Type definitions for internal server database
interface DbSchema {
  identityDesignRevision?: number;
  users: {
    person_1: {
      id: 'person_1';
      slot: 1;
      name: string;
      username: string;
      passwordHash: string;
      logo: any;
      pfpUrl: string;
      nickname: string;
      bio: string;
      isLocked: boolean;
      lockReason?: string;
      allowedMinutes: number;
      dailyUsageSeconds: number;
      dailyUsageDate?: string;
      sessionStartTimestamp?: number;
      activeUsageSeconds?: number;
      activeSessionCount?: number;
      activeSessionStartedAt?: number;
      lastActiveTimestamp?: number;
    };
    person_2: {
      id: 'person_2';
      slot: 2;
      name: string;
      username: string;
      passwordHash: string;
      logo: any;
      pfpUrl: string;
      nickname: string;
      bio: string;
      isLocked: boolean;
      lockReason?: string;
      allowedMinutes: number;
      dailyUsageSeconds: number;
      dailyUsageDate?: string;
      sessionStartTimestamp?: number;
      activeUsageSeconds?: number;
      activeSessionCount?: number;
      activeSessionStartedAt?: number;
      lastActiveTimestamp?: number;
    };
  };
  admin: {
    username: string;
    passwordHash: string;
  };
  settings: {
    worldTitle: string;
    worldSubtitle: string;
    welcomeMessage: string;
    theme: 'celestial' | 'cyberpunk' | 'twilight' | 'aurora';
    chatWallpaper: string;
    accentColor: string;
    introDurationSeconds: number;
    timeOverMessage: string;
    timeStrategy: 'continuous' | 'daily';
    dailyResetAtMidnight?: boolean;
    warningMinutes: number[];
    showTimerToUsers?: boolean;
    restrictionsOnExpire: {
      disableMessaging: boolean;
      disableVoiceCalls: boolean;
      disableVideoCalls: boolean;
      disableImages: boolean;
      disableFiles: boolean;
      disableVoiceMessages: boolean;
      lockSession: boolean;
    };
    featuresEnabled: {
      messages: boolean;
      reactions: boolean;
      imageSharing: boolean;
      fileSharing: boolean;
      voiceMessages: boolean;
      voiceCalls: boolean;
      videoCalls: boolean;
      editing: boolean;
      deleting: boolean;
    };
  };
  messages: any[];
  sessions: Record<string, {
    token: string;
    userId: 'person_1' | 'person_2' | 'admin';
    sessionStart: number;
    lastActive: number;
    allowedSeconds: number;
    isExpired: boolean;
    active?: boolean;
    endedAt?: number;
  }>;
  logs: any[];
}

// Initial seed credentials are supplied as Cloudflare Worker secrets only when
// a brand-new Supabase state row is created. Existing projects do not need these
// secrets. Never ship reusable demo passwords in the active Cloudflare backend.
type InitialPasswordHashes = { person1: string; person2: string; admin: string };

async function getInitialPasswordHashesFromEnvironment(): Promise<InitialPasswordHashes> {
  const env = runtime().cloudflareEnv || {};
  const person1 = String(env.SYNAX_PERSON_1_INITIAL_PASSWORD || '');
  const person2 = String(env.SYNAX_PERSON_2_INITIAL_PASSWORD || '');
  const admin = String(env.SYNAX_ADMIN_INITIAL_PASSWORD || '');
  const values = [person1, person2, admin];
  if (values.some((value) => !validPassword(value) || value.startsWith("replace-with-"))) {
    throw new Error('First-time SYNAX setup requires three Cloudflare Worker secrets: SYNAX_PERSON_1_INITIAL_PASSWORD, SYNAX_PERSON_2_INITIAL_PASSWORD and SYNAX_ADMIN_INITIAL_PASSWORD. Use unique passwords of at least 12 characters and at most 72 UTF-8 bytes.');
  }
  if (new Set(values).size !== values.length) {
    throw new Error('The three initial SYNAX passwords must be different from one another.');
  }
  // Serialize first-time hashing rather than submitting three CPU-heavy calls at once.
  const person1Hash = await credentialOperation('hash', person1);
  const person2Hash = await credentialOperation('hash', person2);
  const adminHash = await credentialOperation('hash', admin);
  return { person1: person1Hash, person2: person2Hash, admin: adminHash };
}

function getInitialDb(passwordHashes: InitialPasswordHashes): DbSchema {
  return {
    identityDesignRevision: 1,
    users: {
      person_1: {
        id: 'person_1',
        slot: 1,
        name: 'Sopie',
        username: 'sopie_1',
        passwordHash: passwordHashes.person1,
        logo: {
          id: 'astral_crest',
          name: 'Astral Crest',
          accentColor: '#6366f1',
          glowColor: 'rgba(99, 102, 241, 0.5)',
          svgPath: 'M12 2L15.09 8.26L22 9.27L17 14.14L18.18 21.02L12 17.77L5.82 21.02L7 14.14L2 9.27L8.91 8.26L12 2Z'
        },
        pfpUrl: '',
        nickname: 'Sopie',
        bio: 'Guardian of the Northern Star',
        isLocked: false,
        allowedMinutes: 60,
        dailyUsageSeconds: 0,
        activeUsageSeconds: 0,
        activeSessionCount: 0,
      },
      person_2: {
        id: 'person_2',
        slot: 2,
        name: 'Sopie',
        username: 'sopie_2',
        passwordHash: passwordHashes.person2,
        logo: {
          id: 'lunar_chrono',
          name: 'Lunar Chrono',
          accentColor: '#ec4899',
          glowColor: 'rgba(236, 72, 153, 0.5)',
          svgPath: 'M12 3a9 9 0 1 0 9 9c0-.46-.04-.92-.1-1.36a5.389 5.389 0 0 1-4.4 2.26 5.403 5.403 0 0 1-3.14-9.8c-.44-.06-.9-.1-1.36-.1z'
        },
        pfpUrl: '',
        nickname: 'Sopie',
        bio: 'Keeper of the Celestial Loom',
        isLocked: false,
        allowedMinutes: 60,
        dailyUsageSeconds: 0,
      }
    },
    admin: {
      username: 'admin',
      passwordHash: passwordHashes.admin,
    },
    settings: {
      worldTitle: 'SYNAX',
      worldSubtitle: 'Where Two Worlds Meet.',
      welcomeMessage: 'Welcome to your private sanctuary. Every conversation, voice note, and shared moment here belongs solely to you both.',
      theme: 'celestial',
      chatWallpaper: 'stars',
      accentColor: '#6366f1',
      introDurationSeconds: 2,
      timeOverMessage: 'Your private-world time has ended for now. See you again soon ✨',
      timeStrategy: 'daily',
      dailyResetAtMidnight: true,
      warningMinutes: [10, 5, 1],
      showTimerToUsers: true,
      restrictionsOnExpire: {
        disableMessaging: true,
        disableVoiceCalls: true,
        disableVideoCalls: true,
        disableImages: true,
        disableFiles: true,
        disableVoiceMessages: true,
        lockSession: true
      },
      featuresEnabled: {
        messages: true,
        reactions: true,
        imageSharing: true,
        fileSharing: true,
        voiceMessages: true,
        voiceCalls: true,
        videoCalls: true,
        editing: true,
        deleting: true
      }
    },
    messages: [],
    sessions: {},
    logs: [
      {
        id: 'log_init',
        timestamp: Date.now(),
        actor: 'System',
        action: 'Synax Core Initialized',
        details: 'Initial configuration and user marks loaded',
        level: 'info'
      }
    ]
  };
}

// Persistent state: Supabase Postgres in production, local JSON only for development fallback.
// IMPORTANT: SUPABASE_SERVICE_ROLE_KEY is server-only and must never be exposed to the browser.



// STUN is enough for many direct Wi-Fi paths. Configured TURN credentials are
// returned by the Worker (never the long-lived API token) for restrictive NATs.
const FALLBACK_ICE_SERVERS: RTCIceServer[] = [
  { urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] },
];

function getConfiguredTurnKeyId(): string {
  return String(runtime().cloudflareEnv?.CLOUDFLARE_TURN_KEY_ID || '').trim();
}

function getConfiguredTurnApiToken(): string {
  return String(runtime().cloudflareEnv?.CLOUDFLARE_TURN_API_TOKEN || '').trim();
}


type RuntimeState = {
  cloudflareEnv: any;
  cloudflareExecutionContext: any;
  db: DbSchema;
  baseline: DbSchema;
  persistenceQueue: Promise<void>;
  lastPersistenceError: unknown;
  lastRemoteSync: number;
  stateRefreshInFlight: Promise<void> | null;
  sessionsTableAvailable: boolean | null;
  usageTableAvailable: boolean | null;
  usageCheckpointRpcAvailable: boolean | null;
  sessionCache: Map<string, {session: DbSchema['sessions'][string]; expiresAt: number}>;
  localCallSignals: CallSignalRow[];
  localCallSignalId: number;
};
const requestScope = createRequestScope<RuntimeState>();
const runtime = requestScope.current;
export function withCloudflareRuntime<T>(env: any, ctx: any, operation: () => T): T {
  return requestScope.run({
    cloudflareEnv: env, cloudflareExecutionContext: ctx,
    db: undefined as unknown as DbSchema, baseline: undefined as unknown as DbSchema,
    persistenceQueue: Promise.resolve(), lastPersistenceError: null, lastRemoteSync: 0,
    stateRefreshInFlight: null, sessionsTableAvailable: null, usageTableAvailable: null,
    usageCheckpointRpcAvailable: null, sessionCache: new Map(), localCallSignals: [], localCallSignalId: 1,
  }, operation);
}
const SUPABASE_STATE_TABLE = 'synax_state';
const SUPABASE_STATE_ID = 'main';
const SUPABASE_SESSIONS_TABLE = 'synax_sessions';
const SUPABASE_CALL_SIGNALS_TABLE = 'synax_call_signals';
const SUPABASE_MESSAGES_TABLE = 'synax_messages';
const SUPABASE_USER_USAGE_TABLE = 'synax_user_usage';
const SUPABASE_CHAT_SETTINGS_TABLE = 'synax_chat_settings';
const SYNAX_CHAT_ID = 'private';
const ALLOWED_CHAT_BACKGROUND_PRESETS = new Set(['stars','nebula','aurora','twilight','midnight','crimson']);
const isProduction = true;
const useSupabase = true;

const STATE_REFRESH_TTL_MS = 10000;
const SESSION_CACHE_TTL_MS = 8000;

// Supabase projects created with the newer Data API defaults may have the
// application tables present in Postgres but not yet exposed to PostgREST.
// Keep the app functional in that situation and fall back to the canonical
// synax_state document until the table is available.

function isMissingDataApiTableError(error: unknown): boolean {
  const message = String(error instanceof Error ? error.message : error || '');
  return /PGRST205|42P01|Could not find the table|schema cache|relation .* does not exist/i.test(message);
}


type ChatBackgroundRecord = {
  chat_id: string;
  background_type: 'preset' | 'image';
  background_value: string;
  background_updated_at: number;
  updated_by: 'person_1' | 'person_2' | null;
};

const DEFAULT_CHAT_BACKGROUND: ChatBackgroundRecord = {
  chat_id: SYNAX_CHAT_ID,
  background_type: 'preset',
  background_value: 'stars',
  background_updated_at: 0,
  updated_by: null,
};

function normalizeChatBackground(row: any): ChatBackgroundRecord {
  const type = row?.background_type === 'image' ? 'image' : 'preset';
  const value = String(row?.background_value || (type === 'preset' ? 'stars' : '')).trim();
  return {
    chat_id: SYNAX_CHAT_ID,
    background_type: type,
    background_value: type === 'preset' && !ALLOWED_CHAT_BACKGROUND_PRESETS.has(value) ? 'stars' : value,
    background_updated_at: Number(row?.background_updated_at || 0),
    updated_by: row?.updated_by === 'person_1' || row?.updated_by === 'person_2' ? row.updated_by : null,
  };
}

async function loadChatBackground(): Promise<ChatBackgroundRecord> {
  try {
    const res = await supabaseFetch(
      `/rest/v1/${SUPABASE_CHAT_SETTINGS_TABLE}?chat_id=eq.${encodeURIComponent(SYNAX_CHAT_ID)}` +
      `&select=chat_id,background_type,background_value,background_updated_at,updated_by&limit=1`,
    );
    const rows = await res.json() as any[];
    return rows[0] ? normalizeChatBackground(rows[0]) : DEFAULT_CHAT_BACKGROUND;
  } catch (error) {
    if (isMissingDataApiTableError(error)) return DEFAULT_CHAT_BACKGROUND;
    throw error;
  }
}

async function saveChatBackground(background: ChatBackgroundRecord) {
  await supabaseFetch(`/rest/v1/${SUPABASE_CHAT_SETTINGS_TABLE}?on_conflict=chat_id`, {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify({
      chat_id: SYNAX_CHAT_ID,
      background_type: background.background_type,
      background_value: background.background_value,
      background_updated_at: background.background_updated_at,
      updated_by: background.updated_by,
      updated_at: new Date().toISOString(),
    }),
  });
}

function cloneDb(value: DbSchema): DbSchema {
  return JSON.parse(JSON.stringify(value));
}

async function supabaseFetch(pathname: string, init: RequestInit = {}) {
  const res = await d1RestFetch(runtime().cloudflareEnv.SYNAX_DB, pathname, init);
  if (!res.ok) throw new Error(`D1 ${res.status}: ${(await res.text()).slice(0, 500)}`);
  return res;
}

// Reserve space atomically before a KV upload. Reservations remain until after
// the associated KV expiration, including failed uploads (conservative accounting).
async function storeSmallMedia(buffer: Uint8Array, mime: string, name: string) {
  if (!runtime().cloudflareEnv.SYNAX_MEDIA) throw new Error('Media KV binding is not configured.');
  if (buffer.byteLength > 5 * 1024 * 1024) throw new Error('Use Direct Transfer for files larger than 5 MB.');
  const id = crypto.randomUUID();
  const now = Date.now();
  const expiry = now + 30 * 86400000;
  const result = await runtime().cloudflareEnv.SYNAX_DB.prepare(`INSERT INTO synax_media_reservations (id, bytes, expires_at)
    SELECT ?, ?, ? WHERE (SELECT COALESCE(SUM(bytes),0) FROM synax_media_reservations WHERE expires_at > ?) + ? <= 300000000`)
    .bind(id, buffer.byteLength, expiry + 86400000, now, buffer.byteLength).run();
  if (!result.meta?.changes) throw new Error('Media storage is full. Use Direct Transfer instead.');
  const safeMime = /^(image\/(jpeg|png|webp|gif|avif)|audio\/[a-z0-9.+-]+|video\/[a-z0-9.+-]+)$/.test(mime) ? mime : 'application/octet-stream';
  await runtime().cloudflareEnv.SYNAX_MEDIA.put(id, buffer, { expiration: Math.floor(expiry / 1000), metadata: { mime: safeMime, name: name.slice(0, 180) } });
  return `/api/media/${id}`;
}

async function persistToSupabase(snapshot: DbSchema) {
  const scope = runtime();
  await persistStateChanges(scope.cloudflareEnv.SYNAX_DB, scope.baseline, snapshot);
  scope.baseline = cloneDb(snapshot);
}

async function loadDbFromSupabase(): Promise<DbSchema | null> {
  const res = await supabaseFetch(`/rest/v1/${SUPABASE_STATE_TABLE}?id=eq.${encodeURIComponent(SUPABASE_STATE_ID)}&select=state&limit=1`);
  const rows = await res.json() as Array<{ state: DbSchema }>;
  return rows[0]?.state || null;
}

type SupabaseMessageRow = {
  id: string;
  client_message_id?: string | null;
  sender_id: 'person_1' | 'person_2' | 'system';
  type: 'text' | 'image' | 'video' | 'file' | 'voice' | 'system';
  text?: string | null;
  file_url?: string | null;
  file_name?: string | null;
  file_size?: number | null;
  audio_duration?: number | null;
  timestamp: number;
  status: 'sent' | 'delivered' | 'read';
  reactions?: Record<string, string> | null;
  reply_to?: { id: string; text: string; senderName: string } | null;
  is_pinned?: boolean | null;
  is_edited?: boolean | null;
  deleted?: boolean | null;
};

function rowToChatMessage(row: SupabaseMessageRow): any {
  return {
    id: row.id,
    clientMessageId: row.client_message_id || undefined,
    senderId: row.sender_id,
    type: row.type,
    text: row.text || '',
    fileUrl: row.file_url || undefined,
    fileName: row.file_name || undefined,
    fileSize: row.file_size == null ? undefined : Number(row.file_size),
    audioDuration: row.audio_duration == null ? undefined : Number(row.audio_duration),
    timestamp: Number(row.timestamp),
    status: row.status,
    reactions: row.reactions || {},
    replyTo: (() => {
      const value = row.reply_to;
      if (!value) return undefined;
      if (typeof value === 'string') {
        try { return JSON.parse(value); } catch { return undefined; }
      }
      return value;
    })(),
    isPinned: Boolean(row.is_pinned),
    isEdited: Boolean(row.is_edited),
    deleted: Boolean(row.deleted),
  };
}

function chatMessageToRow(message: any, clientMessageId?: string | null): SupabaseMessageRow {
  return {
    id: String(message.id),
    client_message_id: clientMessageId || null,
    sender_id: message.senderId,
    type: message.type,
    text: message.text || '',
    file_url: message.fileUrl || null,
    file_name: message.fileName || null,
    file_size: message.fileSize == null ? null : Number(message.fileSize),
    audio_duration: message.audioDuration == null ? null : Number(message.audioDuration),
    timestamp: Number(message.timestamp),
    status: message.status || 'sent',
    reactions: message.reactions || {},
    reply_to: message.replyTo || null,
    is_pinned: Boolean(message.isPinned),
    is_edited: Boolean(message.isEdited),
    deleted: Boolean(message.deleted),
  };
}

async function loadMessagesFromSupabase(): Promise<any[]> {
  // Supabase is the canonical long-term message history. The Durable Object
  // queue only supplements rows which have not reached Supabase yet.
  // IMPORTANT: a failed Durable Object queue read must NOT block canonical
  // history. Previously that read ran before the try/catch, so one unhealthy
  // realtime request caused GET /api/messages to fail even while Supabase had
  // the messages. That made messages appear to vanish after refresh.
  let pending: any[] = [];
  try {
    pending = await loadPendingMessagesFromRealtime();
  } catch (error) {
    console.warn(
      'SYNAX realtime pending queue unavailable; continuing with Supabase message history:',
      error,
    );
  }

  const pageSize = 1000;
  const rows: SupabaseMessageRow[] = [];
  try {
    // Read every page rather than silently truncating history at 5,000 rows.
    // PostgREST commonly caps a response at 1,000 rows. Request newest-first,
    // then restore chronological order before returning to the chat UI.
    for (let offset = 0; ; offset += pageSize) {
      const path =
        `/rest/v1/${SUPABASE_MESSAGES_TABLE}?select=id,client_message_id,sender_id,type,text,file_url,file_name,file_size,audio_duration,timestamp,status,reactions,reply_to,is_pinned,is_edited,deleted` +
        `&order=timestamp.desc,id.desc&limit=${pageSize}&offset=${offset}`;
      const response = await supabaseFetch(path, {
        headers: { 'Cache-Control': 'no-cache' },
      });
      const page = await response.json() as SupabaseMessageRow[];
      if (!Array.isArray(page)) {
        throw new Error('Supabase returned an invalid message history response.');
      }
      rows.push(...page);
      if (page.length < pageSize) break;
    }
  } catch (error) {
    if (isMissingDataApiTableError(error)) {
      const detail = error instanceof Error ? error.message : String(error);
      throw new Error(
        `Canonical chat history public.${SUPABASE_MESSAGES_TABLE} is not accessible through the Supabase Data API. ` +
        `Check Data API exposure, the server-side key/permissions, and the PostgREST schema cache. Details: ${detail}`
      );
    }
    console.error('SYNAX canonical message history fetch failed:', error);
    throw error;
  }

  // Client retries and Durable Object pending entries may overlap with rows
  // already committed to Supabase. Deduplicate by client ID first, then row ID.
  const unique = new Map<string, SupabaseMessageRow>();
  for (const row of rows) {
    const key = String(row.client_message_id || row.id || '');
    if (key && !unique.has(key)) unique.set(key, row);
  }
  const messages = Array.from(unique.values())
    .map(rowToChatMessage)
    .sort((a: any, b: any) =>
      Number(a.timestamp) - Number(b.timestamp) || String(a.id).localeCompare(String(b.id))
    );

  return mergePendingMessages(messages, pending);
}

async function findMessageById(id: string): Promise<any | null> {
  const res = await supabaseFetch(
    `/rest/v1/${SUPABASE_MESSAGES_TABLE}?id=eq.${encodeURIComponent(id)}&select=id,client_message_id,sender_id,type,text,file_url,file_name,file_size,audio_duration,timestamp,status,reactions,reply_to,is_pinned,is_edited,deleted&limit=1`,
    { headers: { 'Cache-Control': 'no-cache' } },
  );
  const rows = await res.json() as SupabaseMessageRow[];
  return rows[0] ? rowToChatMessage(rows[0]) : null;
}

async function findMessageByClientId(clientMessageId: string): Promise<any | null> {
  const res = await supabaseFetch(
    `/rest/v1/${SUPABASE_MESSAGES_TABLE}?client_message_id=eq.${encodeURIComponent(clientMessageId)}&select=id,client_message_id,sender_id,type,text,file_url,file_name,file_size,audio_duration,timestamp,status,reactions,reply_to,is_pinned,is_edited,deleted&limit=1`,
    { headers: { 'Cache-Control': 'no-cache' } },
  );
  const rows = await res.json() as SupabaseMessageRow[];
  return rows[0] ? rowToChatMessage(rows[0]) : null;
}

async function insertMessageToSupabase(message: any, clientMessageId?: string | null): Promise<any> {
  const row = chatMessageToRow(message, clientMessageId);
  const useIdempotency = Boolean(clientMessageId);
  const path = useIdempotency
    ? `/rest/v1/${SUPABASE_MESSAGES_TABLE}?on_conflict=client_message_id`
    : `/rest/v1/${SUPABASE_MESSAGES_TABLE}?on_conflict=id`;

  const res = await supabaseFetch(path, {
    method: 'POST',
    headers: { Prefer: 'resolution=ignore-duplicates,return=representation' },
    body: JSON.stringify(row),
  });
  const rows = await res.json().catch(() => []);
  if (Array.isArray(rows) && rows[0]) return rowToChatMessage(rows[0]);

  // A safe idempotent retry can be ignored by Postgres because the row already
  // exists. Confirm that canonical row before reporting the message as saved.
  const existing = useIdempotency
    ? await findMessageByClientId(String(clientMessageId))
    : await findMessageById(String(message.id));
  if (existing) return existing;
  throw new Error('Supabase did not return or confirm the saved chat message.');
}

async function updateMessageInSupabase(id: string, patch: Record<string, unknown>): Promise<any | null> {
  const res = await supabaseFetch(`/rest/v1/${SUPABASE_MESSAGES_TABLE}?id=eq.${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { Prefer: 'return=representation' },
    body: JSON.stringify(patch),
  });
  const rows = await res.json().catch(() => []);
  return Array.isArray(rows) && rows[0] ? rowToChatMessage(rows[0]) : null;
}

async function markMessagesReadInSupabase(senderId: 'person_1' | 'person_2', messageIds?: string[]) {
  const safeIds = Array.isArray(messageIds)
    ? messageIds.filter((id) => /^[A-Za-z0-9._:-]{1,160}$/.test(String(id))).slice(0, 200)
    : [];
  const idFilter = safeIds.length
    ? `&id=in.(${safeIds.map((id) => encodeURIComponent(String(id))).join(',')})`
    : '';
  const res = await supabaseFetch(
    `/rest/v1/${SUPABASE_MESSAGES_TABLE}?sender_id=eq.${senderId}&status=neq.read${idFilter}`,
    {
      method: 'PATCH',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify({ status: 'read' }),
    },
  );
  const rows = await res.json().catch(() => []);
  return Array.isArray(rows) ? rows.length : 0;
}

async function clearMessagesInSupabase(seedMessages: any[]) {
  // Admin clear/seed operations target the canonical table only. Never pretend
  // a local Worker snapshot was a successful database operation.
  await supabaseFetch(`/rest/v1/${SUPABASE_MESSAGES_TABLE}?id=not.is.null`, {
    method: 'DELETE',
    headers: { Prefer: 'return=minimal' },
  });
  if (seedMessages.length) {
    await supabaseFetch(`/rest/v1/${SUPABASE_MESSAGES_TABLE}?on_conflict=id`, {
      method: 'POST',
      headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' },
      body: JSON.stringify(seedMessages.map((message) => chatMessageToRow(message))),
    });
  }
}

type UserUsageRow = {
  user_id: 'person_1' | 'person_2';
  continuous_used_seconds: number;
  daily_used_seconds: number;
  daily_usage_date?: string | null;
  active: boolean;
  active_started_at?: number | null;
  last_heartbeat: number;
  last_seen: number;
  updated_at?: string | null;
  usage_version: number;

};

function normalizePresenceTimestamp(value: unknown): number {
  if (typeof value === 'number' && Number.isFinite(value)) {
    if (value <= 0) return 0;
    return value < 100_000_000_000 ? Math.round(value * 1000) : Math.round(value);
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return 0;
    if (/^\d+(?:\.\d+)?$/.test(trimmed)) {
      const numeric = Number(trimmed);
      if (!Number.isFinite(numeric) || numeric <= 0) return 0;
      return numeric < 100_000_000_000 ? Math.round(numeric * 1000) : Math.round(numeric);
    }
    const parsed = Date.parse(trimmed);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  }
  return 0;
}

function isRecentlyHeartbeating(lastHeartbeat: unknown, now = Date.now()): boolean {
  const timestamp = normalizePresenceTimestamp(lastHeartbeat);
  return timestamp > 0 && now - timestamp <= 15_000;
}

function makeDefaultUsageRow(userId: 'person_1' | 'person_2'): UserUsageRow {
  return {
    user_id: userId,
    continuous_used_seconds: 0,
    daily_used_seconds: 0,
    daily_usage_date: getIndiaDateKey(),
    active: false,
    active_started_at: null,
    last_heartbeat: 0,
    last_seen: 0,
    updated_at: null,
    usage_version: 0,
  };
}

function usageFromLegacyUser(userId: 'person_1' | 'person_2'): UserUsageRow {
  const user = runtime().db.users[userId] as any;
  return {
    user_id: userId,
    continuous_used_seconds: Number(user.activeUsageSeconds || user.dailyUsageSeconds || 0),
    daily_used_seconds: Number(user.dailyUsageSeconds || 0),
    daily_usage_date: user.dailyUsageDate || getIndiaDateKey(),
    active: false,
    active_started_at: null,
    last_heartbeat: normalizePresenceTimestamp(user.lastActiveTimestamp),
    last_seen: normalizePresenceTimestamp(user.lastActiveTimestamp),
    updated_at: null,
    usage_version: 0,
  };
}

function mirrorUsageToLegacyUser(row: UserUsageRow) {
  const user = runtime().db.users[row.user_id] as any;
  user.activeUsageSeconds = Number(row.continuous_used_seconds || 0);
  user.dailyUsageSeconds = Number(row.daily_used_seconds || 0);
  user.dailyUsageDate = row.daily_usage_date || getIndiaDateKey();
  user.lastActiveTimestamp = Number(row.last_seen || 0) || undefined;
  user.activeSessionStartedAt = row.active_started_at || undefined;
}

async function loadUsageRow(userId: 'person_1' | 'person_2'): Promise<UserUsageRow> {
  if (runtime().usageTableAvailable === false) return usageFromLegacyUser(userId);
  try {
    const res = await supabaseFetch(
      `/rest/v1/${SUPABASE_USER_USAGE_TABLE}?user_id=eq.${userId}&select=user_id,continuous_used_seconds,daily_used_seconds,daily_usage_date,active,active_started_at,last_heartbeat,last_seen,updated_at,usage_version&limit=1`
    );
    const rows = await res.json() as any[];
    runtime().usageTableAvailable = true;
    const row = rows[0];
    if (!row) {
      const created = makeDefaultUsageRow(userId);
      await saveUsageRow(created);
      return created;
    }
    return {
      user_id: userId,
      continuous_used_seconds: Number(row.continuous_used_seconds || 0),
      daily_used_seconds: Number(row.daily_used_seconds || 0),
      daily_usage_date: row.daily_usage_date || null,
      active: Boolean(row.active),
      active_started_at: row.active_started_at == null ? null : Number(row.active_started_at),
      last_heartbeat: normalizePresenceTimestamp(row.last_heartbeat),
      last_seen: normalizePresenceTimestamp(row.last_seen),
      updated_at: typeof row.updated_at === 'string' ? row.updated_at : null,
      usage_version: Number(row.usage_version || 0),
    };
  } catch (error) {
    if (isMissingDataApiTableError(error)) {
      runtime().usageTableAvailable = false;
      return usageFromLegacyUser(userId);
    }
    throw error;
  }
}

async function loadAllUsageRows(): Promise<Record<'person_1' | 'person_2', UserUsageRow>> {
  if (runtime().usageTableAvailable === false) {
    return {
      person_1: usageFromLegacyUser('person_1'),
      person_2: usageFromLegacyUser('person_2'),
    };
  }
  try {
    const res = await supabaseFetch(
      `/rest/v1/${SUPABASE_USER_USAGE_TABLE}?select=user_id,continuous_used_seconds,daily_used_seconds,daily_usage_date,active,active_started_at,last_heartbeat,last_seen,updated_at,usage_version`
    );
    const rows = await res.json() as any[];
    runtime().usageTableAvailable = true;
    const result = {
      person_1: makeDefaultUsageRow('person_1'),
      person_2: makeDefaultUsageRow('person_2'),
    };
    for (const row of rows) {
      if (row.user_id === 'person_1' || row.user_id === 'person_2') {
        result[row.user_id] = {
          user_id: row.user_id,
          continuous_used_seconds: Number(row.continuous_used_seconds || 0),
          daily_used_seconds: Number(row.daily_used_seconds || 0),
          daily_usage_date: row.daily_usage_date || null,
          active: Boolean(row.active),
          active_started_at: row.active_started_at == null ? null : Number(row.active_started_at),
          last_heartbeat: normalizePresenceTimestamp(row.last_heartbeat),
          last_seen: normalizePresenceTimestamp(row.last_seen),
          updated_at: typeof row.updated_at === 'string' ? row.updated_at : null,
          usage_version: Number(row.usage_version || 0),
        };
      }
    }
    for (const userId of ['person_1', 'person_2'] as const) {
      if (!rows.some((row) => row.user_id === userId)) await saveUsageRow(result[userId]);
    }
    return result;
  } catch (error) {
    if (isMissingDataApiTableError(error)) {
      runtime().usageTableAvailable = false;
      return {
        person_1: usageFromLegacyUser('person_1'),
        person_2: usageFromLegacyUser('person_2'),
      };
    }
    throw error;
  }
}

async function checkpointUsageAtomically(
  userId: 'person_1' | 'person_2',
  active: boolean,
  now = Date.now(),
): Promise<UserUsageRow | null> {
  if (runtime().usageCheckpointRpcAvailable === false) return null;

  try {
    const res = await supabaseFetch('/rest/v1/rpc/synax_checkpoint_usage', {
      method: 'POST',
      body: JSON.stringify({
        p_user_id: userId,
        p_now_ms: now,
        p_active: active,
        p_today: getIndiaDateKey(now),
        p_grace_ms: 15000,
      }),
    });
    const payload = await res.json();
    const row = Array.isArray(payload) ? payload[0] : payload;
    if (!row) throw new Error('SYNAX timer RPC returned no usage row.');
    runtime().usageCheckpointRpcAvailable = true;
    return {
      user_id: userId,
      continuous_used_seconds: Number(row.continuous_used_seconds || 0),
      daily_used_seconds: Number(row.daily_used_seconds || 0),
      daily_usage_date: row.daily_usage_date || null,
      active: Boolean(row.active),
      active_started_at: row.active_started_at == null ? null : Number(row.active_started_at),
      last_heartbeat: normalizePresenceTimestamp(row.last_heartbeat),
      last_seen: normalizePresenceTimestamp(row.last_seen),
      updated_at: typeof row.updated_at === 'string' ? row.updated_at : null,
      usage_version: Number(row.usage_version || 0),
    };
  } catch (error) {
    const message = String(error instanceof Error ? error.message : error || '');
    if (/PGRST202|PGRST204|42883|function .*synax_checkpoint_usage.*does not exist|schema cache/i.test(message)) {
      runtime().usageCheckpointRpcAvailable = false;
      return null;
    }
    throw error;
  }
}

async function saveUsageRow(row: UserUsageRow) {
  mirrorUsageToLegacyUser(row);
  if (runtime().usageTableAvailable === false) {
    await saveDbSync();
    return;
  }
  try {
    await supabaseFetch(`/rest/v1/${SUPABASE_USER_USAGE_TABLE}?on_conflict=user_id`, {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify({ ...row, updated_at: new Date().toISOString(), usage_version: Number(row.usage_version || 0) }),
    });
    runtime().usageTableAvailable = true;
  } catch (error) {
    if (isMissingDataApiTableError(error)) {
      runtime().usageTableAvailable = false;
      await saveDbSync();
      return;
    }
    throw error;
  }
}

// SYNAX uses India time for daily resets and display timestamps.
function getIndiaDateKey(timestamp = Date.now()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(timestamp));
}

function getIndiaDayStart(timestamp = Date.now()): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date(timestamp));
  const values: Record<string, string> = {};
  for (const part of parts) values[part.type] = part.value;
  return Date.UTC(Number(values.year), Number(values.month) - 1, Number(values.day)) - (5.5 * 60 * 60 * 1000);
}

function activeElapsedSeconds(row: UserUsageRow, now: number): number {
  if (!row.active || !row.active_started_at) return 0;
  const lastHeartbeat = row.last_heartbeat || row.active_started_at;
  // Keep the local fallback aligned with the 15-second grace used by the
  // atomic Supabase checkpoint RPC and presence freshness checks.
  const effectiveEnd = Math.min(now, lastHeartbeat + 15000);
  return Math.max(0, Math.floor((effectiveEnd - row.active_started_at) / 1000));
}

/**
 * Daily-reset mode is the authoritative policy when the admin switch is on.
 * Keep timeStrategy for backward compatibility with older saved settings.
 */
function isDailyResetEnabled(): boolean {
  return runtime().db.settings.dailyResetAtMidnight === true || runtime().db.settings.timeStrategy === 'daily';
}

function normalizeTimeSettings() {
  // SYNAX uses one fixed policy: each configured allowance is a daily allowance
  // and is restored only by the scheduled 12:00 AM Asia/Kolkata reset.
  // Normal requests, refreshes, reconnects and heartbeats never reset usage.
  runtime().db.settings.dailyResetAtMidnight = true;
  runtime().db.settings.timeStrategy = 'daily';
}

function computeTimeStatusFromUsage(userId: 'person_1' | 'person_2', usage: UserUsageRow, now = Date.now()) {
  const user = runtime().db.users[userId] as any;
  const allowedMinutes = Number(user.allowedMinutes ?? 60);
  const hasLimit = allowedMinutes > 0;
  const allowedSeconds = hasLimit ? allowedMinutes * 60 : 86400;
  const strategy = isDailyResetEnabled() ? 'daily' : (runtime().db.settings.timeStrategy || 'continuous');
  let usedSeconds = 0;
  if (strategy === 'continuous') {
    usedSeconds = Number(usage.continuous_used_seconds || 0) + activeElapsedSeconds(usage, now);
  } else {
    // The request path never resets based on the calendar date. The scheduled
    // midnight job is the sole automatic reset authority.
    usedSeconds = Number(usage.daily_used_seconds || 0);
    if (usage.active && usage.active_started_at) {
      const lastHeartbeat = usage.last_heartbeat || usage.active_started_at;
      const effectiveEnd = Math.min(now, lastHeartbeat + 15000);
      usedSeconds += Math.max(0, Math.floor((effectiveEnd - Number(usage.active_started_at)) / 1000));
    }
  }
  const remainingSeconds = Math.max(0, allowedSeconds - usedSeconds);
  return {
    hasLimit,
    mode: strategy,
    allowedSeconds,
    remainingSeconds,
    isExpired: hasLimit && remainingSeconds <= 0,
    customMessage: runtime().db.settings.timeOverMessage,
    serverTimestamp: now,
    dailyUsageDate: usage.daily_usage_date || null,
    usageUpdatedAt: usage.updated_at || null,
    usageVersion: Number(usage.usage_version || 0),
    warnings: (runtime().db.settings.warningMinutes || [10, 5, 1]).map((m) => Number(m) * 60),
  };
}

async function getPersistentTimeRemaining(userId: 'person_1' | 'person_2') {
  const usage = await loadUsageRow(userId);
  return computeTimeStatusFromUsage(userId, usage);
}

async function setPersistentChatPresence(userId: 'person_1' | 'person_2', active: boolean) {
  const now = Date.now();

  // Atomically checkpoint the usage row in Supabase. This prevents one
  // Cloudflare isolate/reconnect from overwriting a newer timer state.
  const atomic = await checkpointUsageAtomically(userId, active, now);
  if (atomic) return computeTimeStatusFromUsage(userId, atomic, now);

  // The V39 timer is authoritative in Supabase. Never fall back to the old
  // in-memory usage model because a stale Worker isolate can resurrect time.
  if (runtime().usageCheckpointRpcAvailable === false) {
    throw new Error('SYNAX authoritative timer SQL is not installed. Apply the D1 schema migrations.');
  }
  const usage = await loadUsageRow(userId);
  const wasActive = Boolean(usage.active);

  if (active) {
    if (!usage.active || !usage.active_started_at) usage.active_started_at = now;
    usage.active = true;
    usage.last_heartbeat = now;
  } else {
    const elapsed = activeElapsedSeconds(usage, now);
    if (wasActive && elapsed > 0 && usage.active_started_at) {
      usage.daily_used_seconds = Number(usage.daily_used_seconds || 0) + elapsed;
    }
    usage.active = false;
    usage.active_started_at = null;
    usage.last_heartbeat = now;
    if (wasActive) usage.last_seen = now;
  }

  await saveUsageRow(usage);
  return computeTimeStatusFromUsage(userId, usage, now);
}

async function getPersistentPresenceState(userId: 'person_1' | 'person_2') {
  const usage = await loadUsageRow(userId);
  const now = Date.now();
  const lastHeartbeat = normalizePresenceTimestamp(usage.last_heartbeat);
  const lastSeen = normalizePresenceTimestamp(usage.last_seen);
  const isOnline = Boolean(usage.active && isRecentlyHeartbeating(lastHeartbeat, now));
  return { active: isOnline, lastHeartbeat, lastSeen };
}

async function getPersistentPresenceSummary() {
  const rows = await loadAllUsageRows();
  const now = Date.now();
  const result: { person_1: boolean; person_2: boolean; lastSeen_1: number; lastSeen_2: number } = {
    person_1: false, person_2: false, lastSeen_1: 0, lastSeen_2: 0,
  };
  for (const userId of ['person_1', 'person_2'] as const) {
    const row = rows[userId];
    const online = Boolean(row.active && row.last_heartbeat && now - row.last_heartbeat <= 12000);
    result[userId] = online;
    result[userId === 'person_1' ? 'lastSeen_1' : 'lastSeen_2'] = Number(row.last_seen || 0);
  }
  return result;
}

async function resetPersistentUsage(userId: 'person_1' | 'person_2', now = Date.now()) {
  const date = getIndiaDateKey(now);
  await runtime().cloudflareEnv.SYNAX_DB.prepare(`INSERT INTO synax_user_usage
    (user_id,continuous_used_seconds,daily_used_seconds,daily_usage_date,active,last_seen,updated_at,usage_version)
    VALUES (?,0,0,?,0,?,?,1)
    ON CONFLICT(user_id) DO UPDATE SET continuous_used_seconds=0,daily_used_seconds=0,
    daily_usage_date=excluded.daily_usage_date,
    last_seen=CASE WHEN last_seen=0 THEN excluded.last_seen ELSE last_seen END,
    last_heartbeat=CASE WHEN active=1 THEN excluded.last_seen ELSE last_heartbeat END,
    active_started_at=CASE WHEN active=1 THEN excluded.last_seen ELSE NULL END,
    updated_at=excluded.updated_at,usage_version=usage_version+1`)
    .bind(userId,date,now,new Date(now).toISOString()).run();
  const usage = await loadUsageRow(userId);
  return computeTimeStatusFromUsage(userId, usage, now);
}

/**
 * Reset both users' daily allowance at the India-local midnight boundary.
 * This is intentionally persisted in synax_user_usage so it works across
 * Cloudflare Worker isolates and survives refresh/reconnects.
 */
export async function runDailyUsageReset(scheduledTime = Date.now()): Promise<{ reset: boolean; date: string }> {
  if (!runtime().db) {
    await initializeDatabase();
  } else {
    await refreshDbFromSupabase(true);
  }

  normalizeTimeSettings();
  const resetDate = getIndiaDateKey(scheduledTime);

  try {
    const res = await supabaseFetch('/rest/v1/rpc/synax_reset_daily_usage', {
      method: 'POST',
      body: JSON.stringify({
        p_reset_date: resetDate,
        p_reset_at_ms: scheduledTime,
      }),
    });
    const payload = await res.json();
    const rows = Array.isArray(payload) ? payload : [];

    for (const row of rows) {
      if (row?.user_id !== 'person_1' && row?.user_id !== 'person_2') continue;
      const userId = row.user_id as 'person_1' | 'person_2';
      const usage: UserUsageRow = {
        user_id: userId,
        continuous_used_seconds: Number(row.continuous_used_seconds || 0),
        daily_used_seconds: Number(row.daily_used_seconds || 0),
        daily_usage_date: row.daily_usage_date || resetDate,
        active: Boolean(row.active),
        active_started_at: row.active_started_at == null ? null : Number(row.active_started_at),
        last_heartbeat: normalizePresenceTimestamp(row.last_heartbeat),
        last_seen: normalizePresenceTimestamp(row.last_seen),
        updated_at: typeof row.updated_at === 'string' ? row.updated_at : null,
        usage_version: Number(row.usage_version || 0),
      };
      const timeStatus = computeTimeStatusFromUsage(userId, usage, Date.now());
      broadcast({ type: 'time:tick', userId, timeStatus });
    }

    runtime().usageCheckpointRpcAvailable = true;
    console.log(`✦ SYNAX daily usage reset completed for ${resetDate}`);
    return { reset: true, date: resetDate };
  } catch (error) {
    const message = String(error instanceof Error ? error.message : error || '');
    if (!/PGRST202|PGRST204|42883|function .*synax_reset_daily_usage.*does not exist|schema cache/i.test(message)) {
      throw error;
    }

    throw new Error('SYNAX daily reset SQL is not installed. Apply the D1 schema migrations.');
    /* const rows = await loadAllUsageRows();
    for (const userId of ['person_1', 'person_2'] as const) {
      const usage = rows[userId];
      if (usage.daily_usage_date === resetDate) continue;

      const heartbeat = normalizePresenceTimestamp(usage.last_heartbeat);
      const activeAtReset = Boolean(
        usage.active &&
        heartbeat > 0 &&
        heartbeat <= Date.now() + 15_000 &&
        heartbeat >= scheduledTime - 15_000
      );

      usage.daily_usage_date = resetDate;
      usage.daily_used_seconds = 0;
      if (activeAtReset) {
        usage.active = true;
        usage.active_started_at = scheduledTime;
      } else if (usage.active) {
        usage.active = false;
        usage.active_started_at = null;
        usage.last_seen = heartbeat || usage.last_seen || scheduledTime;
      }

      await saveUsageRow(usage);
      const timeStatus = computeTimeStatusFromUsage(userId, usage, Date.now());
      broadcast({ type: 'time:tick', userId, timeStatus });
    }

    console.log(`✦ SYNAX daily usage reset completed for ${resetDate} (fallback)`);
    return { reset: true, date: resetDate }; */
  }
}

async function getSessionFromSupabase(token: string): Promise<DbSchema['sessions'][string] | null> {
  if (!validSessionToken(token)) return null;
  const row: any = await runtime().cloudflareEnv.SYNAX_DB.prepare('SELECT * FROM synax_sessions WHERE token = ?').bind(token).first();
  if (!isSessionValid(row)) return null;
  return { token, userId: row.user_id, sessionStart: Number(row.session_start), lastActive: Number(row.last_active), allowedSeconds: Number(row.allowed_seconds), isExpired: Boolean(row.is_expired), active: Boolean(row.active) };
}

async function revokeAccountSessions(userId: 'person_1'|'person_2'|'admin', exceptToken = '') {
  await runtime().cloudflareEnv.SYNAX_DB.prepare('DELETE FROM synax_sessions WHERE user_id=? AND token<>?').bind(userId,exceptToken).run();
  for (const [key, session] of Object.entries(runtime().db.sessions)) if (session.userId === userId && key !== exceptToken) { delete runtime().db.sessions[key]; runtime().sessionCache.delete(key); }
  // Internal event is intercepted by the Durable Object, never sent to clients.
  if (userId !== 'admin') await revokeRealtime({userId,exceptToken});
}
async function revokeRealtime(payload: any) {
  const hub = runtime().cloudflareEnv.SYNAX_REALTIME_HUB;
  if (!hub) return;
  const result = await hub.get(hub.idFromName('main')).fetch(new Request('https://synax.internal/revoke-session', {method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(payload)}));
  if (!result.ok) throw new Error('Realtime session revocation failed.');
}

async function saveSessionToSupabase(session: DbSchema['sessions'][string]) {
  await runtime().cloudflareEnv.SYNAX_DB.prepare(`INSERT INTO synax_sessions(token,user_id,session_start,last_active,allowed_seconds,is_expired,active,ended_at) VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(token) DO UPDATE SET last_active=excluded.last_active,allowed_seconds=excluded.allowed_seconds,is_expired=excluded.is_expired,active=excluded.active,ended_at=excluded.ended_at`).bind(session.token,session.userId,session.sessionStart,session.lastActive,session.allowedSeconds,Number(session.isExpired),Number(Boolean(session.active)),session.endedAt??null).run();
  runtime().db.sessions[session.token]=session;
}
async function deleteSessionFromSupabase(token: string, userId?: string) {
  await runtime().cloudflareEnv.SYNAX_DB.prepare('DELETE FROM synax_sessions WHERE token=?').bind(token).run();
  delete runtime().db.sessions[token];
  runtime().sessionCache.delete(token);
  if (userId !== 'admin') await revokeRealtime({token});
}

async function listSessionsFromSupabase() {
  if (!useSupabase || runtime().sessionsTableAvailable === false) {
    await refreshDbFromSupabase(true);
    return Object.values(runtime().db.sessions);
  }
  try {
    const res = await supabaseFetch(
      `/rest/v1/${SUPABASE_SESSIONS_TABLE}?select=token,user_id,session_start,last_active,allowed_seconds,is_expired,active,ended_at&order=session_start.desc`
    );
    runtime().sessionsTableAvailable = true;
    const rows = await res.json() as any[];
    return rows.map((row) => ({
      token: row.token,
      userId: row.user_id,
      sessionStart: Number(row.session_start),
      lastActive: Number(row.last_active),
      allowedSeconds: Number(row.allowed_seconds),
      isExpired: Boolean(row.is_expired),
      active: Boolean(row.active),
      ...(row.ended_at == null ? {} : { endedAt: Number(row.ended_at) }),
    }));
  } catch (error) {
    if (!isMissingDataApiTableError(error)) throw error;
    runtime().sessionsTableAvailable = false;
    await refreshDbFromSupabase(true);
    return Object.values(runtime().db.sessions);
  }
}

// Only fixed diagnostic categories are exposed by the Worker health endpoint.
export class SynaxStartupError extends Error {
  constructor(public readonly code: string, cause?: unknown) {
    super('SYNAX startup failed: ' + code, { cause });
    this.name = 'SynaxStartupError';
  }
}

async function initializeDatabase() {
  if (!runtime().cloudflareEnv?.SYNAX_DB) throw new SynaxStartupError('D1_BINDING');
  let state: DbSchema | null;
  try {
    state = await loadDbFromSupabase();
  } catch (error) {
    throw new SynaxStartupError('D1_READ', error);
  }
  if (!state) {
    const env = runtime().cloudflareEnv || {};
    const values = [env.SYNAX_PERSON_1_INITIAL_PASSWORD, env.SYNAX_PERSON_2_INITIAL_PASSWORD, env.SYNAX_ADMIN_INITIAL_PASSWORD];
    if (values.some(value => !validPassword(value) || value.startsWith('replace-with-')) || new Set(values).size !== 3) {
      throw new SynaxStartupError('INITIAL_SECRETS');
    }
    if (!env.SYNAX_REALTIME_HUB) throw new SynaxStartupError('REALTIME_BINDING');
    let hashes: InitialPasswordHashes;
    try {
      hashes = await getInitialPasswordHashesFromEnvironment();
    } catch (error) {
      throw new SynaxStartupError(error instanceof CredentialServiceError ? error.code : 'CREDENTIAL_SERVICE');
    }
    const seed = getInitialDb(hashes);
    try {
      await env.SYNAX_DB.prepare('INSERT INTO synax_state (id,state,updated_at) VALUES (?,?,?) ON CONFLICT(id) DO NOTHING').bind(SUPABASE_STATE_ID, JSON.stringify(seed), new Date().toISOString()).run();
      state = await loadDbFromSupabase();
    } catch (error) {
      throw new SynaxStartupError('D1_WRITE', error);
    }
  }
  if (!state?.users?.person_1 || !state.users.person_2 || !state.admin || !state.settings || !state.sessions) {
    throw new SynaxStartupError('INVALID_STATE');
  }
  // One-time identity update for existing D1 deployments. Preserve IDs, passwords,
  // settings, sessions and later admin profile edits. Atomic and idempotent.
  if ((state as any).identityDesignRevision !== 1) {
    try {
      await runtime().cloudflareEnv.SYNAX_DB.prepare(`UPDATE synax_state SET
        state=json_set(state,'$.users.person_1.name','Sopie','$.users.person_2.name','Sopie',
          '$.users.person_1.nickname','Sopie','$.users.person_2.nickname','Sopie',
          '$.identityDesignRevision',1), updated_at=?
        WHERE id='main' AND COALESCE(json_extract(state,'$.identityDesignRevision'),0)<>1`)
        .bind(new Date().toISOString()).run();
      state = await loadDbFromSupabase();
      if (!state) throw new Error('State unavailable');
    } catch (error) { throw new SynaxStartupError('D1_WRITE',error); }
  }
  runtime().db = state;
  runtime().baseline = cloneDb(state);
  normalizeTimeSettings();

  // Do not load or seed the entire chat history during Worker startup.
  // Chat history is fetched asynchronously by the chat screen, which keeps
  // first paint/login fast and avoids a heavy Supabase round-trip on every isolate.
  runtime().db.messages = Array.isArray(runtime().db.messages) ? runtime().db.messages : [];

  for (const id of ['person_1', 'person_2'] as const) {
    const user = runtime().db.users[id] as any;
    user.activeUsageSeconds ??= 0;
    user.activeSessionCount = 0;
    user.activeSessionStartedAt = undefined;
    user.sessionStartTimestamp = undefined;
  }

  // Storage is already created by the SQL schema in normal deployments.
  // Do not block application startup on a non-critical bucket check.


  // Sessions are already persisted when they are created or updated. Rewriting
  // every session sequentially on every new Cloudflare isolate adds cold-start
  // latency and unnecessary Supabase traffic, so startup only resets the
  // in-memory active flag.
  for (const session of Object.values(runtime().db.sessions) as any[]) session.active = false;
  runtime().lastRemoteSync = Date.now();
  console.log('SYNAX Cloudflare persistence: D1');
}

async function refreshDbFromSupabase(force = false) {
  if (!useSupabase || !runtime().db) return;
  const now = Date.now();
  if (!force && now - runtime().lastRemoteSync < STATE_REFRESH_TTL_MS) return;
  if (runtime().stateRefreshInFlight) return runtime().stateRefreshInFlight;
  await flushPersistence();

  runtime().stateRefreshInFlight = (async () => {
    try {
      const remote = await loadDbFromSupabase();
      if (remote) {
        runtime().db = remote;
        runtime().baseline = cloneDb(remote);
        const beforeDailyReset = (runtime().db.settings as any)?.dailyResetAtMidnight;
        const beforeStrategy = runtime().db.settings.timeStrategy;
        normalizeTimeSettings();
        if (beforeDailyReset !== (runtime().db.settings as any)?.dailyResetAtMidnight || beforeStrategy !== runtime().db.settings.timeStrategy) {
          void saveDbSync();
        }
        runtime().lastRemoteSync = Date.now();
      }
    } catch (err) {
      // Keep the last known good state for transient Supabase failures.
      console.error('Failed to refresh SYNAX state:', err);
      if (force) throw err;
    } finally {
      runtime().stateRefreshInFlight = null;
    }
  })();
  return runtime().stateRefreshInFlight;
}

function saveDbSync(): Promise<void> {
  const snapshot = cloneDb(runtime().db);
  // Sessions live exclusively in D1; do not replicate bearer tokens into the state document.
  snapshot.sessions = {};
  snapshot.messages = [];
  // Keep the queue usable after one failed write while retaining the error so
  // callers that promise persistence can avoid returning a false success.
  const writeAttempt = runtime().persistenceQueue
    .catch(() => undefined)
    .then(() => persistToSupabase(snapshot));

  runtime().persistenceQueue = writeAttempt.then(
    () => { runtime().lastPersistenceError = null; },
    (err) => {
      runtime().lastPersistenceError = err;
      console.error('Failed to persist SYNAX state:', err);
    },
  );

  // Cloudflare may finish the HTTP response before a detached promise finishes.
  runtime().cloudflareExecutionContext?.waitUntil?.(runtime().persistenceQueue);
  return runtime().persistenceQueue;
}

async function flushPersistence() {
  await runtime().persistenceQueue;
  if (runtime().lastPersistenceError) {
    if (runtime().lastPersistenceError instanceof StateConflict) throw runtime().lastPersistenceError;
    const detail = runtime().lastPersistenceError instanceof Error
      ? runtime().lastPersistenceError.message
      : String(runtime().lastPersistenceError);
    throw new Error(`SYNAX data persistence failed: ${detail.slice(0, 600)}`);
  }
}

function addLog(actor: string, action: string, details?: string, level: 'info' | 'warn' | 'alert' = 'info') {
  const log = {
    id: `log_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
    timestamp: Date.now(),
    actor,
    action,
    details,
    level,
  };
  runtime().db.logs.unshift(log);
  if (runtime().db.logs.length > 300) runtime().db.logs = runtime().db.logs.slice(0, 300);
  void saveDbSync();
}

// Call signaling is persisted in Supabase so separate Cloudflare Worker
// invocations can exchange offers/answers/ICE candidates safely.
type CallSignalRow = {
  id: number;
  from_user_id: 'person_1' | 'person_2';
  target_user_id: 'person_1' | 'person_2';
  type: string;
  call_type?: 'voice' | 'video';
  payload: any;
  created_at: string;
};

const CALL_SIGNAL_MAX_AGE_MS = 10 * 60 * 1000;

function getOppositeUserId(userId: 'person_1' | 'person_2'): 'person_1' | 'person_2' {
  return userId === 'person_1' ? 'person_2' : 'person_1';
}

async function validateCallSignal(userId: 'person_1' | 'person_2', data: any, authoritativeTimeStatus?: any): Promise<string | null> {
  if (!data || typeof data.type !== 'string' || !data.type.startsWith('call:')) {
    return 'Invalid call signal.';
  }

  if (typeof data.callId !== 'string' || data.callId.length < 8 || data.callId.length > 128) {
    return 'Invalid call id.';
  }

  const callType = data.callType === 'video' ? 'video' : 'voice';
  const timeStatus = authoritativeTimeStatus || await getPersistentTimeRemaining(userId);
  if (timeStatus.isExpired) {
    if (callType === 'voice' && runtime().db.settings.restrictionsOnExpire.disableVoiceCalls) {
      return runtime().db.settings.timeOverMessage || 'Communication time has expired.';
    }
    if (callType === 'video' && runtime().db.settings.restrictionsOnExpire.disableVideoCalls) {
      return runtime().db.settings.timeOverMessage || 'Communication time has expired.';
    }
  }

  if (callType === 'voice' && !runtime().db.settings.featuresEnabled.voiceCalls) {
    return 'Voice calls are disabled by Admin.';
  }
  if (callType === 'video' && !runtime().db.settings.featuresEnabled.videoCalls) {
    return 'Video calls are disabled by Admin.';
  }
  return null;
}

async function storeCallSignal(signal: Omit<CallSignalRow, 'id' | 'created_at'>): Promise<number> {
  const createdAt = new Date().toISOString();

  if (useSupabase) {
    const res = await supabaseFetch(`/rest/v1/${SUPABASE_CALL_SIGNALS_TABLE}`, {
      method: 'POST',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify({ ...signal, created_at: createdAt }),
    });
    const rows = await res.json() as Array<{ id: number }>;
    return Number(rows[0]?.id || 0);
  }

  const row: CallSignalRow = { ...signal, id: runtime().localCallSignalId++, created_at: createdAt };
  runtime().localCallSignals.push(row);
  const cutoff = Date.now() - CALL_SIGNAL_MAX_AGE_MS;
  while (runtime().localCallSignals.length && Date.parse(runtime().localCallSignals[0].created_at) < cutoff) {
    runtime().localCallSignals.shift();
  }
  return row.id;
}

async function readCallSignals(
  targetUserId: 'person_1' | 'person_2',
  afterId: number,
  sinceIso: string,
  callId?: string
): Promise<CallSignalRow[]> {
  if (useSupabase) {
    const params = new URLSearchParams({
      target_user_id: `eq.${targetUserId}`,
      id: `gt.${Math.max(0, afterId)}`,
      created_at: `gte.${sinceIso}`,
      order: 'id.asc',
      limit: '100',
      select: 'id,from_user_id,target_user_id,type,call_type,payload,created_at',
    });
    if (callId) params.set('payload->>callId', `eq.${callId}`);
    const res = await supabaseFetch(`/rest/v1/${SUPABASE_CALL_SIGNALS_TABLE}?${params.toString()}`);
    return await res.json() as CallSignalRow[];
  }

  const since = Date.parse(sinceIso) || 0;
  const cutoff = Date.now() - CALL_SIGNAL_MAX_AGE_MS;
  for (let i = runtime().localCallSignals.length - 1; i >= 0; i--) {
    if (Date.parse(runtime().localCallSignals[i].created_at) < cutoff) runtime().localCallSignals.splice(0, i + 1);
    else break;
  }
  return runtime().localCallSignals.filter(
    (row) => row.target_user_id === targetUserId && row.id > afterId && Date.parse(row.created_at) >= since && (!callId || row.payload?.callId === callId)
  ).slice(0, 100);
}

// Cloudflare realtime transport is handled by worker/realtime.ts (Durable Object).
function broadcast(payload: any, _filterFn?: any) {
  const binding = runtime().cloudflareEnv?.SYNAX_REALTIME_HUB;
  if (!binding) return;
  try {
    const id = binding.idFromName('main');
    const stub = binding.get(id);
    const request = new Request('https://synax.internal/broadcast', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload, redactCredentials),
    });
    const promise = stub.fetch(request).catch(error=>{console.warn('Realtime notification failed:',error instanceof Error?error.name:'Error');});
    runtime().cloudflareExecutionContext?.waitUntil?.(promise);
  } catch (err) {
    console.error('Realtime broadcast failed:', err);
  }
}

// Chat sends need an acknowledgement so the sender can immediately show
// DOUBLE TICKS when the recipient has a live authenticated WebSocket. Other
// realtime events stay fire-and-forget so they never block the API.
async function broadcastChatMessage(payload: any): Promise<{
  recipientOnline: boolean;
  delivered: boolean;
  message?: any;
  persistedToSupabase?: boolean;
  durability?: 'supabase' | 'durable-pending-queue';
}> {
  const binding = runtime().cloudflareEnv?.SYNAX_REALTIME_HUB;
  if (!binding) {
    throw new Error('Cloudflare realtime Durable Object binding is unavailable.');
  }

  const id = binding.idFromName('main');
  const stub = binding.get(id);
  const request = new Request('https://synax.internal/broadcast', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  const response = await stub.fetch(request);
  const data = await response.json().catch(() => ({})) as any;
  if (!response.ok) {
    throw new Error(String(data?.detail || data?.error || `Realtime hub returned HTTP ${response.status}`));
  }

  return {
    recipientOnline: Boolean(data?.recipientOnline),
    delivered: Boolean(data?.delivered),
    message: data?.message,
    persistedToSupabase: typeof data?.persistedToSupabase === 'boolean' ? data.persistedToSupabase : undefined,
    durability: data?.durability === 'supabase' || data?.durability === 'durable-pending-queue' ? data.durability : undefined,
  };
}

async function recordCallChatEvent(params: {
  callId: string;
  eventType: 'call:offer' | 'call:answer' | 'call:reject' | 'call:end';
  callType: 'voice' | 'video';
  actorId: 'person_1' | 'person_2';
}): Promise<any | null> {
  const actor = runtime().db.users[params.actorId] as any;
  const label = params.callType === 'video' ? 'video call' : 'voice call';
  const textByEvent: Record<string, string> = {
    'call:offer': `📞 ${actor.name} started a ${label}.`,
    'call:answer': `✅ ${actor.name} joined the ${label}.`,
    'call:reject': `❌ ${actor.name} declined the ${label}.`,
    'call:end': `📞 ${actor.name} ended the ${label}.`,
  };
  const clientMessageId = `call_history_${params.callId}_${params.eventType.replace(':', '_')}`;
  const historyMessage = {
    id: `msg_call_${params.callId}_${params.eventType.replace(':', '_')}`,
    clientMessageId,
    senderId: 'system',
    type: 'system',
    text: textByEvent[params.eventType],
    timestamp: Date.now(),
    status: 'read',
    reactions: {},
  };
  const persisted = await insertMessageToSupabase(historyMessage, clientMessageId);
  runtime().db.messages = [...(runtime().db.messages || []).filter((m: any) => String(m.clientMessageId || '') !== clientMessageId), persisted]
    .sort((a: any, b: any) => Number(a.timestamp) - Number(b.timestamp));
  broadcast({ type: 'chat:new_message', message: persisted });
  return persisted;
}

async function loadPendingMessagesFromRealtime(timeoutMs = 4000): Promise<any[]> {
  const binding = runtime().cloudflareEnv?.SYNAX_REALTIME_HUB;
  // Local Node development has no Durable Object binding. In production the
  // binding is required, and if it exists but is unreachable we must not hide
  // that failure by claiming the pending queue is empty.
  if (!binding) return [];
  const id = binding.idFromName('main');
  const stub = binding.get(id);
  const response = await stub.fetch(new Request('https://synax.internal/pending-messages', {
    method: 'GET',
    headers: { 'Cache-Control': 'no-cache' },
    signal: AbortSignal.timeout(timeoutMs),
  }));
  if (!response.ok) {
    throw new Error(`Realtime pending-message queue returned HTTP ${response.status}.`);
  }
  const data = await response.json().catch(() => null) as any;
  if (!data || !Array.isArray(data.messages)) {
    throw new Error('Realtime pending-message queue returned an invalid response.');
  }
  return data.messages;
}

function mergePendingMessages(current: any[], pending: any[]): any[] {
  if (!pending.length) return current;
  const statusRank: Record<string, number> = { sent: 0, delivered: 1, read: 2 };
  const byKey = new Map<string, any>();
  const keyFor = (message: any) => String(message?.clientMessageId || message?.id || '');

  for (const message of current) byKey.set(keyFor(message), message);
  for (const message of pending) {
    const key = keyFor(message);
    if (!key) continue;
    const previous = byKey.get(key);
    if (!previous) {
      byKey.set(key, message);
      continue;
    }
    const previousRank = statusRank[String(previous.status)] ?? 0;
    const incomingRank = statusRank[String(message.status)] ?? 0;
    byKey.set(key, {
      // `previous` is canonical Supabase history. A queued Durable Object copy
      // may have stale text/file metadata, so do not overwrite canonical fields.
      ...message,
      ...previous,
      status: incomingRank >= previousRank ? message.status : previous.status,
      clientMessageId: previous.clientMessageId || message.clientMessageId,
    });
  }

  return Array.from(byKey.values()).sort((a, b) => Number(a.timestamp || 0) - Number(b.timestamp || 0));
}

// Middleware: Authenticate User
async function requireUserAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Unauthorized: Missing token' });
    return;
  }
  const token = authHeader.split(' ')[1];
  let session: DbSchema['sessions'][string] | null = null;
  try {
    session = await getSessionFromSupabase(token);
  } catch (err) {
    console.error('Failed to validate user session:', err);
    res.status(503).json({ error: 'Authentication service temporarily unavailable' });
    return;
  }
  if (!session || (session.userId !== 'person_1' && session.userId !== 'person_2')) {
    res.status(401).json({ error: 'Invalid or expired session' });
    return;
  }
  await refreshDbFromSupabase(true);
  const userId = session.userId as 'person_1' | 'person_2';
  const user = runtime().db.users[userId];
  if (user.isLocked) {
    res.status(403).json({ error: 'USER_LOCKED', message: user.lockReason || 'This identity has been locked by the Administrator.' });
    return;
  }
  const timeStatus = await getPersistentTimeRemaining(userId);
  if (timeStatus.isExpired && runtime().db.settings.restrictionsOnExpire.lockSession) {
    res.status(403).json({ error: 'TIME_EXPIRED', message: runtime().db.settings.timeOverMessage, timeStatus });
    return;
  }
  // API requests by themselves do not make a user online.
  res.append('Set-Cookie', `synax_media=${token}; Path=/api/media/; HttpOnly; Secure; SameSite=Strict`);
  const now = Date.now();
  session.lastActive = now;
  (req as any).user = user;
  (req as any).session = session;
  (req as any).userId = userId;
  (req as any).timeStatus = timeStatus;
  next();
}

// Middleware: Authenticate Admin
async function requireAdminAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Admin unauthorized' });
    return;
  }
  const token = authHeader.split(' ')[1];
  let session: DbSchema['sessions'][string] | null = null;
  try {
    session = await getSessionFromSupabase(token);
  } catch (err) {
    console.error('Failed to validate admin session:', err);
    res.status(503).json({ error: 'Authentication service temporarily unavailable' });
    return;
  }
  if (!session || session.userId !== 'admin') {
    res.status(401).json({ error: 'Invalid admin credentials' });
    return;
  }
  await refreshDbFromSupabase(true);
  res.append('Set-Cookie', `synax_media=${token}; Path=/api/media/; HttpOnly; Secure; SameSite=Strict`);
  (req as any).session = session;
  next();
}

export async function ensureCloudflareDatabaseReady() {
  if (!runtime().db) await initializeDatabase();
}

export function createCloudflareHttpServer() {
  const app = express();
  app.disable("x-powered-by");
  app.set("json replacer", (key: string, value: any) => key === 'detail' ? undefined : redactCredentials(key,value));

  app.use((req, res, next) => {
    // The React app and API are served from the same Worker origin. Do not
    // grant every third-party website cross-origin access to authenticated APIs.
    res.header('X-Synax-Server-Time', String(Date.now()));
    res.header('X-Content-Type-Options', 'nosniff');
    res.header('Referrer-Policy', 'no-referrer');
    res.header('X-Frame-Options', 'DENY');
    res.header('Permissions-Policy', 'camera=(self), microphone=(self)');
    if (req.path === '/api' || req.path.startsWith('/api/')) {
      res.header('Cache-Control', 'no-store');
    }
    if (req.method === 'OPTIONS') {
      res.sendStatus(204);
      return;
    }
    next();
  });

  app.post('/api/chat/background/upload', requireUserAuth, express.raw({ type: '*/*', limit: '5mb' }), async (req: Request, res: Response) => {
    const userId = (req as any).userId as 'person_1' | 'person_2';
    // Cloudflare's Node compatibility bridge can surface raw bodies as either
    // Buffer or Uint8Array. Normalize both forms instead of requiring
    // Buffer.isBuffer(), which could incorrectly report an empty upload.
    const rawBody = req.body as unknown;
    const buffer = rawBody instanceof Uint8Array
      ? Buffer.from(rawBody)
      : Buffer.isBuffer(rawBody)
        ? rawBody
        : null;
    const mimeType = String(req.headers['x-synax-content-type'] || req.headers['content-type'] || 'application/octet-stream').split(';')[0].trim().toLowerCase();
    let originalName = String(req.headers['x-synax-file-name'] || 'chat-background').trim();
    try { originalName = decodeURIComponent(originalName); } catch {}

    if (!buffer || buffer.length === 0) {
      res.status(400).json({ error: 'No background image selected.' });
      return;
    }
    if (!/^image\/(jpeg|png|webp|gif|avif)$/.test(mimeType)) {
      res.status(400).json({ error: 'Only image files can be used as a chat background.' });
      return;
    }
    if (buffer.length > 5 * 1024 * 1024) {
      res.status(413).json({ error: 'Chat background images must be 5 MB or smaller.' });
      return;
    }

    try {
      const match = originalName.match(/(\.[^.]+)$/);
      const mimeExt: Record<string, string> = {
        'image/jpeg': '.jpg',
        'image/png': '.png',
        'image/webp': '.webp',
        'image/gif': '.gif',
        'image/avif': '.avif',
        'image/svg+xml': '.svg',
      };
      const ext = (match?.[1] || mimeExt[mimeType] || '.img').toLowerCase().replace(/[^a-z0-9.]/g, '');
      const objectName = `chat-backgrounds/${SYNAX_CHAT_ID}/${Date.now()}-${crypto.randomUUID()}${ext}`;
      const encodedObjectPath = objectName.split('/').map(encodeURIComponent).join('/');
      const backgroundUrl = await storeSmallMedia(new Uint8Array(buffer), mimeType, originalName);
      const background: ChatBackgroundRecord = {
        chat_id: SYNAX_CHAT_ID,
        background_type: 'image',
        background_value: backgroundUrl,
        background_updated_at: Date.now(),
        updated_by: userId,
      };
      await saveChatBackground(background);

      broadcast({
        type: 'chat:background_updated',
        chatId: SYNAX_CHAT_ID,
        backgroundType: background.background_type,
        backgroundValue: background.background_value,
        updatedAt: background.background_updated_at,
        updatedBy: userId,
      });

      res.setHeader('Cache-Control', 'no-store');
      res.json({
        backgroundType: background.background_type,
        backgroundValue: background.background_value,
        updatedAt: background.background_updated_at,
        updatedBy: userId,
      });
    } catch (err: any) {
      const detail = err instanceof Error ? err.message : String(err || 'Unknown upload error');
      console.error('Failed to upload shared chat background:', detail);
      res.status(500).json({
        error: 'Chat background upload failed.',
        detail: detail.slice(0, 1200),
      });
    }
  });


  app.post('/api/upload', requireUserAuth, express.raw({ type: '*/*', limit: IMAGE_UPLOAD_LIMIT }), async (req: Request, res: Response) => {
    const buffer = req.body instanceof Uint8Array ? req.body : null;
    if (!buffer?.length) { res.status(400).json({ error: 'No file uploaded.' }); return; }
    if (!runtime().db.settings.featuresEnabled.messages || ((req as any).timeStatus?.isExpired && runtime().db.settings.restrictionsOnExpire.disableMessaging)) { res.status(403).json({error:'Messaging disabled.'}); return; }
    let name = String(req.headers['x-synax-file-name'] || 'upload.bin');
    try { name = decodeURIComponent(name); } catch {}
    let mime = String(req.headers['content-type'] || 'application/octet-stream').split(';')[0].toLowerCase();
    const raster = rasterMime(buffer);
    const voiceNote = mime.startsWith('audio/') && /^voice_\d+\.webm$/.test(name);
    if (raster) mime=raster;
    if (!raster && !voiceNote) { res.status(415).json({error: mime.startsWith('image/')?'Unsupported image. Choose JPEG, PNG, WebP, GIF or AVIF.':'Videos and other files must use direct transfer.'}); return; }
    const feature = raster ? 'imageSharing' : 'voiceMessages';
    const restriction = raster ? 'disableImages' : 'disableVoiceMessages';
    if (!runtime().db.settings.featuresEnabled[feature] || ((req as any).timeStatus?.isExpired && runtime().db.settings.restrictionsOnExpire[restriction])) { res.status(403).json({error:'This type of media is disabled.'}); return; }
    if (!raster && buffer.length>STORED_LIMIT) {res.status(413).json({error:'Voice notes must be at most 5 MB.'});return;}
    try {
      let fileUrl: string;
      if (raster) {
        const cfg=imageKitConfig(runtime().cloudflareEnv);
        const id=crypto.randomUUID();
        const hosted=await uploadImageKit(cfg,id,buffer,raster);
        try {
          await runtime().cloudflareEnv.SYNAX_DB.prepare('INSERT INTO synax_hosted_images (id,provider_file_id,path,mime,bytes,created_at) VALUES (?,?,?,?,?,?)').bind(id,hosted.fileId,hosted.path,hosted.mime,buffer.length,Date.now()).run();
        } catch (e) {try{await removeImageKit(cfg,hosted.fileId);}catch{}throw new ImageKitUploadError('IK_D1','ImageKit uploaded the image, but D1 could not save its reference. Check the hosted-image table and binding.');}
        fileUrl='/api/media/'+id;
      } else fileUrl=await storeSmallMedia(buffer,mime,name);
      res.json({fileUrl,fileName:name.slice(0,180),fileSize:buffer.length});
    } catch (error) {
      const known=error instanceof ImageKitUploadError;
      const code=known?error.code:raster?'IK_INTERNAL':'VOICE_STORAGE';
      const message=known?error.message:raster?'Unexpected image upload processing failure.':'Private voice storage unavailable.';
      console.error('SYNAX media upload failed',code);
      res.status(503).json({error:message+' ['+code+']',code});
    }

  });

  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));

  // Return short-lived WebRTC ICE credentials. A TURN relay is strongly preferred
  // for mobile carrier NATs, restrictive Wi-Fi, and symmetric NATs. The long-lived
  // Cloudflare TURN key never leaves the Worker. If TURN is not configured, SYNAX
  // still returns public STUN servers so same-network calls continue to work.
  app.get('/api/call/ice-servers', requireUserAuth, async (_req: Request, res: Response) => {
    const key=getConfiguredTurnKeyId(),token=getConfiguredTurnApiToken();
    res.setHeader('Cache-Control','no-store');
    if(key&&token&&/^[a-zA-Z0-9_-]+$/.test(key)){
      try{
        const r=await fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${key}/credentials/generate-ice-servers`,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({ttl:3600}),signal:AbortSignal.timeout(6000)});
        const data=await r.json() as any;
        const servers=Array.isArray(data.iceServers)?data.iceServers.map((x:any)=>({...x,urls:(Array.isArray(x.urls)?x.urls:[x.urls]).filter((u:any)=>typeof u==='string'&&!/:53(?:\\?|$)/.test(u))})).filter((x:any)=>x.urls.length):[];
        if(r.ok&&servers.length){res.json({iceServers:servers,turnConfigured:servers.some((x:any)=>x.urls.some((u:string)=>/^turns?:/.test(u))),expiresAt:Date.now()+3600000});return;}
      }catch{}
    }
    res.json({iceServers:FALLBACK_ICE_SERVERS,turnConfigured:false,expiresAt:Date.now()+300000});
  });

  // Shared HTTP signaling fallback for WebRTC. This is the authoritative call
  // signaling path in production; it avoids process-local WebSocket fan-out.
  app.post('/api/call/signal', requireUserAuth, async (req: Request, res: Response) => {
    const userId = (req as any).userId as 'person_1' | 'person_2';
    if (userId !== 'person_1' && userId !== 'person_2') {
      res.status(403).json({ error: 'Only user identities can place calls.' });
      return;
    }

    const data = req.body || {};
    const validationError = await validateCallSignal(userId, data, (req as any).timeStatus);
    if (validationError) {
      res.status(403).json({ type: 'call:error', error: validationError });
      return;
    }

    const targetUserId = getOppositeUserId(userId);
    const callType: 'voice' | 'video' = data.callType === 'video' ? 'video' : 'voice';

    // Keep the stored payload limited to signaling fields.
    const signalCreatedAt = new Date().toISOString();
    const payload = {
      type: data.type,
      callType,
      sdp: data.sdp,
      candidate: data.candidate,
      callerId: userId,
      fromUserId: userId,
      targetId: targetUserId,
      callId: data.callId,
      createdAt: signalCreatedAt,
      expiresAt: data.type === 'call:offer' ? Date.now() + 60_000 : undefined,
    };

    if (data.type === 'call:offer' || data.type === 'call:answer' || data.type === 'call:reject' || data.type === 'call:end') {
      try {
        await recordCallChatEvent({
          callId: String(data.callId),
          eventType: data.type,
          callType,
          actorId: userId,
        });
      } catch (historyError) {
        // History is best-effort; a temporary history outage must not break the call itself.
        console.warn('SYNAX call history record failed:', historyError);
      }
      if (data.type === 'call:offer') addLog(userId, `Initiated ${callType} call`, `To ${targetUserId}`);
    }

    try {
      const id = await storeCallSignal({
        from_user_id: userId,
        target_user_id: targetUserId,
        type: data.type,
        call_type: callType,
        payload,
      });

      // HTTP polling is the single authoritative delivery path for WebRTC
      // signaling. Do not also broadcast through WebSocket: doing both can
      // deliver duplicate answers/candidates and race the peer state machine.
      res.json({ success: true, id, createdAt: signalCreatedAt });
    } catch (err) {
      console.error('Failed to store call signal:', err);
      res.status(503).json({ type: 'call:error', error: 'Call signaling service is temporarily unavailable.' });
    }
  });

  app.get('/api/call/signals', requireUserAuth, async (req: Request, res: Response) => {
    const userId = (req as any).userId as 'person_1' | 'person_2';
    if (userId !== 'person_1' && userId !== 'person_2') {
      res.status(403).json({ signals: [], error: 'Not a user session.' });
      return;
    }

      const afterId = Math.max(0, Number(req.query.after || 0));
    const sinceMs = Number(req.query.since || Date.now() - 5000);
    const requestedCallId = typeof req.query.callId === 'string' ? req.query.callId : undefined;
    const sinceIso = new Date(Number.isFinite(sinceMs) ? sinceMs : Date.now() - 5000).toISOString();

    try {
      const signals = await readCallSignals(userId, afterId, sinceIso, requestedCallId);
      res.json({ signals });
    } catch (err) {
      console.error('Failed to read call signals:', err);
      res.status(503).json({ signals: [], error: 'Call signaling service is temporarily unavailable.' });
    }
  });
  // ==========================================
  // PUBLIC API ROUTES
  // ==========================================

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, persistence: 'd1', initialized: Boolean(runtime().db), timestamp: Date.now() });
  });

  app.get('/api/time', requireUserAuth, async (req: Request, res: Response) => {
    try {
      // requireUserAuth already calculated the authoritative status. Reuse it
      // rather than issuing a second Supabase usage query.
      res.json({ timeStatus: (req as any).timeStatus });
    } catch (err) {
      console.error('Failed to load time status:', err);
      res.status(503).json({ error: 'Time service temporarily unavailable.' });
    }
  });

  // Public identities for cinematic opening and user selection
  app.get('/api/public/identities', async (_req: Request, res: Response) => {
    await refreshDbFromSupabase();
    res.json({
      worldTitle: runtime().db.settings.worldTitle,
      worldSubtitle: runtime().db.settings.worldSubtitle,
      theme: runtime().db.settings.theme,
      accentColor: runtime().db.settings.accentColor,
      introDurationSeconds: runtime().db.settings.introDurationSeconds,
      settings: runtime().db.settings,
      person_1: {
        id: 'person_1',
        name: runtime().db.users.person_1.name,
        username: runtime().db.users.person_1.username,
        logo: runtime().db.users.person_1.logo,
        isLocked: runtime().db.users.person_1.isLocked,
      },
      person_2: {
        id: 'person_2',
        name: runtime().db.users.person_2.name,
        username: runtime().db.users.person_2.username,
        logo: runtime().db.users.person_2.logo,
        isLocked: runtime().db.users.person_2.isLocked,
      }
    });
  });

  // User login is handled by the native Worker entrypoint.

  // Logout: close one active session and invalidate its token.
  app.post('/api/auth/logout', async (req: Request, res: Response) => {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith('Bearer ')) {
      res.json({ success: true });
      return;
    }
    const token = authHeader.split(' ')[1];
    let session: DbSchema['sessions'][string] | null = null;
    try {
      session = await getSessionFromSupabase(token);
    } catch (err) {
      console.error('Failed to load session for logout:', err);
      res.status(503).json({ error: 'Authentication service temporarily unavailable' });
      return;
    }
    if (!session) {
      res.json({ success: true });
      return;
    }
    session.endedAt = Date.now();
    session.active = false;
    if (session.userId === 'person_1' || session.userId === 'person_2') {
      try { await setPersistentChatPresence(session.userId, false); } catch (err) { console.error('Failed to stop persistent chat timer:', err); }
    }
    await deleteSessionFromSupabase(token, session.userId);
    res.append('Set-Cookie','synax_media=; Path=/api/media/; HttpOnly; Secure; SameSite=Strict; Max-Age=0');
    delete runtime().db.sessions[token];
    // Sessions are persisted directly in D1; do not rewrite shared settings on logout.
    // Realtime presence is owned by the Durable Object. Do not broadcast the
    // persistent timer table here: that snapshot can lag behind live sockets
    // and overwrite an authoritative ONLINE state in connected clients.
    res.json({ success: true });
  });

  // Admin login is handled by the native Worker entrypoint.

  // Current session status verification
  app.get('/api/auth/me', async (req: Request, res: Response) => {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith('Bearer ')) {
      res.status(401).json({ error: 'No token' });
      return;
    }
    const token = authHeader.split(' ')[1];
    let session: DbSchema['sessions'][string] | null = null;
    try {
      session = await getSessionFromSupabase(token);
    } catch (err) {
      console.error('Failed to validate session:', err);
      res.status(503).json({ error: 'Authentication service temporarily unavailable' });
      return;
    }
    if (!session) {
      res.status(401).json({ error: 'Session expired' });
      return;
    }

    await refreshDbFromSupabase(true);
    res.append('Set-Cookie', `synax_media=${token}; Path=/api/media/; HttpOnly; Secure; SameSite=Strict`);
    if (session.userId === 'admin') {
      res.json({ role: 'admin', settings: runtime().db.settings });
      return;
    }

    const userId = session.userId as 'person_1' | 'person_2';
    const user = runtime().db.users[userId];
    const otherId = userId === 'person_1' ? 'person_2' : 'person_1';
    if (user.isLocked) { res.status(403).json({error:'USER_LOCKED'}); return; }
    const otherUser = runtime().db.users[otherId];
    const otherPersistentPresence = await getPersistentPresenceState(otherId);
    const timeStatus = await getPersistentTimeRemaining(userId);

    res.json({
      token,
      user: {
        id: user.id,
        slot: user.slot,
        name: user.name,
        username: user.username,
        logo: user.logo,
        pfpUrl: user.pfpUrl,
        nickname: user.nickname,
        bio: user.bio,
        isLocked: user.isLocked,
        lockReason: user.lockReason,
        allowedMinutes: user.allowedMinutes,
      },
      otherUser: {
        id: otherId,
        slot: otherUser.slot,
        name: otherUser.name,
        username: otherUser.username,
        logo: otherUser.logo,
        pfpUrl: otherUser.pfpUrl,
        nickname: otherUser.nickname,
        bio: otherUser.bio,
        lastActiveTimestamp: Number(otherPersistentPresence.lastSeen || otherUser.lastActiveTimestamp || 0) || undefined,
      },
      timeStatus,
      settings: runtime().db.settings
    });
  });

  // Update own PFP & profile info (User can ONLY edit their own PFP/bio, not the other person's, and not the logo!)
  app.post('/api/profile/update', requireUserAuth, async (req: Request, res: Response) => {
    const userId = (req as any).userId as 'person_1' | 'person_2';
    const { pfpUrl, nickname, bio } = req.body || {};
    if ((pfpUrl !== undefined && pfpUrl !== '' && !safeMediaPath(pfpUrl)) || (nickname !== undefined && (typeof nickname !== 'string' || nickname.length>80)) || (bio !== undefined && (typeof bio !== 'string' || bio.length>500))) { res.status(400).json({error:'Invalid profile data. Upload an image instead of pasting an external URL.'}); return; }
    const user = runtime().db.users[userId];

    if (pfpUrl !== undefined) user.pfpUrl = pfpUrl;
    if (nickname !== undefined) user.nickname = nickname;
    if (bio !== undefined) user.bio = bio;

    saveDbSync();
    addLog(userId, 'Profile Updated', `Updated personal PFP / profile information`);
    await flushPersistence();

    // Broadcast profile change so other user's screen updates instantly
    broadcast({
      type: 'profile:updated',
      userId,
      profile: {
        id: user.id,
        name: user.name,
        pfpUrl: user.pfpUrl,
        nickname: user.nickname,
        bio: user.bio
      }
    });

    res.json({ success: true, user });
  });

  // ==========================================
  // CHAT & MESSAGING API
  // ==========================================

  // ==========================================
  // SHARED CHAT BACKGROUND API
  // ==========================================

  app.get('/api/chat/background', requireUserAuth, async (_req: Request, res: Response) => {
    try {
      const background = await loadChatBackground();
      res.json({
        backgroundType: background.background_type,
        backgroundValue: background.background_value,
        updatedAt: background.background_updated_at,
        updatedBy: background.updated_by,
      });
    } catch (err: any) {
      console.error('Failed to load shared chat background:', err);
      res.status(503).json({ error: 'Chat background is temporarily unavailable.' });
    }
  });

  app.post('/api/chat/background/preset', requireUserAuth, async (req: Request, res: Response) => {
    const userId = (req as any).userId as 'person_1' | 'person_2';
    const backgroundId = String(req.body?.backgroundId || '').trim();
    if (!ALLOWED_CHAT_BACKGROUND_PRESETS.has(backgroundId)) {
      res.status(400).json({ error: 'Invalid chat background preset.' });
      return;
    }
    try {
      const background: ChatBackgroundRecord = {
        chat_id: SYNAX_CHAT_ID,
        background_type: 'preset',
        background_value: backgroundId,
        background_updated_at: Date.now(),
        updated_by: userId,
      };
      await saveChatBackground(background);
      broadcast({
        type: 'chat:background_updated',
        chatId: SYNAX_CHAT_ID,
        backgroundType: background.background_type,
        backgroundValue: background.background_value,
        updatedAt: background.background_updated_at,
        updatedBy: userId,
      });
      res.json({
        backgroundType: background.background_type,
        backgroundValue: background.background_value,
        updatedAt: background.background_updated_at,
        updatedBy: userId,
      });
    } catch (err) {
      console.error('Failed to save preset chat background:', err);
      res.status(503).json({ error: 'Unable to save chat background.' });
    }
  });

  app.delete('/api/chat/background', requireUserAuth, async (req: Request, res: Response) => {
    const userId = (req as any).userId as 'person_1' | 'person_2';
    try {
      const background: ChatBackgroundRecord = {
        chat_id: SYNAX_CHAT_ID,
        background_type: 'preset',
        background_value: 'stars',
        background_updated_at: Date.now(),
        updated_by: userId,
      };
      await saveChatBackground(background);
      broadcast({
        type: 'chat:background_updated',
        chatId: SYNAX_CHAT_ID,
        backgroundType: background.background_type,
        backgroundValue: background.background_value,
        updatedAt: background.background_updated_at,
        updatedBy: userId,
      });
      res.json({
        backgroundType: background.background_type,
        backgroundValue: background.background_value,
        updatedAt: background.background_updated_at,
        updatedBy: userId,
      });
    } catch (err) {
      console.error('Failed to reset shared chat background:', err);
      res.status(503).json({ error: 'Unable to reset chat background.' });
    }
  });

  // Small recovery endpoint used while the chat is open. The WebSocket remains
  // the fast path; this only retrieves the recent window so a missed event is
  // repaired without repeatedly downloading the entire conversation history.
  app.get('/api/messages/recent', requireUserAuth, async (req: Request, res: Response) => {
    const now = Date.now();
    const requestedSince = Number(req.query.since);
    // Keep a 15-second overlap for delayed persistence/clock skew, but bound
    // the range so this endpoint cannot accidentally scan the full history.
    const since = Number.isFinite(requestedSince) && requestedSince > 0
      ? Math.max(now - 120_000, Math.min(requestedSince, now) - 15_000)
      : now - 60_000;

    const select = 'id,client_message_id,sender_id,type,text,file_url,file_name,file_size,audio_duration,timestamp,status,reactions,reply_to,is_pinned,is_edited,deleted';
    const path = `/rest/v1/${SUPABASE_MESSAGES_TABLE}?select=${select}` +
      `&timestamp=gte.${Math.floor(since)}&order=timestamp.asc,id.asc&limit=250`;

    const [canonicalResult, pendingResult] = await Promise.allSettled([
      supabaseFetch(path, {
        headers: { 'Cache-Control': 'no-cache' },
        signal: AbortSignal.timeout(3000),
      })
        .then(async (response) => {
          const rows = await response.json() as SupabaseMessageRow[];
          if (!Array.isArray(rows)) throw new Error('Supabase returned an invalid recent-message response.');
          return rows.map(rowToChatMessage);
        }),
      // The Durable Object queue is the source of truth for messages that have
      // been accepted but are still waiting for Supabase persistence. Keep this
      // best-effort and bounded so an unhealthy realtime request never blocks
      // already-persisted recent messages.
      loadPendingMessagesFromRealtime(900).catch(() => []),
    ]);

    const canonical = canonicalResult.status === 'fulfilled' ? canonicalResult.value : [];
    const pending = pendingResult.status === 'fulfilled'
      ? pendingResult.value.filter((message: any) => Number(message?.timestamp || 0) >= since)
      : [];

    if (canonicalResult.status === 'rejected' && pending.length === 0) {
      console.warn('SYNAX recent-message recovery failed:', canonicalResult.reason);
      res.setHeader('Cache-Control', 'no-store, max-age=0');
      res.status(503).json({
        error: 'Recent message recovery is temporarily unavailable.',
        detail: canonicalResult.reason instanceof Error ? canonicalResult.reason.message : String(canonicalResult.reason),
      });
      return;
    }

    const messages = mergePendingMessages(canonical, pending);
    res.setHeader('Cache-Control', 'no-store, max-age=0');
    res.json({ messages, serverTime: now });
  });

  // Get messages from the canonical Supabase chat table. This avoids the
  // cross-isolate overwrite/race problems of keeping the conversation inside
  // a Cloudflare Worker global variable.
  app.get('/api/messages', requireUserAuth, async (_req: Request, res: Response) => {
    try {
      const messages = await loadMessagesFromSupabase();
      runtime().db.messages = messages;
      res.setHeader('Cache-Control', 'no-store, max-age=0');
      // Safe diagnostics help distinguish a successful empty history response
      // from a storage failure. No keys or secrets are exposed here.
      const supabaseProjectRef = 'cloudflare-d1';
      res.json({
        messages,
        historyDiagnostics: {
          source: `public.${SUPABASE_MESSAGES_TABLE}`,
          count: messages.length,
          supabaseProjectRef,
        },
      });
    } catch (err) {
      console.error('Failed to load messages:', err);
      res.setHeader('Cache-Control', 'no-store, max-age=0');
      res.status(503).json({
        error: 'Chat storage temporarily unavailable.',
        detail: err instanceof Error ? err.message : String(err),
      });
    }
  });

  // Send a message. clientMessageId makes retries idempotent so a lost network
  // response never creates duplicate messages.
  app.post('/api/messages', requireUserAuth, async (req: Request, res: Response) => {
    const userId = (req as any).userId as 'person_1' | 'person_2';
    const otherId = userId === 'person_1' ? 'person_2' : 'person_1';
    const { text, type, fileUrl, fileName, fileSize, audioDuration, replyTo } = req.body;
    const clientMessageId = typeof req.body?.clientMessageId === 'string' ? req.body.clientMessageId.trim() : '';
    const timeStatus = (req as any).timeStatus || await getPersistentTimeRemaining(userId);
    if (!['text','image','video','file','voice'].includes(type || 'text') || (text !== undefined && (typeof text !== 'string' || text.length>16000)) || ((type && type !== 'text') && !safeMediaPath(fileUrl)) || (fileUrl !== undefined && !safeMediaPath(fileUrl))) { res.status(400).json({error:'Invalid message content.'}); return; }

    if (timeStatus.isExpired && runtime().db.settings.restrictionsOnExpire.disableMessaging) {
      res.status(403).json({
        error: 'TIME_EXPIRED',
        message: runtime().db.settings.timeOverMessage || 'Sanctuary communication time has expired.',
        timeStatus
      });
      return;
    }

    if (!runtime().db.settings.featuresEnabled.messages) {
      res.status(403).json({ error: 'Messaging is temporarily disabled by Admin.' });
      return;
    }
    if (type === 'voice') {
      if (!runtime().db.settings.featuresEnabled.voiceMessages) {
        res.status(403).json({ error: 'Voice messages are disabled by Admin.' });
        return;
      }
      if (timeStatus.isExpired && runtime().db.settings.restrictionsOnExpire.disableVoiceMessages) {
        res.status(403).json({ error: 'Voice messages are restricted due to expired sanctuary time.' });
        return;
      }
    }
    if (type === 'image') {
      if (!runtime().db.settings.featuresEnabled.imageSharing) {
        res.status(403).json({ error: 'Image sharing is disabled by Admin.' });
        return;
      }
      if (timeStatus.isExpired && runtime().db.settings.restrictionsOnExpire.disableImages) {
        res.status(403).json({ error: 'Image sharing is restricted due to expired sanctuary time.' });
        return;
      }
    }
    if (type === 'video') {
      if (!runtime().db.settings.featuresEnabled.imageSharing) {
        res.status(403).json({ error: 'Photo/video sharing is disabled by Admin.' });
        return;
      }
      if (timeStatus.isExpired && runtime().db.settings.restrictionsOnExpire.disableImages) {
        res.status(403).json({ error: 'Video sharing is restricted due to expired sanctuary time.' });
        return;
      }
    }
    if (type === 'file') {
      if (!runtime().db.settings.featuresEnabled.fileSharing) {
        res.status(403).json({ error: 'File sharing is disabled by Admin.' });
        return;
      }
      if (timeStatus.isExpired && runtime().db.settings.restrictionsOnExpire.disableFiles) {
        res.status(403).json({ error: 'File sharing is restricted due to expired sanctuary time.' });
        return;
      }
    }

    // Delivery state is advanced by the realtime layer. Do not perform an extra
    // Supabase presence read before every message send.
    const now = Date.now();
    const generatedId = `msg_${now}_${Math.random().toString(36).slice(2, 8)}`;
    const validClientMessageId = clientMessageId && /^[A-Za-z0-9._:-]{8,140}$/.test(clientMessageId)
      ? clientMessageId
      : null;
    const newMessage = {
      id: generatedId,
      clientMessageId: validClientMessageId || undefined,
      senderId: userId,
      type: type || 'text',
      text: text || '',
      fileUrl: fileUrl || undefined,
      fileName: fileName || undefined,
      fileSize: fileSize || undefined,
      audioDuration: audioDuration || undefined,
      timestamp: now,
      status: 'sent' as 'sent' | 'delivered' | 'read',
      reactions: {},
      replyTo: replyTo ? {
        id: replyTo.id,
        text: replyTo.text,
        senderName: replyTo.senderName
      } : undefined
    };

    try {
      // The API still performs authentication, expiry, and feature checks
      // before this point. The Durable Object writes the message to its
      // persistent pending queue first, then attempts a canonical Supabase save
      // before acknowledging it. If Supabase is unavailable, the durable queue
      // is retained and retried by the alarm; history merges that queue with
      // canonical rows so a refresh does not silently drop the message.
      const delivery = await broadcastChatMessage({
        type: 'chat:enqueue_message',
        message: newMessage,
      });

      let responseMessage = (delivery.message || newMessage) as any;
      if (delivery.delivered && responseMessage.status !== 'read') responseMessage = { ...responseMessage, status: 'delivered' };

      runtime().db.messages = [...(runtime().db.messages || []).filter((m: any) =>
        m.id !== responseMessage.id && (!validClientMessageId || m.clientMessageId !== validClientMessageId)
      ), responseMessage].sort((a: any, b: any) => Number(a.timestamp) - Number(b.timestamp));

      res.setHeader('Cache-Control', 'no-store, max-age=0');
      res.json({
        success: true,
        message: responseMessage,
        delivery: {
          recipientOnline: delivery.recipientOnline,
          delivered: delivery.delivered,
          persistedToSupabase: delivery.persistedToSupabase,
          durability: delivery.durability,
        },
      });
    } catch (err) {
      console.error('Realtime enqueue failed; using durable Supabase fallback:', err);
      // The realtime hub must never turn an otherwise-valid message into a 503.
      // Persist the message directly, then make a best-effort realtime fan-out.
      // The optimistic client bubble is reconciled against this canonical row.
      try {
        const persistedMessage = await insertMessageToSupabase(newMessage, validClientMessageId);
        runtime().db.messages = [...(runtime().db.messages || []).filter((m: any) =>
          m.id !== persistedMessage.id && (!validClientMessageId || m.clientMessageId !== validClientMessageId)
        ), persistedMessage]
          .sort((a: any, b: any) => Number(a.timestamp) - Number(b.timestamp));

        // Do not let a second realtime failure undo the successful database send.
        // broadcast() is intentionally fire-and-forget and swallows transport errors.
        broadcast({ type: 'chat:new_message', message: persistedMessage });

        res.setHeader('Cache-Control', 'no-store, max-age=0');
        res.json({
          success: true,
          message: {
            ...persistedMessage,
            clientMessageId: persistedMessage?.clientMessageId || validClientMessageId || undefined,
          },
          delivery: { recipientOnline: false, delivered: false },
        });
      } catch (fallbackError) {
        console.error('Failed to persist fallback message:', fallbackError);
        res.status(503).json({
          error: 'Message storage temporarily unavailable.',
          detail: fallbackError instanceof Error ? fallbackError.message : String(fallbackError),
        });
      }
    }
  });

  // Mark partner messages as read. When messageIds are supplied, only those
  // messages are advanced; this lets the client use true viewport-based read
  // receipts instead of marking an entire history read merely because the tab
  // became visible.
  app.post('/api/messages/mark-read', requireUserAuth, async (req: Request, res: Response) => {
    const userId = (req as any).userId as 'person_1' | 'person_2';
    const otherId = userId === 'person_1' ? 'person_2' : 'person_1';
    const messageIds = Array.isArray(req.body?.messageIds) ? req.body.messageIds : undefined;
    try {
      const readCount = await markMessagesReadInSupabase(otherId, messageIds);
      if (readCount > 0) {
        broadcast({
          type: 'chat:messages_read',
          readerId: userId,
          senderId: otherId,
          messageIds: Array.isArray(messageIds) ? messageIds : undefined,
        });
      }
      res.json({ success: true, count: readCount });
    } catch (err) {
      console.error('Failed to mark messages read:', err);
      res.status(503).json({ error: 'Chat storage temporarily unavailable.' });
    }
  });

  // Lightweight live presence snapshot used as a reconciliation fallback.
  // WebSocket/Durable Object remains the fastest path; this endpoint ensures the
  // UI can recover from a dropped presence event without requiring a refresh.
  app.get('/api/presence/state', requireUserAuth, async (req: Request, res: Response) => {
    const userId = (req as any).userId as 'person_1' | 'person_2';
    const otherId = userId === 'person_1' ? 'person_2' : 'person_1';
    try {
      const [self, other] = await Promise.all([
        getPersistentPresenceState(userId),
        getPersistentPresenceState(otherId),
      ]);
      res.setHeader('Cache-Control', 'no-store, max-age=0');
      res.json({
        serverTimestamp: Date.now(),
        self: { isOnline: self.active, lastSeen: self.lastSeen },
        other: { id: otherId, isOnline: other.active, lastSeen: other.lastSeen },
      });
    } catch (err) {
      console.error('Failed to load live presence state:', err);
      res.status(503).json({ error: 'Presence service temporarily unavailable.' });
    }
  });

  // Lightweight authoritative receipt reconciliation. This endpoint returns
  // only the current user's latest outgoing message statuses, allowing the UI
  // to recover from a missed WebSocket delivery/read event without downloading
  // the entire chat history every few seconds.
  app.get('/api/messages/receipts', requireUserAuth, async (req: Request, res: Response) => {
    const userId = (req as any).userId as 'person_1' | 'person_2';
    try {
      const response = await supabaseFetch(
        `/rest/v1/${SUPABASE_MESSAGES_TABLE}?sender_id=eq.${userId}&select=id,status&order=timestamp.desc&limit=100`,
        { headers: { 'Cache-Control': 'no-cache' } },
      );
      const rows = await response.json().catch(() => []);
      res.json({
        receipts: Array.isArray(rows)
          ? rows.map((row: any) => ({ id: String(row.id), status: row.status }))
          : [],
      });
    } catch (err) {
      console.error('Failed to load message receipts:', err);
      res.status(503).json({
        error: 'Chat receipt service temporarily unavailable.',
        detail: err instanceof Error ? err.message : String(err),
      });
    }
  });

  // Toggle reaction on a message.
  app.post('/api/messages/:id/reaction', requireUserAuth, async (req: Request, res: Response) => {
    if (!runtime().db.settings.featuresEnabled.reactions) {
      res.status(403).json({ error: 'Reactions are disabled by Admin.' });
      return;
    }
    const userId = (req as any).userId as string;
    const { id } = req.params;
    const { emoji } = req.body;
    if (!validReaction(emoji)) {
      res.status(400).json({ error: 'Invalid reaction.' });
      return;
    }
    try {
      const msg = await findMessageById(id);
      if (!msg) {
        res.status(404).json({ error: 'Message not found' });
        return;
      }
      const reactions = { ...(msg.reactions || {}) };
      if (reactions[userId] === emoji) delete reactions[userId];
      else reactions[userId] = emoji;
      const updated = await updateMessageInSupabase(id, { reactions });
      broadcast({ type: 'chat:reaction_update', messageId: id, reactions });
      res.json({ success: true, reactions, message: updated || msg });
    } catch (err) {
      console.error('Failed to update reaction:', err);
      res.status(503).json({ error: 'Chat storage temporarily unavailable.' });
    }
  });

  // Edit message.
  app.put('/api/messages/:id', requireUserAuth, async (req: Request, res: Response) => {
    if (!runtime().db.settings.featuresEnabled.editing) {
      res.status(403).json({ error: 'Editing is disabled by Admin.' });
      return;
    }
    const userId = (req as any).userId as string;
    const { id } = req.params;
    const { text } = req.body;
    if (typeof text !== 'string' || text.trim().length === 0 || text.length > 10000) {
      res.status(400).json({ error: 'Invalid message text.' });
      return;
    }
    try {
      const msg = await findMessageById(id);
      if (!msg) {
        res.status(404).json({ error: 'Message not found' });
        return;
      }
      if (msg.senderId !== userId) {
        res.status(403).json({ error: 'You can only edit your own messages.' });
        return;
      }
      const updated = await updateMessageInSupabase(id, { text, is_edited: true });
      const editedMessage = updated || { ...msg, text, isEdited: true };
      broadcast({
        type: 'chat:message_edited',
        messageId: id,
        clientMessageId: editedMessage.clientMessageId || msg.clientMessageId,
        text: editedMessage.text ?? text,
        isEdited: true,
        message: editedMessage,
      });
      res.setHeader('Cache-Control', 'no-store, max-age=0');
      res.json({ success: true, message: editedMessage });
    } catch (err) {
      console.error('Failed to edit message:', err);
      res.status(503).json({ error: 'Chat storage temporarily unavailable.' });
    }
  });

  // Delete message.
  app.delete('/api/messages/:id', requireUserAuth, async (req: Request, res: Response) => {
    if (!runtime().db.settings.featuresEnabled.deleting) {
      res.status(403).json({ error: 'Deleting messages is disabled by Admin.' });
      return;
    }
    const userId = (req as any).userId as string;
    const { id } = req.params;
    try {
      const msg = await findMessageById(id);
      if (!msg) {
        res.status(404).json({ error: 'Message not found' });
        return;
      }
      if (msg.senderId !== userId) {
        res.status(403).json({ error: 'You can only delete your own messages.' });
        return;
      }
      await updateMessageInSupabase(id, { deleted: true, text: 'This message was deleted', file_url: null });
      broadcast({ type: 'chat:message_deleted', messageId: id });
      res.json({ success: true });
    } catch (err) {
      console.error('Failed to delete message:', err);
      res.status(503).json({ error: 'Chat storage temporarily unavailable.' });
    }
  });

  // Pin / unpin message.
  app.post('/api/messages/:id/pin', requireUserAuth, async (req: Request, res: Response) => {
    const { id } = req.params;
    try {
      const msg = await findMessageById(id);
      if (!msg) {
        res.status(404).json({ error: 'Message not found' });
        return;
      }
      const isPinned = !Boolean(msg.isPinned);
      await updateMessageInSupabase(id, { is_pinned: isPinned });
      broadcast({ type: 'chat:message_pinned', messageId: id, isPinned });
      res.json({ success: true, isPinned });
    } catch (err) {
      console.error('Failed to pin message:', err);
      res.status(503).json({ error: 'Chat storage temporarily unavailable.' });
    }
  });

  // Presence + authoritative server timer. The state is stored in Supabase so
  // a heartbeat is not lost when Cloudflare sends the next request to another isolate.
  app.post('/api/presence/chat', requireUserAuth, async (req: Request, res: Response) => {
    const userId = (req as any).userId as 'person_1' | 'person_2';
    const active = req.body?.active !== false;
    try {
      const timeStatus = await setPersistentChatPresence(userId, active);
      const lastSeen = Date.now();
      // Persistent usage/timer heartbeat is separate from realtime presence.
      // Do not broadcast a partial presence object here because it can overwrite
      // the other user's live state. The Durable Object is the single source of
      // truth for ONLINE (chatActive socket) and DELIVERY (connected socket).
      const presence = { userId, isOnline: active, lastSeen };
      broadcast({ type: 'time:tick', userId, timeStatus });
      res.json({ success: true, presence, timeStatus });
    } catch (err) {
      console.error('Failed to update persistent presence/time:', err);
      res.status(503).json({ error: 'Presence/time service temporarily unavailable.' });
    }
  });


  // Same-origin media requests use a separate HttpOnly session cookie, set by
  // authenticated API requests. Never put bearer tokens in attachment URLs.
  app.get('/api/media/:id', async (req: Request, res: Response) => {
    const token = String(req.headers.cookie || '').match(/(?:^|;\s*)synax_media=([^;]+)/)?.[1];
    if (!token || !/^[a-f0-9-]{36}$/.test(String(req.params.id))) { res.sendStatus(401); return; }
    const session = await getSessionFromSupabase(token);
    if (!session || session.isExpired || session.endedAt || !['person_1','person_2','admin'].includes(session.userId)) { res.sendStatus(401); return; }
    await refreshDbFromSupabase(true);
    if (session.userId !== 'admin') {
      const userId = session.userId as 'person_1' | 'person_2';
      if (runtime().db.users[userId]?.isLocked || ((await getPersistentTimeRemaining(userId)).isExpired && runtime().db.settings.restrictionsOnExpire.lockSession)) { res.sendStatus(403); return; }
    }
    const hosted = await runtime().cloudflareEnv.SYNAX_DB.prepare('SELECT path FROM synax_hosted_images WHERE id=?').bind(String(req.params.id)).first();
    if (hosted) {
      try {
        const cfg=imageKitConfig(runtime().cloudflareEnv);
        const image=await fetchImageKit(cfg,String(hosted.path));
        res.setHeader('Content-Type',image.mime);
        res.setHeader('X-Content-Type-Options','nosniff');
        res.setHeader('Content-Security-Policy',"default-src 'none'; sandbox");
        res.setHeader('Cache-Control','private, no-store');
        res.send(Buffer.from(image.bytes));
      } catch {res.sendStatus(502);}
      return;
    }
    const result = await runtime().cloudflareEnv.SYNAX_MEDIA?.getWithMetadata(String(req.params.id), 'arrayBuffer');
    if (!result?.value) { res.sendStatus(404); return; }
    const mime = String(result.metadata?.mime || 'application/octet-stream');
    let bytes=result.value;
    if(result.metadata?.provider==='cloudinary'){
      try{
        const cfg=imageHostConfig(runtime().cloudflareEnv);if(!cfg){res.sendStatus(503);return;}
        const url=await privateDeliveryUrl(cfg,String(result.metadata.publicId),String(result.metadata.format));
        const upstream=await fetch(url,{signal:AbortSignal.timeout(20000),redirect:'error'});
        if(!upstream.ok){res.sendStatus(upstream.status===404?404:502);return;}
        bytes=await upstream.arrayBuffer();
        if(bytes.byteLength>5*1024*1024||rasterMime(new Uint8Array(bytes))!==mime){res.sendStatus(502);return;}
      }catch{res.sendStatus(502);return;}
    }
    res.setHeader('Content-Type', mime);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
    res.setHeader('Cache-Control', 'private, no-store');
    if (mime === 'application/octet-stream') res.setHeader('Content-Disposition', 'attachment');
    res.send(Buffer.from(bytes));
  });

  // ==========================================
  // ADMIN PANEL CONTROLS API
  // ==========================================

  // Admin Overview
  app.get('/api/admin/overview', requireAdminAuth, async (_req: Request, res: Response) => {
    const p1Time = await getPersistentTimeRemaining('person_1');
    const p2Time = await getPersistentTimeRemaining('person_2');
    const presence = await getPersistentPresenceSummary();
    // Do not load thousands of chat rows or contact the realtime hub just to
    // render the admin overview. The Messages section has its own endpoint.
    let totalMessages: number | null = null;
    try {
      const count = await runtime().cloudflareEnv.SYNAX_DB.prepare('SELECT COUNT(*) AS total FROM synax_messages').first();
      totalMessages = Number(count?.total ?? 0);
    } catch (error) {
      console.warn('SYNAX admin message count unavailable:', error);
    }

    res.json({
      users: {
        person_1: {
          ...runtime().db.users.person_1,
          passwordHash: undefined,
          timeStatus: p1Time
        },
        person_2: {
          ...runtime().db.users.person_2,
          passwordHash: undefined,
          timeStatus: p2Time
        }
      },
      settings: runtime().db.settings,
      presence,
      totalMessages,
      logs: runtime().db.logs.slice(0, 50)
    });
  });

  // Admin: Update Identities & Passwords
  app.put('/api/admin/users', requireAdminAuth, async (req: Request, res: Response) => {
    const { person_1, person_2 } = req.body || {};
    for (const [id,input] of [['person_1',person_1],['person_2',person_2]] as const) {
      if (input !== undefined && (!input || typeof input !== 'object' || Array.isArray(input))) { res.status(400).json({error:'Invalid identity settings.'}); return; }
      if (input && ((input.isLocked!==undefined&&typeof input.isLocked!=='boolean')||['name','username','nickname','bio'].some(key=>input[key]!==undefined&&(typeof input[key]!=='string'||input[key].length>(key==='bio'?500:80)))||(input.pfpUrl!==undefined&&input.pfpUrl!==''&&input.pfpUrl!==runtime().db.users[id].pfpUrl&&!safeMediaPath(input.pfpUrl)))) { res.status(400).json({error:'Invalid identity or profile settings.'}); return; }
      if (input?.password !== undefined && !validPassword(input.password)) { res.status(400).json({error:'New passwords must contain at least 12 characters and at most 72 UTF-8 bytes.'}); return; }
      if (input?.allowedMinutes !== undefined && (!Number.isFinite(Number(input.allowedMinutes)) || Number(input.allowedMinutes)<0 || Number(input.allowedMinutes)>10080)) { res.status(400).json({error:'Invalid time allowance.'}); return; }
    }

    const newlyLocked:string[]=[];
    if (person_1) {
      const u1 = runtime().db.users.person_1;
      if (person_1.name) u1.name = person_1.name;
      if (person_1.username) u1.username = person_1.username;
      if (person_1.password && person_1.password.trim().length > 0) {
        u1.passwordHash = await credentialOperation('hash', person_1.password);
      }
      if (person_1.logo) u1.logo = person_1.logo;
      if (person_1.allowedMinutes !== undefined) u1.allowedMinutes = Number(person_1.allowedMinutes);
      for(const key of ['nickname','bio','pfpUrl'] as const)if(person_1[key]!==undefined)u1[key]=person_1[key];
      if(person_1.isLocked!==undefined){if(person_1.isLocked&&!u1.isLocked)newlyLocked.push('person_1');u1.isLocked=person_1.isLocked;if(!u1.isLocked)u1.lockReason=undefined;}
    }

    if (person_2) {
      const u2 = runtime().db.users.person_2;
      if (person_2.name) u2.name = person_2.name;
      if (person_2.username) u2.username = person_2.username;
      if (person_2.password && person_2.password.trim().length > 0) {
        u2.passwordHash = await credentialOperation('hash', person_2.password);
      }
      if (person_2.logo) u2.logo = person_2.logo;
      if (person_2.allowedMinutes !== undefined) u2.allowedMinutes = Number(person_2.allowedMinutes);
      for(const key of ['nickname','bio','pfpUrl'] as const)if(person_2[key]!==undefined)u2[key]=person_2[key];
      if(person_2.isLocked!==undefined){if(person_2.isLocked&&!u2.isLocked)newlyLocked.push('person_2');u2.isLocked=person_2.isLocked;if(!u2.isLocked)u2.lockReason=undefined;}
    }

    addLog('Admin', 'Updated Person Identities / Credentials', 'Names, logos or limits modified');
    await flushPersistence();

    if (person_1?.password || newlyLocked.includes('person_1')) await revokeAccountSessions('person_1');
    if (person_2?.password || newlyLocked.includes('person_2')) await revokeAccountSessions('person_2');
    broadcast({
      type: 'identities:updated',
      person_1: {
        name: runtime().db.users.person_1.name,
        logo: runtime().db.users.person_1.logo,
        allowedMinutes: runtime().db.users.person_1.allowedMinutes
      },
      person_2: {
        name: runtime().db.users.person_2.name,
        logo: runtime().db.users.person_2.logo,
        allowedMinutes: runtime().db.users.person_2.allowedMinutes
      }
    });

    for(const id of ['person_1','person_2'] as const){if((id==='person_1'?person_1:person_2)===undefined)continue;const u=runtime().db.users[id];broadcast({type:'profile:updated',userId:id,profile:{id,name:u.name,nickname:u.nickname,bio:u.bio,pfpUrl:u.pfpUrl}});broadcast({type:'user:lock_state',userId:id,isLocked:u.isLocked,lockReason:u.lockReason});}
    res.json({ success: true, users: runtime().db.users });
  });

  // Admin: Lock / Unlock User
  app.post('/api/admin/user/:id/lock', requireAdminAuth, async (req: Request, res: Response) => {
    const userId = req.params.id as 'person_1' | 'person_2';
    const { isLocked, lockReason } = req.body;

    if (userId !== 'person_1' && userId !== 'person_2') {
      res.status(400).json({ error: 'Invalid user' });
      return;
    }

    if (typeof isLocked !== 'boolean' || (lockReason !== undefined && (typeof lockReason !== 'string' || lockReason.length>500))) { res.status(400).json({error:'Invalid lock settings.'}); return; }
    runtime().db.users[userId].isLocked = isLocked;
    runtime().db.users[userId].lockReason = lockReason || undefined;

    addLog('Admin', isLocked ? `Locked ${runtime().db.users[userId].name}` : `Unlocked ${runtime().db.users[userId].name}`, lockReason, isLocked ? 'alert' : 'info');
    await flushPersistence();

    if (isLocked) await revokeAccountSessions(userId);
    broadcast({
      type: 'user:lock_state',
      userId,
      isLocked: runtime().db.users[userId].isLocked,
      lockReason: runtime().db.users[userId].lockReason
    });

    res.json({ success: true, user: runtime().db.users[userId] });
  });

  // Admin: Reset Time / Grant Extra Time
  app.post('/api/admin/user/:id/reset-time', requireAdminAuth, async (req: Request, res: Response) => {
    const userId = req.params.id as 'person_1' | 'person_2';
    const { setMinutes, addMinutes, resetSession } = req.body || {};
    if ((resetSession !== undefined && typeof resetSession !== 'boolean') || (setMinutes !== undefined && typeof setMinutes !== 'number') || (addMinutes !== undefined && typeof addMinutes !== 'number') || (setMinutes != null && addMinutes != null) || (setMinutes == null && addMinutes == null && !resetSession)) {
      res.status(400).json({ error: 'Provide one valid time adjustment.' }); return;
    }

    if (userId !== 'person_1' && userId !== 'person_2') {
      res.status(400).json({ error: 'Invalid user' });
      return;
    }

    const user = runtime().db.users[userId] as any;

    if (addMinutes != null && (!Number.isFinite(Number(addMinutes)) || Math.abs(Number(addMinutes)) > 10080)) {
      res.status(400).json({error:'Invalid time adjustment.'}); return;
    }
    // SET EXACT LIMIT:
    // adminSetTimeLimit() sends { setMinutes: N }. The previous endpoint
    // ignored this field, so the input appeared to save but the server kept
    // the old limit. Treat setMinutes as an absolute configured limit.
    let didSetLimit = false;
    if (setMinutes !== undefined && setMinutes !== null && setMinutes !== '') {
      const parsed = Number(setMinutes);
      if (!Number.isFinite(parsed) || parsed < 1 || parsed > 10080) {
        res.status(400).json({ error: 'Time limit must be between 1 and 10080 minutes.' });
        return;
      }

      user.allowedMinutes = Math.max(1, Math.floor(parsed));
      didSetLimit = true;

      // Keep any in-memory session records consistent with the new configured limit.
      await runtime().cloudflareEnv.SYNAX_DB.prepare('UPDATE synax_sessions SET allowed_seconds=? WHERE user_id=?').bind(user.allowedMinutes * 60,userId).run();
    }

    // RESET CONSUMED USAGE (does not change configured limit).
    if (resetSession) {
      await resetPersistentUsage(userId);
      user.activeUsageSeconds = 0;
      user.dailyUsageSeconds = 0;
      user.dailyUsageDate = getIndiaDateKey();
      user.sessionStartTimestamp = undefined;
      user.activeSessionStartedAt = undefined;
    }

    // ADD / REMOVE TIME FROM THE CONFIGURED LIMIT.
    if (addMinutes !== undefined && addMinutes !== null) {
      const delta = Number(addMinutes);
      if (!Number.isFinite(delta) || Math.abs(delta)>10080) {
        res.status(400).json({ error: 'Invalid time adjustment.' });
        return;
      }

      user.allowedMinutes = Math.max(
        1,
        Math.min(10080, Math.floor(Number(user.allowedMinutes || 60) + delta))
      );

      await runtime().cloudflareEnv.SYNAX_DB.prepare('UPDATE synax_sessions SET allowed_seconds=? WHERE user_id=?').bind(user.allowedMinutes * 60,userId).run();
    }

    const newStatus = await getPersistentTimeRemaining(userId);

    const action = didSetLimit
      ? `Set exact limit to ${user.allowedMinutes}m`
      : `Adjusted time`;

    addLog(
      'Admin',
      `${action} for ${user.name}`,
      `Reset usage: ${!!resetSession}; Added: ${addMinutes || 0}m`
    );
    await flushPersistence();

    // Immediately push the updated authoritative timer to connected devices.
    broadcast({
      type: 'time:tick',
      userId,
      timeStatus: newStatus
    });

    // Also push the updated configured limit to identity/admin views.
    broadcast({
      type: 'identities:updated',
      person_1: {
        name: runtime().db.users.person_1.name,
        logo: runtime().db.users.person_1.logo,
        allowedMinutes: runtime().db.users.person_1.allowedMinutes
      },
      person_2: {
        name: runtime().db.users.person_2.name,
        logo: runtime().db.users.person_2.logo,
        allowedMinutes: runtime().db.users.person_2.allowedMinutes
      }
    });

    res.json({
      success: true,
      timeStatus: newStatus,
      user: {
        ...user,
        passwordHash: undefined
      }
    });
  });

  // Admin: Update App & Communication Settings
  app.put('/api/admin/settings', requireAdminAuth, async (req: Request, res: Response) => {
    const newSettings = req.body;
    if (!newSettings || typeof newSettings !== 'object' || Array.isArray(newSettings) || Object.keys(newSettings).some(k=>!Object.hasOwn(runtime().db.settings,k) && !['showTimerToUsers','dailyResetAtMidnight'].includes(k))) {
      res.status(400).json({ error: 'Invalid settings payload.' });
      return;
    }
    for (const nestedKey of ['restrictionsOnExpire', 'featuresEnabled'] as const) {
      const value = newSettings[nestedKey];
      if (value !== undefined && (!value || typeof value !== 'object' || Array.isArray(value) || Object.entries(value).some(([key,v]) => !Object.hasOwn(runtime().db.settings[nestedKey],key) || typeof v !== 'boolean'))) {
        res.status(400).json({ error: `Invalid ${nestedKey} settings.` });
        return;
      }
    }

    if ((newSettings.showTimerToUsers !== undefined && typeof newSettings.showTimerToUsers !== 'boolean') ||
        (newSettings.warningMinutes !== undefined && (!Array.isArray(newSettings.warningMinutes) || newSettings.warningMinutes.length>20 || newSettings.warningMinutes.some((n:any)=>typeof n!=='number'||!Number.isFinite(n)||n<0||n>10080)))) {
      res.status(400).json({error:'Invalid timer display settings.'}); return;
    }
    runtime().db.settings = {
      ...runtime().db.settings,
      ...newSettings,
      timeStrategy: 'daily',
      dailyResetAtMidnight: true,
      restrictionsOnExpire: {
        ...runtime().db.settings.restrictionsOnExpire,
        ...(newSettings.restrictionsOnExpire || {})
      },
      featuresEnabled: {
        ...runtime().db.settings.featuresEnabled,
        ...(newSettings.featuresEnabled || {})
      }
    };

    addLog('Admin', 'Settings Updated', 'Appearance, time rules or communication features updated');
    await flushPersistence();

    res.setHeader('Cache-Control', 'no-store, max-age=0');
    broadcast({
      type: 'settings:updated',
      settings: runtime().db.settings
    });

    res.json({ success: true, settings: runtime().db.settings });
  });

  // Admin: Read messages and active sessions without user-only auth.
  app.get('/api/admin/messages', requireAdminAuth, async (_req: Request, res: Response) => {
    try {
      const messages = await loadMessagesFromSupabase();
      res.setHeader('Cache-Control', 'no-store, max-age=0');
      res.json({ messages });
    } catch (err) {
      console.error('Failed to load admin messages:', err);
      res.status(503).json({
        error: 'Chat storage temporarily unavailable.',
        detail: err instanceof Error ? err.message : String(err),
      });
    }
  });

  app.get('/api/admin/sessions', requireAdminAuth, async (_req: Request, res: Response) => {
    try {
      const sessions = (await listSessionsFromSupabase()).map((s: any) => ({
        userId: s.userId,
        sessionStart: s.sessionStart,
        lastActive: s.lastActive,
        allowedSeconds: s.allowedSeconds,
        isExpired: s.isExpired,
        active: Boolean(s.active),
      }));
      res.json({ sessions });
    } catch (err) {
      console.error('Failed to list shared sessions:', err);
      res.status(503).json({ sessions: [], error: 'Session service temporarily unavailable' });
    }
  });

  // Admin: Factory reset. Restores default identities/settings/chat/time and keeps the admin logged in.
  app.post('/api/admin/reset-defaults', requireAdminAuth, async (_req: Request, res: Response) => {
    const currentAdminSessions = [( _req as any).session];
    await revokeAccountSessions('person_1');
    await revokeAccountSessions('person_2');
    const fresh = getInitialDb({
      person1: runtime().db.users.person_1.passwordHash,
      person2: runtime().db.users.person_2.passwordHash,
      admin: runtime().db.admin.passwordHash,
    });
    runtime().db = fresh;
    await clearMessagesInSupabase(runtime().db.messages);
    await resetPersistentUsage('person_1');
    await resetPersistentUsage('person_2');
    for (const s of currentAdminSessions) {
      runtime().db.sessions[s.token] = s;
    }
    saveDbSync();
    for (const s of currentAdminSessions) {
      try { await saveSessionToSupabase(s as any); } catch (err) { console.error('Failed to preserve admin session:', err); }
    }
    await flushPersistence();
    broadcast({ type: 'settings:updated', settings: runtime().db.settings });
    broadcast({ type: 'identities:updated', person_1: runtime().db.users.person_1, person_2: runtime().db.users.person_2 });
    broadcast({ type: 'chat:history_cleared' });
    for (const id of ['person_1', 'person_2'] as const) {
      void getPersistentTimeRemaining(id).then((timeStatus) => broadcast({ type: 'time:tick', userId: id, timeStatus })).catch(() => undefined);
    }
    res.json({ success: true, settings: runtime().db.settings });
  });

  // Admin: Clear Chat History
  app.post('/api/admin/messages/clear', requireAdminAuth, async (_req: Request, res: Response) => {
    const freshSystemMessage = {
      id: `msg_clr_${Date.now()}`,
      senderId: 'system',
      type: 'system',
      text: '✦ Chat history was cleared by the Administrator. A fresh chapter begins.',
      timestamp: Date.now(),
      status: 'read',
      reactions: {}
    };
    try {
      await clearMessagesInSupabase([freshSystemMessage]);
      runtime().db.messages = [freshSystemMessage];
      addLog('Admin', 'Chat History Cleared', 'All previous messages purged');
      await flushPersistence();
      broadcast({ type: 'chat:history_cleared' });
      res.json({ success: true });
    } catch (err) {
      console.error('Failed to clear messages:', err);
      res.status(503).json({
        error: 'Chat storage temporarily unavailable.',
        detail: err instanceof Error ? err.message : String(err),
      });
    }
  });

  // Admin: View Audit Logs
  app.get('/api/admin/logs', requireAdminAuth, (_req: Request, res: Response) => {
    res.json({ logs: runtime().db.logs });
  });

  // Admin: Change Administrator Password
  app.post('/api/admin/change-password', requireAdminAuth, async (req: Request, res: Response) => {
    const { currentPassword, newPassword } = req.body || {};
    if (!validPassword(newPassword) || !validLoginPassword(currentPassword)) {
      res.status(400).json({ error: 'New password must contain at least 12 characters and at most 72 UTF-8 bytes.' });
      return;
    }

    if (!await reserveLoginAttempt(runtime().cloudflareEnv.SYNAX_DB,'admin')) { res.status(429).json({error:'Too many credential attempts. Try again later.'}); return; }
    if (!(await credentialOperation('compare', currentPassword || '', runtime().db.admin.passwordHash))) {
      res.status(401).json({ error: 'Current administrator password is incorrect.' });
      return;
    }

    runtime().db.admin.passwordHash = await credentialOperation('hash', newPassword);
    await runtime().cloudflareEnv.SYNAX_DB.prepare('DELETE FROM synax_login_attempts WHERE attempt_key=?').bind('admin').run();
    addLog('Admin', 'Password Changed', 'Master administrator password successfully updated');
    await flushPersistence();
    await revokeAccountSessions('admin',(req as any).session.token);
    res.json({ success: true });
  });

  // Never let Express turn API exceptions into an HTML error page. The React
  // client expects JSON from /api/*; returning HTML causes errors such as
  // "Unexpected token '<'" when the client calls response.json().
  app.use('/api', (_req, res) => { res.status(404).json({error:'API route not found.'}); });
  app.use((err: any, req: Request, res: Response, next: NextFunction) => {
    console.error('SYNAX API unhandled error:', err);
    if (req.path === '/api' || req.path.startsWith('/api/')) {
      if (res.headersSent) return next(err);
      const status = err instanceof StateConflict ? 409 : Number.isInteger(err?.status) && err.status >= 400 && err.status < 600 ? err.status : 500;
      res.status(status).json({
        error: status === 409 ? 'Settings changed in another request. Refresh and try again.' : req.path.startsWith('/api/admin/') ? 'Admin request failed (HTTP '+status+'). Refresh the admin overview before retrying; a change may already have been saved.' : 'SYNAX API request failed.',
        code: status === 409 ? 'STATE_CONFLICT' : req.path.startsWith('/api/admin/') ? 'ADMIN_WRITE_FAILED' : 'API_REQUEST_FAILED',
        detail: err instanceof Error ? err.message : String(err || 'Unknown server error'),
      });
      return;
    }
    next(err);
  });

  // Cloudflare Worker serves the SPA static assets independently.
  // This Express server is used only for the API routes.
  return http.createServer(app);
}
