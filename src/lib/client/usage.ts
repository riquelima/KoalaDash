"use client";

/**
 * Fire-and-forget usage tracking. Analytics failures must never break the app.
 */
export function trackUsage(type: "tab" | "link", target: string): void {
  if (typeof window === "undefined") return;
  try {
    void fetch("/api/usage", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type, target: target.slice(0, 140) }),
      keepalive: true,
    }).catch(() => undefined);
  } catch {
    /* ignore */
  }
}
