import crypto from "node:crypto";
import { cookies } from "next/headers";
import type { UserSession } from "@/lib/koaladash/types";
import { DEFAULT_TENANT, loadManagedUsers, normalizeTenant } from "./store";

export const SESSION_COOKIE_NAME = "kd_session";
export const OAUTH_STATE_COOKIE_NAME = "kd_oauth_state";
const SESSION_TTL_MS = 365 * 24 * 60 * 60 * 1000; // 365 days sliding session
const SESSION_RENEW_THRESHOLD_MS = 330 * 24 * 60 * 60 * 1000; // Renew if > 35 days elapsed
const OAUTH_STATE_TTL_MS = 10 * 60 * 1000; // 10 minutes

export type SessionIdentity = {
  email: string;
  role: "admin" | "team";
  tenant?: string;
  provider?: "password" | "google";
};

export type OAuthStateMode = "connect" | "signin";

function getSessionSecret(overrideSecret?: string): string {
  return (
    overrideSecret ||
    process.env.SESSION_SECRET ||
    "dev-only-fallback-change-in-env-local"
  );
}

function safeEqual(a: string, b: string): boolean {
  const hashA = crypto.createHash("sha256").update(a).digest();
  const hashB = crypto.createHash("sha256").update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function signPayload(encodedPayload: string, secret: string): string {
  return crypto
    .createHmac("sha256", secret)
    .update(encodedPayload)
    .digest("base64url");
}

export function createSessionToken(
  identity: SessionIdentity,
  overrideSecret?: string,
  ttlMs: number = SESSION_TTL_MS,
): string {
  const payload: UserSession = {
    email: identity.email,
    role: identity.role,
    tenant: normalizeTenant(identity.tenant ?? identity.email),
    provider: identity.provider ?? "password",
    exp: Date.now() + ttlMs,
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = signPayload(encoded, getSessionSecret(overrideSecret));
  return `${encoded}.${sig}`;
}

export function verifySessionToken(
  token: string | undefined | null,
  overrideSecret?: string,
): UserSession | null {
  if (!token || !token.includes(".")) return null;
  const [encoded, sig] = token.split(".", 2);
  if (!encoded || !sig) return null;

  const expectedSig = signPayload(encoded, getSessionSecret(overrideSecret));
  if (!safeEqual(sig, expectedSig)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8"),
    ) as UserSession;
    if (!parsed || !parsed.email || !parsed.role || typeof parsed.exp !== "number") {
      return null;
    }
    if (Date.now() > parsed.exp) return null;
    return {
      ...parsed,
      tenant: normalizeTenant(parsed.tenant ?? parsed.email),
      provider: parsed.provider === "google" ? "google" : "password",
    };
  } catch {
    return null;
  }
}

export function createOAuthStateToken(
  email: string,
  mode: OAuthStateMode = "connect",
  overrideSecret?: string,
  ttlMs: number = OAUTH_STATE_TTL_MS,
): string {
  const payload = {
    email,
    role: "admin" as const,
    mode,
    nonce: crypto.randomBytes(12).toString("base64url"),
    exp: Date.now() + ttlMs,
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = signPayload(encoded, getSessionSecret(overrideSecret));
  return `${encoded}.${sig}`;
}

export function verifyOAuthStateToken(
  token: string | undefined | null,
  overrideSecret?: string,
): { email: string; role: "admin"; mode: OAuthStateMode } | null {
  if (!token || !token.includes(".")) return null;
  const [encoded, sig] = token.split(".", 2);
  if (!encoded || !sig) return null;

  const expectedSig = signPayload(encoded, getSessionSecret(overrideSecret));
  if (!safeEqual(sig, expectedSig)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8"),
    ) as { email?: string; role?: string; mode?: string; exp?: number };
    if (
      parsed.role !== "admin" ||
      typeof parsed.exp !== "number" ||
      Date.now() > parsed.exp
    ) {
      return null;
    }
    const mode: OAuthStateMode = parsed.mode === "signin" ? "signin" : "connect";
    if (mode === "connect" && !parsed.email) return null;
    return { email: parsed.email || "", role: "admin", mode };
  } catch {
    return null;
  }
}

export interface CredentialEnv {
  ADMIN_EMAIL?: string;
  ADMIN_PASSWORD?: string;
}

export function verifyAdminCredentials(
  emailInput: string,
  secretInput: string,
  env: Record<string, string | undefined> = process.env,
): SessionIdentity | null {
  const normalizedEmail = String(emailInput || "").trim().toLowerCase();
  const secret = String(secretInput || "");
  if (!secret) return null;

  const adminEmail = String(env.ADMIN_EMAIL || "").trim().toLowerCase();
  const adminPassword = String(env.ADMIN_PASSWORD || "");

  if (
    adminEmail &&
    adminPassword &&
    safeEqual(normalizedEmail, adminEmail) &&
    safeEqual(secret, adminPassword)
  ) {
    return {
      email: adminEmail,
      role: "admin",
      tenant: DEFAULT_TENANT,
      provider: "password",
    };
  }

  return null;
}

const PASSWORD_SCHEME = "scrypt";

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(String(password), salt, 64);
  return `${PASSWORD_SCHEME}$${salt.toString("hex")}$${hash.toString("hex")}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [scheme, saltHex, hashHex] = String(stored || "").split("$");
  if (scheme !== PASSWORD_SCHEME || !saltHex || !hashHex) return false;
  const expected = Buffer.from(hashHex, "hex");
  if (expected.length === 0) return false;
  const actual = crypto.scryptSync(
    String(password),
    Buffer.from(saltHex, "hex"),
    expected.length,
  );
  return crypto.timingSafeEqual(actual, expected);
}

export async function authenticateUser(
  emailInput: string,
  passwordInput: string,
): Promise<SessionIdentity | null> {
  const admin = verifyAdminCredentials(emailInput, passwordInput);
  if (admin) return admin;

  const email = String(emailInput || "").trim().toLowerCase();
  const password = String(passwordInput || "");
  if (!email || !password) return null;

  const users = await loadManagedUsers();
  const user = users.find((u) => u.email === email);
  if (!user || !verifyPassword(password, user.passwordHash)) return null;
  // A managed user is admin of their own workspace; inside the platform
  // workspace (`default`) only ADMIN_EMAIL can be admin.
  const tenant = normalizeTenant(user.tenant);
  return {
    email: user.email,
    role: tenant === DEFAULT_TENANT ? "team" : user.role,
    tenant,
    provider: "password",
  };
}

export async function getServerSession(): Promise<UserSession | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE_NAME)?.value;
  const session = verifySessionToken(token);
  if (!session) return null;

  // Google sessions are self-owned workspaces: the signed token is enough.
  if (session.provider === "google") return session;

  const adminEmail = String(process.env.ADMIN_EMAIL || "").trim().toLowerCase();
  if (session.email.toLowerCase() !== adminEmail) {
    const users = await loadManagedUsers();
    const user = users.find((u) => u.email === session.email.toLowerCase());
    if (!user) return null;
    // Inside the platform workspace only ADMIN_EMAIL keeps the admin role;
    // other workspaces trust the role stored for their own admin.
    const tenant = normalizeTenant(user.tenant);
    if (tenant === DEFAULT_TENANT) {
      if (session.role !== "team") return { ...session, role: "team" };
    } else if (session.role !== user.role || session.tenant !== tenant) {
      return { ...session, role: user.role, tenant };
    }
  }

  return session;
}

export async function setSessionCookie(
  identity: SessionIdentity,
  options: { isHttps?: boolean } = {},
): Promise<void> {
  const store = await cookies();
  const token = createSessionToken(identity);
  store.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: options.isHttps ?? false,
    path: "/",
    maxAge: Math.floor(SESSION_TTL_MS / 1000),
  });
}

export async function refreshSessionIfNeeded(
  session: UserSession,
  isHttps: boolean,
): Promise<void> {
  if (session.exp - Date.now() < SESSION_RENEW_THRESHOLD_MS) {
    await setSessionCookie(
      {
        email: session.email,
        role: session.role,
        tenant: session.tenant,
        provider: session.provider,
      },
      { isHttps },
    );
  }
}

export async function clearSessionCookie(): Promise<void> {
  const store = await cookies();
  store.delete(SESSION_COOKIE_NAME);
}
