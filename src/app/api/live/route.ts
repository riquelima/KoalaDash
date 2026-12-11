import { NextResponse } from "next/server";
import { buildSchedule } from "@/lib/koaladash/schedule-engine";
import { getServerSession, refreshSessionIfNeeded } from "@/lib/server/auth";
import { tenantLockResponse } from "@/lib/server/access";
import {
  getGoogleOAuthConfig,
  shouldSkipAutoPoll,
  syncGmail,
} from "@/lib/server/gmail-sync";
import { getRequestOrigin, isHttpsRequest } from "@/lib/server/origin";
import { loadOAuthTokens, loadState } from "@/lib/server/store";

export async function GET(request: Request) {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }

  const blocked = await tenantLockResponse(session);
  if (blocked) return blocked;

  await refreshSessionIfNeeded(session, isHttpsRequest(request));

  const url = new URL(request.url);
  const autoPoll = url.searchParams.get("poll") === "1";
  const tenant = session.tenant || "default";

  let state = await loadState(tenant);
  const tokens = await loadOAuthTokens(tenant);
  const hasGmailToken = Boolean(tokens?.refreshToken);
  const isAdmin = session.role === "admin";

  if (
    autoPoll &&
    isAdmin &&
    hasGmailToken &&
    !shouldSkipAutoPoll(state, Date.now(), tenant)
  ) {
    const needsFull =
      !state.lastFullSyncAt || Date.now() - state.lastFullSyncAt > 30 * 60_000;
    await syncGmail({ full: needsFull }, tenant).catch(() => undefined);
    state = await loadState(tenant);
  }

  const built = buildSchedule(state.messages, state.recurring, Date.now());
  const origin = getRequestOrigin(request);
  const oauth = getGoogleOAuthConfig(origin);
  const storageMode =
    process.env.SUPABASE_URL?.trim() && process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
      ? "supabase"
      : "local";

  return NextResponse.json({
    user: { email: session.email, role: session.role, tenant },
    gmailConnected: hasGmailToken || state.gmailConnected,
    gmailEmail: isAdmin ? tokens?.email || state.gmailEmail : null,
    lastSyncAt: state.lastSyncAt,
    lastFullSyncAt: state.lastFullSyncAt,
    lastSyncStatus: state.lastSyncStatus,
    lastSyncError: isAdmin ? state.lastSyncError : null,
    messageCount: Object.keys(state.messages).length,
    oauthConfigured: oauth.configured,
    oauthRedirectUri: oauth.redirectUri,
    storageMode,
    O: built.O,
    EV: built.EV,
    AL: built.AL,
    LD: built.LD,
    commissionPct: isAdmin ? state.commissionPct ?? 50 : 50,
    teams: state.teams,
    recurring: state.recurring,
    paidManual: state.paidManual,
    hiddenBookings: state.hiddenBookings,
    confirmations: state.confirmations,
  });
}
