import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  OAUTH_STATE_COOKIE_NAME,
  createOAuthStateToken,
} from "@/lib/server/auth";
import { buildGoogleOAuthUrl } from "@/lib/server/gmail-sync";
import { getRequestOrigin, isHttpsRequest } from "@/lib/server/origin";

/**
 * Public Google entry point: signs in an existing workspace or creates a new
 * one on the first login. The Gmail permission is requested in the same step,
 * so the account arrives already connected to the inbox.
 */
export async function GET(request: Request) {
  const origin = getRequestOrigin(request);

  try {
    const state = createOAuthStateToken("", "signin");
    const cookieStore = await cookies();
    cookieStore.set(OAUTH_STATE_COOKIE_NAME, state, {
      httpOnly: true,
      sameSite: "lax",
      secure: isHttpsRequest(request),
      path: "/",
      maxAge: 600,
    });

    return NextResponse.redirect(buildGoogleOAuthUrl({ origin, state }));
  } catch (err) {
    const msg = err instanceof Error ? err.message : "oauth_config_error";
    return NextResponse.redirect(
      new URL(`/?gmail_error=${encodeURIComponent(msg)}`, origin),
    );
  }
}
