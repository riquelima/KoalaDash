import { describe, expect, it } from "vitest";
import {
  createOAuthStateToken,
  createSessionToken,
  hashPassword,
  verifyAdminCredentials,
  verifyOAuthStateToken,
  verifyPassword,
  verifySessionToken,
} from "../auth";
import { extractGmailMessageContent } from "../gmail-mime";
import { buildGoogleOAuthUrl } from "../gmail-sync";

describe("server auth and mime helpers", () => {
  it("creates and verifies HMAC signed session tokens and rejects tampering", () => {
    const token = createSessionToken(
      { email: "admin@koaladash.app", role: "admin" },
      "test-secret-key",
      60_000,
    );
    const verified = verifySessionToken(token, "test-secret-key");
    expect(verified?.email).toBe("admin@koaladash.app");
    expect(verified?.role).toBe("admin");

    const tampered = `${token.slice(0, -4)}xxxx`;
    expect(verifySessionToken(tampered, "test-secret-key")).toBeNull();
    expect(verifySessionToken(token, "wrong-secret")).toBeNull();
  });

  it("verifies configured admin credentials", () => {
    const env = {
      ADMIN_EMAIL: "admin@koaladash.app",
      ADMIN_PASSWORD: "admin123",
    };

    expect(verifyAdminCredentials("admin@koaladash.app", "admin123", env)).toEqual({
      email: "admin@koaladash.app",
      role: "admin",
      tenant: "default",
      provider: "password",
    });
    expect(verifyAdminCredentials("ADMIN@KOALADASH.APP", "admin123", env)).toEqual({
      email: "admin@koaladash.app",
      role: "admin",
      tenant: "default",
      provider: "password",
    });
    expect(verifyAdminCredentials("admin@koaladash.app", "wrong", env)).toBeNull();
    expect(verifyAdminCredentials("outra@pessoa.com", "admin123", env)).toBeNull();
  });

  it("hashes and verifies managed user passwords with scrypt", () => {
    const hash = hashPassword("minha-senha-123");
    expect(hash.startsWith("scrypt$")).toBe(true);
    expect(hash).not.toContain("minha-senha-123");
    expect(verifyPassword("minha-senha-123", hash)).toBe(true);
    expect(verifyPassword("senha-errada", hash)).toBe(false);
    expect(verifyPassword("minha-senha-123", "formato-invalido")).toBe(false);
  });

  it("recursively extracts headers and base64url plain/html bodies from Gmail payload", () => {
    const b64 = (s: string) =>
      Buffer.from(s, "utf8")
        .toString("base64")
        .replace(/\+/g, "-")
        .replace(/\//g, "_")
        .replace(/=+$/g, "");

    const payload = {
      id: "1900abc",
      internalDate: "1796659200000",
      snippet: "Fallback snippet",
      payload: {
        headers: [
          { name: "Subject", value: "Maria Silva has clocked in for booking #3767" },
          { name: "From", value: "contact@koaladash.app" },
        ],
        mimeType: "multipart/alternative",
        parts: [
          {
            mimeType: "text/plain",
            body: { data: b64("Hi KoalaDash, Maria Silva clocked in.") },
          },
          {
            mimeType: "text/html",
            body: { data: b64("<p>Hi KoalaDash</p>") },
          },
        ],
      },
    };

    const parsed = extractGmailMessageContent(payload);
    expect(parsed.subject).toBe("Maria Silva has clocked in for booking #3767");
    expect(parsed.from).toBe("contact@koaladash.app");
    expect(parsed.internalDateMs).toBe(1796659200000);
    expect(parsed.plainBody).toContain("Maria Silva clocked in");
    expect(parsed.htmlBody).toContain("<p>Hi KoalaDash</p>");
  });

  it("builds a Google OAuth offline consent URL requesting gmail.readonly", () => {
    const prevId = process.env.GOOGLE_CLIENT_ID;
    const prevSec = process.env.GOOGLE_CLIENT_SECRET;
    process.env.GOOGLE_CLIENT_ID = "test-client-id";
    process.env.GOOGLE_CLIENT_SECRET = "test-client-secret";
    try {
      const authUrl = new URL(
        buildGoogleOAuthUrl({ origin: "http://localhost:3000", state: "csrf-123" }),
      );
      expect(authUrl.origin).toBe("https://accounts.google.com");
      expect(authUrl.searchParams.get("access_type")).toBe("offline");
      expect(authUrl.searchParams.get("prompt")).toBe("consent");
      expect(authUrl.searchParams.get("scope")).toContain("gmail.readonly");
      expect(authUrl.searchParams.get("redirect_uri")).toBe(
        "http://localhost:3000/api/auth/google/callback",
      );
    } finally {
      process.env.GOOGLE_CLIENT_ID = prevId;
      process.env.GOOGLE_CLIENT_SECRET = prevSec;
    }
  });

  it("creates and verifies signed OAuth state tokens for iOS PWA callback continuity", () => {
    const state = createOAuthStateToken("admin@koaladash.app", "connect", "test-secret-key", 60_000);
    expect(verifyOAuthStateToken(state, "test-secret-key")).toEqual({
      email: "admin@koaladash.app",
      role: "admin",
      mode: "connect",
    });
    expect(verifyOAuthStateToken(`${state.slice(0, -3)}abc`, "test-secret-key")).toBeNull();
    expect(verifyOAuthStateToken(state, "wrong-secret")).toBeNull();

    const expired = createOAuthStateToken("admin@koaladash.app", "connect", "test-secret-key", -10);
    expect(verifyOAuthStateToken(expired, "test-secret-key")).toBeNull();
  });

  it("does not fall back to truncated snippet as plainBody when htmlBody is present", () => {
    const html = "<div>Date</div><div>12/07/2026 09:00 AM</div>";
    const encodedHtml = Buffer.from(html, "utf8")
      .toString("base64")
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/g, "");

    const parsed = extractGmailMessageContent({
      id: "html_only_msg",
      snippet: "Short truncated snippet...",
      payload: {
        mimeType: "text/html",
        headers: [{ name: "Subject", value: "A booking is coming up soon!" }],
        body: { data: encodedHtml },
      },
    });

    expect(parsed.plainBody).toBe("");
    expect(parsed.htmlBody).toBe(html);
  });
});
