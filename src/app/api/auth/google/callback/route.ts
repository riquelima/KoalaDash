import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  OAUTH_STATE_COOKIE_NAME,
  getServerSession,
  setSessionCookie,
  verifyOAuthStateToken,
} from "@/lib/server/auth";
import {
  connectGoogleAccount,
  exchangeGoogleCode,
  syncGmail,
} from "@/lib/server/gmail-sync";
import { getRequestOrigin, isHttpsRequest } from "@/lib/server/origin";
import { loadOrCreateAccount } from "@/lib/server/access";
import { dispatchPushNotifications } from "@/lib/server/push";
import { emitRealtimeEvent } from "@/lib/server/realtime";
import { DEFAULT_TENANT, loadAccount, normalizeTenant, recordAuthEvent, saveAccount } from "@/lib/server/store";

function isLegacyAdmin(email: string): boolean {
  const adminEmail = String(process.env.ADMIN_EMAIL || "").trim().toLowerCase();
  return Boolean(adminEmail) && email.trim().toLowerCase() === adminEmail;
}

/** Workspace key for a Google identity: the legacy admin keeps the shared one. */
function tenantForEmail(email: string): string {
  return isLegacyAdmin(email) ? DEFAULT_TENANT : normalizeTenant(email);
}

export async function GET(request: Request) {
  const origin = getRequestOrigin(request);
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const oauthError = url.searchParams.get("error");

  if (oauthError) {
    return NextResponse.redirect(
      new URL(`/?gmail_error=${encodeURIComponent(oauthError)}`, origin),
    );
  }

  const cookieStore = await cookies();
  const expectedState = cookieStore.get(OAUTH_STATE_COOKIE_NAME)?.value;
  cookieStore.delete(OAUTH_STATE_COOKIE_NAME);

  if (!code || !state) {
    return NextResponse.redirect(
      new URL("/?gmail_error=invalid_oauth_state", origin),
    );
  }

  // If the OAuth state cookie exists (same browser context), enforce exact match.
  // On iOS PWA standalone, OAuth opens in SafariViewController with isolated cookies,
  // so the HMAC-signed state token safely proves this flow came from a signed session.
  if (expectedState && state !== expectedState) {
    return NextResponse.redirect(
      new URL("/?gmail_error=invalid_oauth_state", origin),
    );
  }

  const session = await getServerSession();
  const signed = verifyOAuthStateToken(state);
  const isSignin = signed?.mode === "signin";
  const isConnect =
    signed?.mode === "connect" && (session?.role === "admin" || !session);

  if (!isSignin && !isConnect) {
    return NextResponse.redirect(
      new URL(session ? "/?gmail_error=invalid_oauth_state" : "/?auth=admin_required", origin),
    );
  }

  try {
    if (isSignin) {
      const record = await exchangeGoogleCode({ code, origin });
      const email = String(record.email || "").trim().toLowerCase();
      if (!email) {
        throw new Error("Não foi possível identificar a conta Google usada no login.");
      }
      const tenant = normalizeTenant(email);
      const existing = await loadAccount(tenant);
      await connectGoogleAccount(record, tenant);
      const account = await loadOrCreateAccount(tenant);
      await saveAccount({
        ...account,
        email,
        name: record.name || account.name,
        picture: record.picture || account.picture,
        lastLoginAt: Date.now(),
      });
      await recordAuthEvent({
        email,
        tenant,
        type: existing ? "login" : "signup",
        provider: "google",
        userAgent: request.headers.get("user-agent") || undefined,
      }).catch(() => undefined);

      // A brand new workspace is worth an instant ping for the owner.
      if (!existing) {
        const signupNotice = {
          title: "New KoalaDash account",
          body: `${email} just created an account.`,
          url: "/?tab=admin",
          tag: `kd-signup-${tenant}`,
        };
        emitRealtimeEvent(DEFAULT_TENANT, "alert", signupNotice.title);
        await dispatchPushNotifications(
          [signupNotice],
          DEFAULT_TENANT,
        ).catch(() => undefined);
      }

      await setSessionCookie(
        { email: tenant, role: "admin", tenant, provider: "google" },
        { isHttps: isHttpsRequest(request) },
      );
      await syncGmail({ full: false }, tenant).catch(() => undefined);
      return NextResponse.redirect(new URL("/?gmail=connected", origin));
    }

    const tenant =
      session?.tenant ||
      (signed?.email ? tenantForEmail(signed.email) : DEFAULT_TENANT);
    const record = await exchangeGoogleCode({ code, origin, tenant });
    await connectGoogleAccount(record, tenant);

    const existingAccount = await loadAccount(tenant);
    if (existingAccount) {
      await saveAccount({
        ...existingAccount,
        name: record.name || existingAccount.name,
        picture: record.picture || existingAccount.picture,
        lastLoginAt: Date.now(),
      });
    }

    if (!session && signed?.email) {
      await setSessionCookie(
        {
          email: signed.email,
          role: "admin",
          tenant,
          provider: tenant === DEFAULT_TENANT ? "password" : "google",
        },
        { isHttps: isHttpsRequest(request) },
      );
    }

    // Quick initial sync (Today + Yesterday) right away so data appears on
    // landing, followed by the full sync triggered by the frontend.
    await syncGmail({ full: false }, tenant).catch(() => undefined);
    return NextResponse.redirect(new URL("/?gmail=connected", origin));
  } catch (err) {
    const msg = err instanceof Error ? err.message : "token_exchange_failed";
    return NextResponse.redirect(
      new URL(`/?gmail_error=${encodeURIComponent(msg)}`, origin),
    );
  }
}
