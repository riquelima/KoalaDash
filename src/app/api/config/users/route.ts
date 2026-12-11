import { NextResponse } from "next/server";
import { hashPassword } from "@/lib/server/auth";
import { getServerSession } from "@/lib/server/auth";
import {
  deleteManagedUser,
  deletePushSubscription,
  loadManagedUsers,
  loadPushSubscriptions,
  saveManagedUser,
} from "@/lib/server/store";
import type { ManagedUserPublic } from "@/lib/koaladash/types";

const EMAIL_RX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function toPublic(users: Awaited<ReturnType<typeof loadManagedUsers>>): ManagedUserPublic[] {
  return users.map((u) => ({ email: u.email, role: u.role, createdAt: u.createdAt }));
}

async function requireAdminTenant(): Promise<string | null> {
  const session = await getServerSession();
  if (!session || session.role !== "admin") return null;
  return session.tenant || "default";
}

export async function GET() {
  const tenant = await requireAdminTenant();
  if (!tenant) {
    return NextResponse.json({ error: "Acesso restrito ao admin." }, { status: 403 });
  }
  return NextResponse.json({ users: toPublic(await loadManagedUsers(tenant)) });
}

export async function POST(request: Request) {
  const tenant = await requireAdminTenant();
  if (!tenant) {
    return NextResponse.json({ error: "Acesso restrito ao admin." }, { status: 403 });
  }

  const body = (await request.json().catch(() => ({}))) as {
    email?: string;
    password?: string;
  };
  const email = String(body.email || "").trim().toLowerCase();
  const password = String(body.password || "");

  if (!EMAIL_RX.test(email)) {
    return NextResponse.json({ error: "Informe um e-mail válido." }, { status: 400 });
  }
  if (password.length < 6) {
    return NextResponse.json(
      { error: "A senha precisa ter pelo menos 6 caracteres." },
      { status: 400 },
    );
  }
  const adminEmail = String(process.env.ADMIN_EMAIL || "").trim().toLowerCase();
  if (email === adminEmail) {
    return NextResponse.json(
      { error: "Esse e-mail já é o administrador principal." },
      { status: 400 },
    );
  }

  const existing = await loadManagedUsers();
  if (existing.some((u) => u.email === email)) {
    return NextResponse.json(
      { error: "Já existe um usuário com esse e-mail." },
      { status: 409 },
    );
  }

  await saveManagedUser({
    email,
    passwordHash: hashPassword(password),
    // Created accounts are team accounts: only the configured ADMIN_EMAIL may
    // access the Gmail integration.
    role: "team",
    tenant,
    createdAt: Date.now(),
  });

  return NextResponse.json({
    ok: true,
    users: toPublic(await loadManagedUsers(tenant)),
  });
}

export async function DELETE(request: Request) {
  const tenant = await requireAdminTenant();
  if (!tenant) {
    return NextResponse.json({ error: "Acesso restrito ao admin." }, { status: 403 });
  }

  const body = (await request.json().catch(() => ({}))) as { email?: string };
  const email = String(body.email || "").trim().toLowerCase();
  const adminEmail = String(process.env.ADMIN_EMAIL || "").trim().toLowerCase();
  if (!email || email === adminEmail) {
    return NextResponse.json(
      { error: "Não é possível remover esse usuário." },
      { status: 400 },
    );
  }

  const tenantUsers = await loadManagedUsers(tenant);
  if (!tenantUsers.some((u) => u.email === email)) {
    return NextResponse.json(
      { error: "Usuário não encontrado neste painel." },
      { status: 404 },
    );
  }

  await deleteManagedUser(email);
  const subs = await loadPushSubscriptions(tenant);
  await Promise.all(
    subs
      .filter((s) => s.userEmail.toLowerCase() === email)
      .map((s) => deletePushSubscription(s.endpoint)),
  );
  return NextResponse.json({
    ok: true,
    users: toPublic(await loadManagedUsers(tenant)),
  });
}
