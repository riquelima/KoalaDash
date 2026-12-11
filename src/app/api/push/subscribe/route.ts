import { NextResponse } from "next/server";
import type { WebPushSubscriptionJSON } from "@/lib/koaladash/types";
import { getServerSession } from "@/lib/server/auth";
import { tenantLockResponse } from "@/lib/server/access";
import { savePushSubscription } from "@/lib/server/store";

export async function POST(request: Request) {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }

  const blocked = await tenantLockResponse(session);
  if (blocked) return blocked;

  try {
    const body = (await request.json()) as {
      subscription?: WebPushSubscriptionJSON;
    };
    const sub = body.subscription;
    if (!sub || !sub.endpoint || !sub.keys?.p256dh || !sub.keys?.auth) {
      return NextResponse.json(
        { error: "Subscription Web Push inválida." },
        { status: 400 },
      );
    }

    await savePushSubscription({
      endpoint: sub.endpoint,
      subscription: sub,
      userEmail: session.email,
      userRole: session.role,
      tenant: session.tenant || "default",
      userAgent: request.headers.get("user-agent") || undefined,
      updatedAt: Date.now(),
    });

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json(
      { error: "Erro ao registrar notificações." },
      { status: 400 },
    );
  }
}
