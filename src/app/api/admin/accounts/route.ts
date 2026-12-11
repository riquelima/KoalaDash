import { NextResponse } from "next/server";
import { DAY_MS, TRIAL_DAYS, getTrialStatus } from "@/lib/server/access";
import { getServerSession } from "@/lib/server/auth";
import {
  DEFAULT_TENANT,
  listAccounts,
  loadAccount,
  normalizeTenant,
  saveAccount,
} from "@/lib/server/store";

async function requirePlatformAdmin(): Promise<boolean> {
  const session = await getServerSession();
  if (!session || session.role !== "admin") return false;
  return (session.tenant || DEFAULT_TENANT) === DEFAULT_TENANT;
}

async function accountsWithStatus() {
  const accounts = await listAccounts();
  return Promise.all(
    accounts.map(async (account) => ({
      ...account,
      trial: await getTrialStatus(account.tenant),
    })),
  );
}

export async function GET() {
  if (!(await requirePlatformAdmin())) {
    return NextResponse.json({ error: "Acesso restrito ao admin." }, { status: 403 });
  }
  return NextResponse.json({ accounts: await accountsWithStatus() });
}

export async function POST(request: Request) {
  if (!(await requirePlatformAdmin())) {
    return NextResponse.json({ error: "Acesso restrito ao admin." }, { status: 403 });
  }

  const body = (await request.json().catch(() => ({}))) as {
    tenant?: string;
    action?: string;
  };
  const tenant = normalizeTenant(body.tenant);
  if (!body.tenant || tenant === DEFAULT_TENANT) {
    return NextResponse.json({ error: "Conta inválida." }, { status: 400 });
  }

  const account = await loadAccount(tenant);
  if (!account) {
    return NextResponse.json({ error: "Conta não encontrada." }, { status: 404 });
  }

  const now = Date.now();
  if (body.action === "release") {
    await saveAccount({
      ...account,
      trialEndsAt: now + TRIAL_DAYS * DAY_MS,
      blocked: 0,
    });
  } else if (body.action === "lock") {
    await saveAccount({ ...account, blocked: 1 });
  } else if (body.action === "unlock") {
    await saveAccount({ ...account, blocked: 0 });
  } else {
    return NextResponse.json({ error: "Ação inválida." }, { status: 400 });
  }

  return NextResponse.json({ ok: true, accounts: await accountsWithStatus() });
}
