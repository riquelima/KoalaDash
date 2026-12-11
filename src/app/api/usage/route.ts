import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/server/auth";
import { recordUsageEvent } from "@/lib/server/store";

const TYPES = new Set(["tab", "link"]);

export async function POST(request: Request) {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }

  const body = (await request.json().catch(() => ({}))) as {
    type?: string;
    target?: string;
  };
  const type = String(body.type || "");
  const target = String(body.target || "").trim();
  if (!TYPES.has(type) || !target) {
    return NextResponse.json({ error: "Evento inválido." }, { status: 400 });
  }

  await recordUsageEvent({
    tenant: session.tenant,
    email: session.email,
    type: type as "tab" | "link",
    target,
  });
  return NextResponse.json({ ok: true });
}
