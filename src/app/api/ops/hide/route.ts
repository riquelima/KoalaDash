import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/server/auth";
import { tenantLockResponse } from "@/lib/server/access";
import { saveState } from "@/lib/server/store";

export async function POST(request: Request) {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }

  const blocked = await tenantLockResponse(session);
  if (blocked) return blocked;

  try {
    const body = (await request.json()) as { key?: string; hide?: boolean };
    const key = String(body.key || "").trim();
    if (!key) {
      return NextResponse.json({ error: "Chave da limpeza obrigatória." }, { status: 400 });
    }

    const updated = await saveState((cur) => {
      const nextHid = { ...cur.hiddenBookings };
      if (body.hide) {
        nextHid[key] = 1;
      } else if (nextHid[key] === 1) {
        delete nextHid[key];
      } else {
        nextHid[key] = -1;
      }
      return { ...cur, hiddenBookings: nextHid };
    }, session.tenant || "default");

    return NextResponse.json({ ok: true, hiddenBookings: updated.hiddenBookings });
  } catch {
    return NextResponse.json({ error: "Erro ao atualizar visibilidade." }, { status: 400 });
  }
}
