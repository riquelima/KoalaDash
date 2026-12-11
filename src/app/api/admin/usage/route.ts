import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/server/auth";
import { DEFAULT_TENANT, listUsageEvents } from "@/lib/server/store";

const DAY_MS = 86_400_000;

interface TargetCount {
  target: string;
  count: number;
  users: number;
}

function toList(map: Map<string, { count: number; users: Set<string> }>): TargetCount[] {
  return [...map.entries()]
    .map(([target, value]) => ({
      target,
      count: value.count,
      users: value.users.size,
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 20);
}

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
  const requested = Number(url.searchParams.get("days") || 7);
  const days = Math.max(1, Math.min(30, Number.isFinite(requested) ? requested : 7));
  const since = Date.now() - days * DAY_MS;

  const events = (await listUsageEvents(5000)).filter((e) => e.at >= since);
  const tabs = new Map<string, { count: number; users: Set<string> }>();
  const links = new Map<string, { count: number; users: Set<string> }>();

  for (const event of events) {
    const map = event.type === "tab" ? tabs : links;
    const entry = map.get(event.target) || { count: 0, users: new Set<string>() };
    entry.count++;
    if (event.email) entry.users.add(event.email);
    map.set(event.target, entry);
  }

  return NextResponse.json({
    days,
    since,
    total: events.length,
    uniqueUsers: new Set(events.map((e) => e.email).filter(Boolean)).size,
    tabs: toList(tabs),
    links: toList(links),
  });
}
