import { NextResponse } from "next/server";
import { shouldSkipAutoPoll, syncGmail } from "@/lib/server/gmail-sync";
import {
  listConnectedTenants,
  loadOAuthTokens,
  loadState,
} from "@/lib/server/store";

export async function GET(request: Request) {
  const cronSecret = process.env.CRON_SECRET?.trim();
  if (!cronSecret || request.headers.get("authorization") !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const tenants = await listConnectedTenants();
  if (tenants.length === 0) {
    return NextResponse.json({ ok: true, skipped: "gmail_not_connected" });
  }

  const results: Array<Record<string, unknown>> = [];
  for (const tenant of tenants) {
    const tokens = await loadOAuthTokens(tenant);
    if (!tokens?.refreshToken) {
      results.push({ tenant, skipped: "no_token" });
      continue;
    }

    const state = await loadState(tenant);
    if (shouldSkipAutoPoll(state, Date.now(), tenant)) {
      results.push({ tenant, skipped: "recent_sync" });
      continue;
    }

    try {
      const needsFull = !state.lastFullSyncAt;
      const res = await syncGmail({ full: needsFull }, tenant);
      results.push({ tenant, ok: true, ...res });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "sync_failed";
      results.push({ tenant, ok: false, error: msg });
    }
  }

  const failed = results.some((r) => r.ok === false);
  return NextResponse.json({ ok: !failed, results }, { status: failed ? 500 : 200 });
}
