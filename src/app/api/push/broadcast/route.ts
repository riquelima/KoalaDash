import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { withAnnouncementIcon } from "@/lib/koaladash/notification-copy";
import type { ParsedMessage } from "@/lib/koaladash/types";
import { tenantLockResponse } from "@/lib/server/access";
import { getServerSession } from "@/lib/server/auth";
import { dispatchPushNotifications } from "@/lib/server/push";
import { emitRealtimeEvent } from "@/lib/server/realtime";
import { DEFAULT_TENANT, listTenants, saveState } from "@/lib/server/store";
import { sendWhatsAppGroupMessage } from "@/lib/server/uazapi";

export async function POST(request: Request) {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }
  if (session.role !== "admin") {
    return NextResponse.json(
      { error: "Apenas o administrador pode enviar comunicados." },
      { status: 403 },
    );
  }

  const blocked = await tenantLockResponse(session);
  if (blocked) return blocked;

  const tenant = session.tenant || DEFAULT_TENANT;

  try {
    const body = (await request.json()) as {
      title?: string;
      message?: string;
      audience?: "team" | "all";
      scope?: "tenant" | "platform";
    };

    const scope = body.scope === "platform" ? "platform" : "tenant";
    const isPlatformAdmin =
      session.role === "admin" && tenant === DEFAULT_TENANT;
    if (scope === "platform" && !isPlatformAdmin) {
      return NextResponse.json(
        { error: "Apenas o administrador principal pode avisar todas as contas." },
        { status: 403 },
      );
    }

    const message = String(body.message || "").trim().slice(0, 300);
    if (!message) {
      return NextResponse.json(
        { error: "Digite a mensagem da notificação antes de enviar." },
        { status: 400 },
      );
    }

    const title =
      String(body.title || "").trim().slice(0, 80) || "Aviso da KoalaDash";
    const pushTitle = withAnnouncementIcon(title);
    const audience = body.audience === "team" ? "team" : "all";
    const now = Date.now();
    const noticeId = `notice-${now}-${crypto.randomBytes(3).toString("hex")}`;

    const noticeMsg: ParsedMessage = {
      id: noticeId,
      t: now,
      k: "notice",
      s: title,
      cu: title,
      d: message,
      who: session.email,
    };

    if (scope === "platform") {
      const tenants = Array.from(
        new Set([DEFAULT_TENANT, ...(await listTenants())]),
      );
      await Promise.all(
        tenants.map(async (target) => {
          await saveState(
            (cur) => ({
              ...cur,
              messages: { ...cur.messages, [noticeId]: noticeMsg },
            }),
            target,
          );
          emitRealtimeEvent(target, "alert", title);
        }),
      );

      // No tenant filter: every subscribed device of every account.
      const pushRes = await dispatchPushNotifications([
        {
          title: pushTitle,
          body: message,
          url: "/?tab=alertas",
          tag: noticeId,
        },
      ]);

      console.info("[push/broadcast] platform dispatched", {
        id: noticeId,
        tenants: tenants.length,
        pushSent: pushRes.sent,
        pushFailed: pushRes.failed,
      });

      return NextResponse.json({
        ok: true,
        id: noticeId,
        scope,
        tenants: tenants.length,
        ...pushRes,
      });
    }

    await saveState(
      (cur) => ({
        ...cur,
        messages: {
          ...cur.messages,
          [noticeId]: noticeMsg,
        },
      }),
      tenant,
    );

    emitRealtimeEvent(tenant, "alert", title);

    const [pushRes, whatsappRes] = await Promise.all([
      dispatchPushNotifications(
        [
          {
            title: pushTitle,
            body: message,
            url: "/?tab=alertas",
            tag: noticeId,
          },
        ],
        tenant,
      ),
      sendWhatsAppGroupMessage({ title, message }),
    ]);

    console.info("[push/broadcast] dispatched", {
      id: noticeId,
      audience,
      pushSent: pushRes.sent,
      pushFailed: pushRes.failed,
      whatsappConfigured: whatsappRes.configured,
      whatsappOk: whatsappRes.ok,
      whatsappError: whatsappRes.error || null,
    });

    return NextResponse.json({
      ok: true,
      id: noticeId,
      audience,
      scope,
      ...pushRes,
      whatsapp: whatsappRes,
    });
  } catch {
    return NextResponse.json(
      { error: "Não foi possível enviar a notificação." },
      { status: 400 },
    );
  }
}
