import { NextResponse } from "next/server";
import { buildSchedule } from "@/lib/koaladash/schedule-engine";
import { getServerSession } from "@/lib/server/auth";
import { tenantLockResponse } from "@/lib/server/access";
import { syncGmail } from "@/lib/server/gmail-sync";
import { loadState } from "@/lib/server/store";

export async function POST(request: Request) {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }
  if (session.role !== "admin") {
    return NextResponse.json(
      { error: "Acesso restrito ao administrador." },
      { status: 403 },
    );
  }

  const blocked = await tenantLockResponse(session);
  if (blocked) return blocked;

  try {
    const tenant = session.tenant || "default";
    const body = (await request.json().catch(() => ({}))) as { full?: boolean };
    const res = await syncGmail({ full: Boolean(body.full) }, tenant);
    const state = await loadState(tenant);
    const built = buildSchedule(state.messages, state.recurring, Date.now());

    return NextResponse.json({
      ok: true,
      synced: res.synced,
      gmailConnected: state.gmailConnected,
      gmailEmail: res.email || state.gmailEmail,
      lastSyncAt: state.lastSyncAt,
      lastFullSyncAt: state.lastFullSyncAt,
      lastSyncStatus: state.lastSyncStatus,
      O: built.O,
      EV: built.EV,
      AL: built.AL,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Erro ao sincronizar Gmail.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
