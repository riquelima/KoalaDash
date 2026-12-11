import fs from "node:fs/promises";
import path from "node:path";
import { DEFAULT_RECURRING_RULES } from "@/lib/koaladash/schedule-engine";
import type {
  AccountRecord,
  AuthEvent,
  ManagedUser,
  KoalaDashPersistedState,
  PushSubscriptionRecord,
  UsageEvent,
} from "@/lib/koaladash/types";
import { emitRealtimeEvent } from "./realtime";

export interface OAuthTokenRecord {
  email: string | null;
  clientId: string;
  refreshToken: string;
  accessToken: string | null;
  expiresAt: number | null;
  scope: string | null;
  updatedAt: number;
}

/** Legacy password workspace. Google accounts get their own tenant each. */
export const DEFAULT_TENANT = "default";

export function normalizeTenant(tenant?: string | null): string {
  const value = String(tenant || "").trim().toLowerCase();
  return value || DEFAULT_TENANT;
}

interface LegacyDiskPayload {
  state?: KoalaDashPersistedState;
  oauthTokens?: OAuthTokenRecord | null;
}

interface LocalDiskPayload {
  states: Record<string, KoalaDashPersistedState>;
  oauthByTenant: Record<string, OAuthTokenRecord>;
  pushSubscriptions?: Record<string, PushSubscriptionRecord>;
  users?: Record<string, ManagedUser>;
  accounts?: Record<string, AccountRecord>;
  authEvents?: AuthEvent[];
  usageEvents?: UsageEvent[];
}

const DATA_DIR =
  process.env.KOALADASH_DATA_DIR?.trim() ||
  (process.env.VERCEL === "1"
    ? path.join("/tmp", "koaladash-data")
    : path.join(process.cwd(), ".data"));
const DATA_FILE = path.join(DATA_DIR, "koaladash.json");

export function createInitialState(): KoalaDashPersistedState {
  return {
    gmailConnected: Boolean(process.env.GOOGLE_REFRESH_TOKEN),
    gmailEmail: null,
    lastSyncAt: null,
    lastFullSyncAt: null,
    lastSyncStatus: "idle",
    lastSyncError: null,
    messages: {},
    teams: {},
    recurring: [...DEFAULT_RECURRING_RULES],
    paidManual: {},
    hiddenBookings: {},
    confirmations: {},
    commissionPct: 50,
  };
}

let writeQueue: Promise<unknown> = Promise.resolve();

function enqueueLocked<T>(fn: () => Promise<T>): Promise<T> {
  const next = writeQueue.then(fn, fn);
  writeQueue = next.then(
    () => undefined,
    () => undefined,
  );
  return next;
}

function getSupabaseConfig(): { url: string; key: string } | null {
  const url = process.env.SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !key) return null;
  return { url: url.replace(/\/+$/, ""), key };
}

export function buildSupabaseHeaders(
  key: string,
  extraHeaders?: HeadersInit,
): Record<string, string> {
  const isLegacyJwt = key.startsWith("eyJ");
  const normalizedExtra =
    extraHeaders instanceof Headers
      ? Object.fromEntries(extraHeaders.entries())
      : Array.isArray(extraHeaders)
        ? Object.fromEntries(extraHeaders)
        : (extraHeaders as Record<string, string> | undefined);

  return {
    apikey: key,
    ...(isLegacyJwt ? { Authorization: `Bearer ${key}` } : {}),
    "Content-Type": "application/json",
    ...(normalizedExtra || {}),
  };
}

