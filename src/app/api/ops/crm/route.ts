import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/server/auth";
import { tenantLockResponse } from "@/lib/server/access";
import { saveState } from "@/lib/server/store";

export async function POST(request: Request) {
  const session = await getServerSession();
  if (!session || session.role !== "admin") {
    return NextResponse.json({ error: "Acesso restrito ao admin." }, { status: 403 });
  }

  const blocked = await tenantLockResponse(session);
  if (blocked) return blocked;

  const body = (await request.json().catch(() => ({}))) as {
    commissionPct?: number;
  };

  const nextState = await saveState((cur) => {
    const updated = { ...cur };
    if (
      typeof body.commissionPct === "number" &&
      Number.isFinite(body.commissionPct)
    ) {
      updated.commissionPct = Math.max(10, Math.min(90, Math.round(body.commissionPct)));
    }
    return updated;
  }, session.tenant || "default");

  return NextResponse.json({
    ok: true,
    commissionPct: nextState.commissionPct ?? 50,
  });
}
