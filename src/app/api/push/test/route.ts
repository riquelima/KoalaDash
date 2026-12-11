import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/server/auth";
import { dispatchPushNotifications } from "@/lib/server/push";
import { emitRealtimeEvent } from "@/lib/server/realtime";

export async function POST() {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }

  const payload = {
    title: "✅ Notificações ativadas",
    body: "Tudo certo! Os alertas da KoalaDash chegam neste aparelho.",
    url: "/?tab=alertas",
    tag: `kd-test-${Date.now()}`,
  };

  const tenant = session.tenant || "default";
  emitRealtimeEvent(tenant, "alert", payload.title);
  const res = await dispatchPushNotifications([payload], tenant);
  return NextResponse.json({ ok: true, ...res });
}
