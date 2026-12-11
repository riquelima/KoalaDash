import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/server/auth";
import { DEFAULT_TENANT, listAuthEvents } from "@/lib/server/store";

export async function GET(request: Request) {
  const session = await getServerSession();
  if (
    !session ||
    session.role !== "admin" ||
    (session.tenant || DEFAULT_TENANT) !== DEFAULT_TENANT
  ) {
    return NextResponse.json({ error: "Acesso restrito ao admin." }, { status: 403 });
  }

  const url = new URL(request.url);
  const limit = Number(url.searchParams.get("limit") || 100);
  const events = await listAuthEvents(Number.isFinite(limit) ? limit : 100);
  return NextResponse.json({ events });
}