async function supabaseFetch<T>(
  cfg: { url: string; key: string },
  endpoint: string,
  init: RequestInit = {},
): Promise<T> {
  const res = await fetch(`${cfg.url}/rest/v1/${endpoint}`, {
    ...init,
    headers: buildSupabaseHeaders(cfg.key, init.headers),
    signal: init.signal ?? AbortSignal.timeout(10_000),
    cache: "no-store",
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Supabase error (${res.status}): ${errText}`);
  }
  const text = await res.text();
  return (text ? JSON.parse(text) : null) as T;
}

async function readDisk(): Promise<LocalDiskPayload> {
  try {
    const raw = await fs.readFile(DATA_FILE, "utf8");
    const parsed = JSON.parse(raw) as Partial<LocalDiskPayload> & LegacyDiskPayload;
    const states =
      parsed.states ??
      (parsed.state ? { [DEFAULT_TENANT]: { ...createInitialState(), ...parsed.state } } : {});
    const oauthByTenant =
      parsed.oauthByTenant ??
      (parsed.oauthTokens ? { [DEFAULT_TENANT]: parsed.oauthTokens } : {});
    return {
      states,
      oauthByTenant,
      pushSubscriptions: parsed.pushSubscriptions || {},
      users: parsed.users || {},
      accounts: parsed.accounts || {},
      authEvents: parsed.authEvents || [],
      usageEvents: parsed.usageEvents || [],
    };
  } catch {
    return {
      states: {},
      oauthByTenant: {},
      pushSubscriptions: {},
      users: {},
      accounts: {},
      authEvents: [],
      usageEvents: [],
    };
  }
}

async function writeDisk(payload: LocalDiskPayload): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const tmpFile = `${DATA_FILE}.${process.pid}.${Date.now()}.tmp`;
  await fs.writeFile(tmpFile, JSON.stringify(payload, null, 2), "utf8");
  await fs.rename(tmpFile, DATA_FILE);
}

async function readSupabaseStateRow(
  supa: { url: string; key: string },
  tenant: string,
): Promise<KoalaDashPersistedState | null> {
  const rows = await supabaseFetch<Array<Record<string, unknown>>>(
    supa,
    `kd_state?id=eq.${encodeURIComponent(tenant)}&limit=1`,
  );
  const row = rows?.[0];
  if (!row) return null;
  return {
    gmailConnected: Boolean(row.gmail_connected),
    gmailEmail: (row.gmail_email as string | null) ?? null,
    lastSyncAt: row.last_sync_at ? Date.parse(String(row.last_sync_at)) : null,
    lastFullSyncAt: row.last_full_sync_at
      ? Date.parse(String(row.last_full_sync_at))
      : null,
    lastSyncStatus:
      (row.last_sync_status as KoalaDashPersistedState["lastSyncStatus"]) || "idle",
    lastSyncError: (row.last_sync_error as string | null) ?? null,
    updatedAt: row.updated_at ? Date.parse(String(row.updated_at)) : undefined,
    messages: (row.messages as KoalaDashPersistedState["messages"]) || {},
    teams: (row.teams as KoalaDashPersistedState["teams"]) || {},
    recurring: Array.isArray(row.recurring)
      ? (row.recurring as KoalaDashPersistedState["recurring"])
      : [...DEFAULT_RECURRING_RULES],
    paidManual: (row.paid_manual as KoalaDashPersistedState["paidManual"]) || {},
    hiddenBookings:
      (row.hidden_bookings as KoalaDashPersistedState["hiddenBookings"]) || {},
    confirmations:
      (row.confirmations as KoalaDashPersistedState["confirmations"]) || {},
    commissionPct:
      row.commission_pct != null ? Number(row.commission_pct) : 50,
  };
}

async function writeSupabaseStateRow(
  supa: { url: string; key: string },
  tenant: string,
  finalState: KoalaDashPersistedState,
): Promise<void> {
  await supabaseFetch(supa, "kd_state", {
    method: "POST",
    headers: {
      Prefer: "resolution=merge-duplicates",
    },
    body: JSON.stringify({
      id: tenant,
      gmail_connected: finalState.gmailConnected,
      gmail_email: finalState.gmailEmail,
      last_sync_at: finalState.lastSyncAt
        ? new Date(finalState.lastSyncAt).toISOString()
        : null,
      last_full_sync_at: finalState.lastFullSyncAt
        ? new Date(finalState.lastFullSyncAt).toISOString()
        : null,
      last_sync_status: finalState.lastSyncStatus,
      last_sync_error: finalState.lastSyncError,
      messages: finalState.messages,
      teams: finalState.teams,
      recurring: finalState.recurring,
      paid_manual: finalState.paidManual,
      hidden_bookings: finalState.hiddenBookings,
      confirmations: finalState.confirmations,
      commission_pct: finalState.commissionPct ?? 50,
      updated_at: new Date().toISOString(),
    }),
  });
}

export async function loadState(
  tenantInput?: string,
): Promise<KoalaDashPersistedState> {
  const tenant = normalizeTenant(tenantInput);
  const supa = getSupabaseConfig();
  if (supa) {
    const existing = await readSupabaseStateRow(supa, tenant);
    if (existing) return existing;

    return enqueueLocked(async () => {
      const doubleChecked = await readSupabaseStateRow(supa, tenant);
      if (doubleChecked) return doubleChecked;
      const initial = createInitialState();
      await writeSupabaseStateRow(supa, tenant, initial);
      return initial;
    });
  }

  const disk = await readDisk();
  const stored = disk.states[tenant];
  return stored ? { ...createInitialState(), ...stored } : createInitialState();
}

export async function saveState(
  updater: (current: KoalaDashPersistedState) => KoalaDashPersistedState,
  tenantInput?: string,
): Promise<KoalaDashPersistedState> {
  const tenant = normalizeTenant(tenantInput);
  return enqueueLocked(async () => {
    const supa = getSupabaseConfig();
    const current = supa
      ? ((await readSupabaseStateRow(supa, tenant)) ?? createInitialState())
      : ((await readDisk()).states[tenant] ?? createInitialState());
    const updated = updater(current);
    const cutoff = Date.now() - 50 * 86_400_000;
    const prunedMessages: KoalaDashPersistedState["messages"] = {};
    for (const [id, msg] of Object.entries(updated.messages)) {
      if (msg && msg.t >= cutoff) {
        prunedMessages[id] = msg;
      }
    }
    const finalState: KoalaDashPersistedState = {
      ...updated,
      messages: prunedMessages,
      updatedAt: Date.now(),
    };

    if (supa) {
      await writeSupabaseStateRow(supa, tenant, finalState);
      if (finalState.lastSyncStatus !== "syncing") {
        emitRealtimeEvent(tenant, "state_updated", finalState.lastSyncStatus);
      }
      return finalState;
    }

    const disk = await readDisk();
    await writeDisk({
      ...disk,
      states: { ...disk.states, [tenant]: finalState },
    });
    if (finalState.lastSyncStatus !== "syncing") {
      emitRealtimeEvent(tenant, "state_updated", finalState.lastSyncStatus);
    }
    return finalState;
  });
}

/** Every workspace that has state, connected or not. */
export async function listTenants(): Promise<string[]> {
  const supa = getSupabaseConfig();
  if (supa) {
    const rows = await supabaseFetch<Array<{ id: string }>>(
      supa,
      "kd_state?select=id",
    );
    return (rows || []).map((r) => String(r.id));
  }
  const disk = await readDisk();
  return Object.keys(disk.states);
}

/** Tenants that have a Gmail connection, used by the cron sync. */
export async function listConnectedTenants(): Promise<string[]> {
  const supa = getSupabaseConfig();
  if (supa) {
    const rows = await supabaseFetch<Array<{ id: string }>>(
      supa,
      "kd_state?select=id&gmail_connected=eq.true",
    );
    return (rows || []).map((r) => String(r.id));
  }
  const disk = await readDisk();
  return Object.entries(disk.states)
    .filter(([, state]) => state.gmailConnected)
    .map(([tenant]) => tenant);
}

export async function loadOAuthTokens(
  tenantInput?: string,
): Promise<OAuthTokenRecord | null> {
  const tenant = normalizeTenant(tenantInput);
  const supa = getSupabaseConfig();
  if (supa) {
    const rows = await supabaseFetch<Array<Record<string, unknown>>>(
      supa,
      `kd_oauth_tokens?id=eq.${encodeURIComponent(tenant)}&limit=1`,
    );
    const row = rows?.[0];
    if (row && row.refresh_token) {
      return {
        email: (row.email as string | null) ?? null,
        clientId: String(row.client_id || ""),
        refreshToken: String(row.refresh_token),
        accessToken: (row.access_token as string | null) ?? null,
        expiresAt: row.expires_at ? Number(row.expires_at) : null,
        scope: (row.scope as string | null) ?? null,
        updatedAt: row.updated_at ? Date.parse(String(row.updated_at)) : Date.now(),
      };
    }
  } else {
    const disk = await readDisk();
    const record = disk.oauthByTenant[tenant];
    if (record?.refreshToken) {
      return record;
    }
  }

  // Legacy single-account fallback from the environment.
  if (tenant === DEFAULT_TENANT) {
    const envRefresh = process.env.GOOGLE_REFRESH_TOKEN?.trim();
    const envClientId = process.env.GOOGLE_CLIENT_ID?.trim();
    if (envRefresh && envClientId) {
      return {
        email: null,
        clientId: envClientId,
        refreshToken: envRefresh,
        accessToken: null,
        expiresAt: null,
        scope: "https://www.googleapis.com/auth/gmail.readonly",
        updatedAt: Date.now(),
      };
    }
  }

  return null;
}

export async function saveOAuthTokens(
  record: OAuthTokenRecord,
  tenantInput?: string,
): Promise<void> {
  const tenant = normalizeTenant(tenantInput);
  return enqueueLocked(async () => {
    const supa = getSupabaseConfig();
    if (supa) {
      await supabaseFetch(supa, "kd_oauth_tokens", {
        method: "POST",
        headers: { Prefer: "resolution=merge-duplicates" },
        body: JSON.stringify({
          id: tenant,
          provider: "google",
          email: record.email,
          client_id: record.clientId,
          refresh_token: record.refreshToken,
          access_token: record.accessToken,
          expires_at: record.expiresAt,
          scope: record.scope,
          updated_at: new Date(record.updatedAt).toISOString(),
        }),
      });
      return;
    }

    const disk = await readDisk();
    await writeDisk({
      ...disk,
      oauthByTenant: { ...disk.oauthByTenant, [tenant]: record },
    });
  });
}

export async function clearOAuthTokens(tenantInput?: string): Promise<void> {
  const tenant = normalizeTenant(tenantInput);
  return enqueueLocked(async () => {
    const supa = getSupabaseConfig();
    if (supa) {
      await supabaseFetch(
        supa,
        `kd_oauth_tokens?id=eq.${encodeURIComponent(tenant)}`,
        {
          method: "DELETE",
        },
      );
    } else {
      const disk = await readDisk();
      const nextTokens = { ...disk.oauthByTenant };
      delete nextTokens[tenant];
      await writeDisk({ ...disk, oauthByTenant: nextTokens });
    }
  });
}

export async function loadPushSubscriptions(
  tenantInput?: string,
): Promise<PushSubscriptionRecord[]> {
  const tenant = tenantInput ? normalizeTenant(tenantInput) : null;
  const supa = getSupabaseConfig();
  if (supa) {
    const rows = await supabaseFetch<Array<Record<string, unknown>>>(
      supa,
      tenant
        ? `kd_push_subscriptions?tenant=eq.${encodeURIComponent(tenant)}&select=*`
        : "kd_push_subscriptions?select=*",
    );
    return (rows || []).map((r) => ({
      endpoint: String(r.endpoint),
      subscription: r.subscription as PushSubscriptionRecord["subscription"],
      userEmail: String(r.user_email || ""),
      userRole: (r.user_role === "admin" ? "admin" : "team") as "admin" | "team",
      tenant: r.tenant ? String(r.tenant) : DEFAULT_TENANT,
      userAgent: r.user_agent ? String(r.user_agent) : undefined,
      updatedAt: r.updated_at ? Date.parse(String(r.updated_at)) : Date.now(),
    }));
  }

  const disk = await readDisk();
  const all = Object.values(disk.pushSubscriptions || {});
  return tenant
    ? all.filter((s) => normalizeTenant(s.tenant) === tenant)
    : all;
}

export async function savePushSubscription(
  record: PushSubscriptionRecord,
): Promise<void> {
  const tenant = normalizeTenant(record.tenant);
  return enqueueLocked(async () => {
    const supa = getSupabaseConfig();
    if (supa) {
      await supabaseFetch(supa, "kd_push_subscriptions", {
        method: "POST",
        headers: { Prefer: "resolution=merge-duplicates" },
        body: JSON.stringify({
          endpoint: record.endpoint,
          subscription: record.subscription,
          user_email: record.userEmail,
          user_role: record.userRole,
          tenant,
          user_agent: record.userAgent || null,
          updated_at: new Date(record.updatedAt).toISOString(),
        }),
      });
      return;
    }

    const disk = await readDisk();
    const nextSubs = {
      ...(disk.pushSubscriptions || {}),
      [record.endpoint]: { ...record, tenant },
    };
    await writeDisk({ ...disk, pushSubscriptions: nextSubs });
  });
}

export async function deletePushSubscription(endpoint: string): Promise<void> {
  return enqueueLocked(async () => {
    const supa = getSupabaseConfig();
    if (supa) {
      await supabaseFetch(
        supa,
        `kd_push_subscriptions?endpoint=eq.${encodeURIComponent(endpoint)}`,
        { method: "DELETE" },
      );
      return;
    }

    const disk = await readDisk();
    const nextSubs = { ...(disk.pushSubscriptions || {}) };
    delete nextSubs[endpoint];
    await writeDisk({ ...disk, pushSubscriptions: nextSubs });
  });
}

export async function loadManagedUsers(
  tenantInput?: string,
): Promise<ManagedUser[]> {
  const tenant = tenantInput ? normalizeTenant(tenantInput) : null;
  const supa = getSupabaseConfig();
  if (supa) {
    const rows = await supabaseFetch<Array<Record<string, unknown>>>(
      supa,
      tenant
        ? `kd_users?select=*&tenant=eq.${encodeURIComponent(tenant)}&order=created_at.asc`
        : "kd_users?select=*&order=created_at.asc",
    );
    return (rows || []).map((r) => ({
      email: String(r.email || "").toLowerCase(),
      passwordHash: String(r.password_hash || ""),
      role: r.role === "admin" ? "admin" : "team",
      createdAt: r.created_at ? Date.parse(String(r.created_at)) : Date.now(),
      tenant: r.tenant ? String(r.tenant) : DEFAULT_TENANT,
    }));
  }

  const disk = await readDisk();
  const all = Object.values(disk.users || {}).sort(
    (a, b) => a.createdAt - b.createdAt,
  );
  return tenant
    ? all.filter((u) => normalizeTenant(u.tenant) === tenant)
    : all;
}

export async function saveManagedUser(user: ManagedUser): Promise<void> {
  const tenant = normalizeTenant(user.tenant);
  return enqueueLocked(async () => {
    const supa = getSupabaseConfig();
    if (supa) {
      await supabaseFetch(supa, "kd_users", {
        method: "POST",
        headers: { Prefer: "resolution=merge-duplicates" },
        body: JSON.stringify({
          email: user.email,
          password_hash: user.passwordHash,
          role: user.role,
          tenant,
          created_at: new Date(user.createdAt).toISOString(),
        }),
      });
      return;
    }

    const disk = await readDisk();
    await writeDisk({
      ...disk,
      users: {
        ...(disk.users || {}),
        [user.email]: { ...user, tenant },
      },
    });
  });
}

export async function deleteManagedUser(email: string): Promise<void> {
  return enqueueLocked(async () => {
    const supa = getSupabaseConfig();
    if (supa) {
      await supabaseFetch(
        supa,
        `kd_users?email=eq.${encodeURIComponent(email)}`,
        { method: "DELETE" },
      );
      return;
    }

    const disk = await readDisk();
    const users = { ...(disk.users || {}) };
    delete users[email];
    await writeDisk({ ...disk, users });
  });
}

function mapAccountRow(row: Record<string, unknown>): AccountRecord {
  const tenant = String(row.tenant || "");
  return {
    tenant,
    email: String(row.email || tenant),
    name: row.name ? String(row.name) : undefined,
    picture: row.picture ? String(row.picture) : undefined,
    createdAt: row.created_at ? Date.parse(String(row.created_at)) : Date.now(),
    trialEndsAt: row.trial_ends_at
      ? Date.parse(String(row.trial_ends_at))
      : Date.now(),
    blocked: row.blocked ? 1 : 0,
    lastLoginAt: row.last_login_at
      ? Date.parse(String(row.last_login_at))
      : undefined,
  };
}

export async function loadAccount(
  tenantInput: string,
): Promise<AccountRecord | null> {
  const tenant = normalizeTenant(tenantInput);
  const supa = getSupabaseConfig();
  if (supa) {
    const rows = await supabaseFetch<Array<Record<string, unknown>>>(
      supa,
      `kd_accounts?tenant=eq.${encodeURIComponent(tenant)}&limit=1`,
    );
    const row = rows?.[0];
    return row ? mapAccountRow(row) : null;
  }

  const disk = await readDisk();
  return disk.accounts?.[tenant] ?? null;
}

export async function listAccounts(): Promise<AccountRecord[]> {
  const supa = getSupabaseConfig();
  if (supa) {
    const rows = await supabaseFetch<Array<Record<string, unknown>>>(
      supa,
      "kd_accounts?select=*&order=created_at.asc",
    );
    return (rows || []).map(mapAccountRow);
  }

  const disk = await readDisk();
  return Object.values(disk.accounts || {}).sort(
    (a, b) => a.createdAt - b.createdAt,
  );
}

export async function saveAccount(record: AccountRecord): Promise<void> {
  const tenant = normalizeTenant(record.tenant);
  return enqueueLocked(async () => {
    const supa = getSupabaseConfig();
    if (supa) {
      await supabaseFetch(supa, "kd_accounts", {
        method: "POST",
        headers: { Prefer: "resolution=merge-duplicates" },
        body: JSON.stringify({
          tenant,
          email: record.email,
          name: record.name || null,
          picture: record.picture || null,
          created_at: new Date(record.createdAt).toISOString(),
          trial_ends_at: new Date(record.trialEndsAt).toISOString(),
          blocked: Boolean(record.blocked),
          last_login_at: record.lastLoginAt
            ? new Date(record.lastLoginAt).toISOString()
            : null,
        }),
      });
      return;
    }

    const disk = await readDisk();
    await writeDisk({
      ...disk,
      accounts: { ...(disk.accounts || {}), [tenant]: { ...record, tenant } },
    });
  });
}

const MAX_AUTH_EVENTS = 2000;

export async function recordAuthEvent(input: {
  email: string;
  tenant?: string;
  type: AuthEvent["type"];
  provider?: AuthEvent["provider"];
  userAgent?: string;
}): Promise<void> {
  const event: AuthEvent = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    email: String(input.email || "").toLowerCase(),
    tenant: normalizeTenant(input.tenant ?? input.email),
    type: input.type,
    provider: input.provider ?? "password",
    at: Date.now(),
    userAgent: input.userAgent,
  };

  return enqueueLocked(async () => {
    const supa = getSupabaseConfig();
    if (supa) {
      await supabaseFetch(supa, "kd_auth_events", {
        method: "POST",
        body: JSON.stringify({
          id: event.id,
          email: event.email,
          tenant: event.tenant,
          type: event.type,
          provider: event.provider,
          user_agent: event.userAgent || null,
          at: new Date(event.at).toISOString(),
        }),
      });
      return;
    }

    const disk = await readDisk();
    const events = [...(disk.authEvents || []), event].slice(-MAX_AUTH_EVENTS);
    await writeDisk({ ...disk, authEvents: events });
  });
}

export async function listAuthEvents(limit = 100): Promise<AuthEvent[]> {
  const capped = Math.max(1, Math.min(limit, 500));
  const supa = getSupabaseConfig();
  if (supa) {
    const rows = await supabaseFetch<Array<Record<string, unknown>>>(
      supa,
      `kd_auth_events?select=*&order=at.desc&limit=${capped}`,
    );
    return (rows || []).map((r) => ({
      id: String(r.id),
      email: String(r.email || ""),
      tenant: String(r.tenant || DEFAULT_TENANT),
      type: (r.type === "logout"
        ? "logout"
        : r.type === "signup"
          ? "signup"
          : "login") as AuthEvent["type"],
      provider: r.provider === "google" ? "google" : "password",
      at: r.at ? Date.parse(String(r.at)) : Date.now(),
      userAgent: r.user_agent ? String(r.user_agent) : undefined,
    }));
  }

  const disk = await readDisk();
  return [...(disk.authEvents || [])]
    .sort((a, b) => b.at - a.at)
    .slice(0, capped);
}

const MAX_USAGE_EVENTS = 5000;

export async function recordUsageEvent(input: {
  tenant?: string;
  email: string;
  type: UsageEvent["type"];
  target: string;
}): Promise<void> {
  const event: UsageEvent = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    tenant: normalizeTenant(input.tenant),
    email: String(input.email || "").toLowerCase(),
    type: input.type,
    target: String(input.target || "").slice(0, 140),
    at: Date.now(),
  };

  return enqueueLocked(async () => {
    const supa = getSupabaseConfig();
    if (supa) {
      await supabaseFetch(supa, "kd_usage_events", {
        method: "POST",
        body: JSON.stringify({
          id: event.id,
          tenant: event.tenant,
          email: event.email,
          type: event.type,
          target: event.target,
          at: new Date(event.at).toISOString(),
        }),
      });
      return;
    }

    const disk = await readDisk();
    const events = [...(disk.usageEvents || []), event].slice(-MAX_USAGE_EVENTS);
    await writeDisk({ ...disk, usageEvents: events });
  });
}

export async function listUsageEvents(limit = 2000): Promise<UsageEvent[]> {
  const capped = Math.max(1, Math.min(limit, MAX_USAGE_EVENTS));
  const supa = getSupabaseConfig();
  if (supa) {
    const rows = await supabaseFetch<Array<Record<string, unknown>>>(
      supa,
      `kd_usage_events?select=*&order=at.desc&limit=${capped}`,
    );
    return (rows || []).map((r) => ({
      id: String(r.id),
      tenant: String(r.tenant || DEFAULT_TENANT),
      email: String(r.email || ""),
      type: r.type === "link" ? "link" : "tab",
      target: String(r.target || ""),
      at: r.at ? Date.parse(String(r.at)) : Date.now(),
    }));
  }

  const disk = await readDisk();
  return [...(disk.usageEvents || [])]
    .sort((a, b) => b.at - a.at)
    .slice(0, capped);
}
