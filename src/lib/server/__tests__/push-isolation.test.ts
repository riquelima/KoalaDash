import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import fs from "node:fs/promises";
import path from "node:path";

// Must run before the store module is imported: it reads DATA_DIR at load.
vi.hoisted(() => {
  process.env.KOALADASH_DATA_DIR = `${process.cwd()}/.data-test-push`;
});

const sendMock = vi.fn().mockResolvedValue(undefined);
vi.mock("web-push", () => ({
  setVapidDetails: vi.fn(),
  sendNotification: (...args: unknown[]) => sendMock(...args),
}));

import { dispatchPushNotifications } from "@/lib/server/push";
import { savePushSubscription } from "@/lib/server/store";
import type { WebPushSubscriptionJSON } from "@/lib/koaladash/types";

const dataDir = path.join(process.cwd(), ".data-test-push");

const sub = (endpoint: string): WebPushSubscriptionJSON => ({
  endpoint,
  expirationTime: null,
  keys: { p256dh: "p", auth: "a" },
});

const payload = { title: "Test", body: "Body", url: "/", tag: "t" };

describe("push dispatch isolation", () => {
  beforeAll(async () => {
    await fs.rm(dataDir, { recursive: true, force: true });
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY = "test-public";
    process.env.VAPID_PRIVATE_KEY = "test-private";
    process.env.VAPID_SUBJECT = "mailto:test@example.com";

    await savePushSubscription({
      endpoint: "https://push.example/a",
      subscription: sub("https://push.example/a"),
      userEmail: "a@x.com",
      userRole: "admin",
      tenant: "a@x.com",
      updatedAt: 1,
    });
    await savePushSubscription({
      endpoint: "https://push.example/b",
      subscription: sub("https://push.example/b"),
      userEmail: "b@x.com",
      userRole: "admin",
      tenant: "b@x.com",
      updatedAt: 1,
    });
  });

  afterAll(async () => {
    await fs.rm(dataDir, { recursive: true, force: true });
    delete process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
    delete process.env.VAPID_PRIVATE_KEY;
    delete process.env.VAPID_SUBJECT;
  });

  it("sends a workspace notification only to that workspace's devices", async () => {
    sendMock.mockClear();
    const res = await dispatchPushNotifications([payload], "a@x.com");

    expect(res.totalTargets).toBe(1);
    expect(sendMock).toHaveBeenCalledTimes(1);
    expect(
      (sendMock.mock.calls[0][0] as WebPushSubscriptionJSON).endpoint,
    ).toBe("https://push.example/a");
  });

  it("reaches every device when the platform admin broadcasts", async () => {
    sendMock.mockClear();
    const res = await dispatchPushNotifications([payload]);

    expect(res.totalTargets).toBe(2);
    expect(sendMock).toHaveBeenCalledTimes(2);
  });
});
