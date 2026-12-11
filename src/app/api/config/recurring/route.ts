import { NextResponse } from "next/server";
import type { RecurringRule } from "@/lib/koaladash/types";
import { getServerSession } from "@/lib/server/auth";
import { tenantLockResponse } from "@/lib/server/access";
import { saveState } from "@/lib/server/store";

export async function POST(request: Request) {
  const session = await getServerSession();
  if (!session || session.role !== "admin") {
    return NextResponse.json({ error: "Acesso restrito ao administrador." }, { status: 403 });
  }

  const blocked = await tenantLockResponse(session);
  if (blocked) return blocked;

  try {
    const body = (await request.json()) as { items?: RecurringRule[] };
    const items = (body.items || [])
      .filter(
        (r) =>
          r &&
          typeof r.cu === "string" &&
          r.cu.trim() &&
          typeof r.wd === "number" &&
          r.wd >= 0 &&
          r.wd <= 6 &&
          typeof r.st === "number" &&
          r.st >= 0 &&
          r.st < 1440,
      )
      .map((r) => ({
        id: r.id || `rec-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        cu: r.cu.trim(),
        wd: r.wd,
        st: r.st,
        en: r.en ?? null,
        pr: r.pr?.trim() || undefined,
        ad: r.ad?.trim() || undefined,
        sv: r.sv?.trim() || undefined,
      }));

    const updated = await saveState(
      (cur) => ({ ...cur, recurring: items }),
      session.tenant || "default",
    );
    return NextResponse.json({ ok: true, recurring: updated.recurring });
  } catch {
    return NextResponse.json({ error: "Erro ao salvar recorrentes." }, { status: 400 });
  }
}
