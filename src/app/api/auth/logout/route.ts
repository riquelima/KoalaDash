import { NextResponse } from "next/server";
import { clearSessionCookie, getServerSession } from "@/lib/server/auth";
import { recordAuthEvent } from "@/lib/server/store";

export async function POST(request: Request) {
  const session = await getServerSession();
  if (session) {
    await recordAuthEvent({
      email: session.email,
      tenant: session.tenant,
      type: "logout",
      provider: session.provider,
      userAgent: request.headers.get("user-agent") || undefined,
    }).catch(() => undefined);
  }

  await clearSessionCookie();
  return NextResponse.json({ ok: true });
}
