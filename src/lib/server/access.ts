import { NextResponse } from "next/server";
import type { AccountRecord, TrialStatus, UserSession } from "@/lib/koaladash/types";
import {
  DEFAULT_TENANT,
  loadAccount,
  normalizeTenant,
  saveAccount,
} from "./store";

export const DAY_MS = 86_400_000;

export const TRIAL_DAYS = Math.max(
  1,
  Number(process.env.TRIAL_DAYS || 7) || 7,
);

/**
 * Trial registry is per Google workspace. The legacy password admin
 * (`default` tenant) is the platform owner and is never locked.
 */
export async function loadOrCreateAccount(
  tenantInput: string,
): Promise<AccountRecord> {
  const tenant = normalizeTenant(tenantInput);
  const existing = await loadAccount(tenant);
  if (existing) return existing;

  const now = Date.now();
  const record: AccountRecord = {
    tenant,
    email: tenant,
    createdAt: now,
    trialEndsAt: now + TRIAL_DAYS * DAY_MS,
    blocked: 0,
    lastLoginAt: now,
  };
  await saveAccount(record);
  return record;
}

export async function getTrialStatus(
  tenantInput?: string,
): Promise<TrialStatus> {
  const tenant = normalizeTenant(tenantInput);
  if (tenant === DEFAULT_TENANT) {
    return {
      locked: false,
      createdAt: 0,
      trialEndsAt: 0,
      daysLeft: 0,
      blocked: false,
    };
  }

  const account = await loadOrCreateAccount(tenant);
  const now = Date.now();
  const blocked = account.blocked === 1;
  const expired = now >= account.trialEndsAt;
  return {
    locked: blocked || expired,
    createdAt: account.createdAt,
    trialEndsAt: account.trialEndsAt,
    daysLeft: Math.max(0, Math.ceil((account.trialEndsAt - now) / DAY_MS)),
    blocked,
  };
}

/** Returns a 403 response when the workspace trial is over, otherwise null. */
export async function tenantLockResponse(
  session: Pick<UserSession, "tenant">,
): Promise<NextResponse | null> {
  const trial = await getTrialStatus(session.tenant);
  if (!trial.locked) return null;

  return NextResponse.json(
    {
      error: "trial_expired",
      locked: true,
      trial,
    },
    { status: 403 },
  );
}
