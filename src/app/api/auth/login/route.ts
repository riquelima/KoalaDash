import { NextResponse } from "next/server";
import { authenticateUser, setSessionCookie } from "@/lib/server/auth";
import { isHttpsRequest } from "@/lib/server/origin";
import { recordAuthEvent } from "@/lib/server/store";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { email?: string; password?: string };
    const identity = await authenticateUser(body.email || "", body.password || "");
    if (!identity) {
      return NextResponse.json(
        { error: "E-mail ou senha inválidos." },
        { status: 401 },
      );
    }

    await recordAuthEvent({
      email: identity.email,
      tenant: identity.tenant,
      type: "login",
      provider: identity.provider,
      userAgent: request.headers.get("user-agent") || undefined,
    }).catch(() => undefined);

    await setSessionCookie(identity, { isHttps: isHttpsRequest(request) });
    return NextResponse.json({ ok: true, user: identity });
  } catch {
    return NextResponse.json({ error: "Requisição inválida." }, { status: 400 });
  }
}
