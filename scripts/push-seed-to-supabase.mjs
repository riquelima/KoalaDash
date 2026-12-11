/**
 * Pushes the locally seeded test account into the Supabase project used by
 * production, so the same login also works on the deployed app.
 *
 * Requires SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (environment or
 * .env.local). Run scripts/seed-test-account.mjs first.
 *
 * Usage: node scripts/push-seed-to-supabase.mjs
 */
import fs from "node:fs";
import path from "node:path";

const TEST_EMAIL = "testaccount@koaladash.com";

function readEnvLocal() {
  const file = path.join(process.cwd(), ".env.local");
  const out = {};
  if (!fs.existsSync(file)) return out;
  for (const line of fs.readFileSync(file, "utf8").split("\n")) {
    const match = /^([A-Z0-9_]+)=(.*)$/.exec(line.trim());
    if (match) out[match[1]] = match[2];
  }
  return out;
}

const env = { ...readEnvLocal(), ...process.env };
const url = (env.SUPABASE_URL || "").replace(/\/+$/, "");
const key = env.SUPABASE_SERVICE_ROLE_KEY || "";
if (!url || !key) {
  console.error("Defina SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY.");
  process.exit(1);
}

const dataFile = path.join(process.env.KOALADASH_DATA_DIR || path.join(process.cwd(), ".data"), "koaladash.json");
if (!fs.existsSync(dataFile)) {
  console.error(`Sem ${dataFile}. Rode: node scripts/seed-test-account.mjs`);
  process.exit(1);
}

const disk = JSON.parse(fs.readFileSync(dataFile, "utf8"));
const state = disk.states?.[TEST_EMAIL];
const user = disk.users?.[TEST_EMAIL];
const account = disk.accounts?.[TEST_EMAIL];
if (!state || !user || !account) {
  console.error("A conta de teste não está no .data. Rode o seed primeiro.");
  process.exit(1);
}

async function upsert(table, rows) {
  const res = await fetch(`${url}/rest/v1/${table}`, {
    method: "POST",
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      Prefer: "resolution=merge-duplicates",
    },
    body: JSON.stringify(rows),
  });
  if (!res.ok) {
    throw new Error(`${table}: HTTP ${res.status} ${await res.text()}`);
  }
  console.log(`ok: ${table}`);
}

const iso = (ms) => new Date(ms).toISOString();

await upsert("kd_state", [
  {
    id: TEST_EMAIL,
    gmail_connected: state.gmailConnected,
    gmail_email: state.gmailEmail,
    last_sync_at: state.lastSyncAt ? iso(state.lastSyncAt) : null,
    last_full_sync_at: state.lastFullSyncAt ? iso(state.lastFullSyncAt) : null,
    last_sync_status: state.lastSyncStatus,
    last_sync_error: state.lastSyncError,
    messages: state.messages,
    teams: state.teams,
    recurring: state.recurring,
    paid_manual: state.paidManual,
    hidden_bookings: state.hiddenBookings,
    confirmations: state.confirmations,
    commission_pct: state.commissionPct ?? 50,
    updated_at: iso(Date.now()),
  },
]);

await upsert("kd_users", [
  {
    email: user.email,
    password_hash: user.passwordHash,
    role: user.role,
    tenant: user.tenant,
    created_at: iso(user.createdAt),
  },
]);

await upsert("kd_accounts", [
  {
    tenant: account.tenant,
    email: account.email,
    name: account.name || null,
    picture: account.picture || null,
    created_at: iso(account.createdAt),
    trial_ends_at: iso(account.trialEndsAt),
    blocked: Boolean(account.blocked),
    last_login_at: account.lastLoginAt ? iso(account.lastLoginAt) : null,
  },
]);

console.log(`Conta de teste enviada para ${url}.`);
