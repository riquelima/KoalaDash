"use client";

import React, { useCallback, useEffect, useState } from "react";
import type { TrialStatus } from "@/lib/koaladash/types";
import { useI18n } from "@/lib/i18n";
import { ChevronLeft, Lock, RefreshCw, Users } from "./fa-icons";
import { EmptyCard, GlassHero, ScreenTitle } from "./MobileUI";

interface AccountRow {
  tenant: string;
  email: string;
  createdAt: number;
  trialEndsAt: number;
  blocked?: 0 | 1;
  lastLoginAt?: number;
  trial: TrialStatus;
}

interface AccountsAdminViewProps {
  onBack: () => void;
}

const DAY_MS = 86_400_000;

export function AccountsAdminView({ onBack }: AccountsAdminViewProps) {
  const { t, lang } = useI18n();
  const [accounts, setAccounts] = useState<AccountRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const locale = lang === "pt" ? "pt-BR" : lang === "es" ? "es-ES" : "en-US";
  const fmtDate = (ms: number) =>
    new Date(ms).toLocaleDateString(locale, { month: "short", day: "numeric", year: "numeric" });

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/accounts", { cache: "no-store" });
      if (!res.ok) throw new Error("load_failed");
      const json = (await res.json()) as { accounts?: AccountRow[] };
      setAccounts(json.accounts || []);
    } catch {
      setError(t("Não foi possível carregar as contas."));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function runAction(tenant: string, action: "release" | "lock" | "unlock") {
    setBusy(tenant);
    setError(null);
    try {
      const res = await fetch("/api/admin/accounts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tenant, action }),
      });
      const json = (await res.json()) as { accounts?: AccountRow[]; error?: string };
      if (!res.ok) throw new Error(json.error || "action_failed");
      setAccounts(json.accounts || []);
    } catch {
      setError(t("Não foi possível atualizar a conta."));
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="flex flex-col gap-4 kd-screen-enter">
      <header className="sticky top-0 z-20 -mx-4 px-4 pt-[max(16px,env(safe-area-inset-top))] pb-2 kd-glass-header kd-subpage-header flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="kd-back-pill kd-press"
          aria-label={t("Voltar para Configurações")}
        >
          <ChevronLeft className="w-4 h-4" aria-hidden="true" />
          {t("Ajustes")}
        </button>
        <h1 className="kd-headline text-[var(--kd-ink)]">{t("Contas Gmail")}</h1>
        <div className="w-16" />
      </header>

      <ScreenTitle
        title={t("Contas Gmail")}
        meta={t("{n} contas", { n: accounts.length })}
      />

      <GlassHero>
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="kd-headline text-[var(--kd-ink)]">{t("Período de teste")}</h2>
            <p className="kd-body-sm text-[var(--kd-muted)] mt-0.5">
              {t("Cada login com Google cria um painel isolado com 7 dias de teste.")}
            </p>
          </div>
          <Users className="w-5 h-5 text-[var(--kd-bright)] flex-none" aria-hidden="true" />
        </div>
      </GlassHero>

      {error ? (
        <p role="alert" className="kd-body-sm text-[var(--kd-danger-text)] font-semibold">
          {error}
        </p>
      ) : null}

      {loading ? (
        <div className="kd-card p-6 flex items-center justify-center gap-2 text-[var(--kd-muted)]">
          <RefreshCw className="w-4 h-4 animate-spin" aria-hidden="true" />
          {t("Carregando…")}
        </div>
      ) : !accounts.length ? (
        <EmptyCard>{t("Nenhuma conta Gmail criada ainda.")}</EmptyCard>
      ) : (
        <div className="flex flex-col gap-2.5">
          {accounts.map((account) => {
            const createdDaysAgo = Math.max(
              0,
              Math.floor((Date.now() - account.createdAt) / DAY_MS),
            );
            const locked = account.trial.locked;
            return (
              <article key={account.tenant} className="kd-card p-4 flex flex-col gap-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h2 className="kd-title break-all">{account.email}</h2>
                    <p className="kd-body-sm text-[var(--kd-muted)]">
                      {t("Criada em {date} · {n} dias", {
                        date: fmtDate(account.createdAt),
                        n: createdDaysAgo,
                      })}
                    </p>
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded-full kd-label whitespace-nowrap ${
                      locked
                        ? "bg-[#d93636] text-white"
                        : "bg-[#1f9d5a] text-[#232323]"
                    }`}
                  >
                    {locked
                      ? account.trial.blocked
                        ? t("Bloqueada")
                        : t("Expirada")
                      : t("Ativa · {n} dias", { n: account.trial.daysLeft })}
                  </span>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busy === account.tenant}
                    onClick={() => void runAction(account.tenant, "release")}
                    className="kd-btn-soft min-h-[40px] disabled:opacity-60"
                  >
                    <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                    {t("Liberar +7 dias")}
                  </button>
                  {account.trial.blocked ? (
                    <button
                      type="button"
                      disabled={busy === account.tenant}
                      onClick={() => void runAction(account.tenant, "unlock")}
                      className="min-h-[40px] px-4 rounded-full border border-[#1f9d5a]/45 text-[var(--kd-success-text)] kd-label disabled:opacity-60"
                    >
                      {t("Desbloquear")}
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={busy === account.tenant}
                      onClick={() => void runAction(account.tenant, "lock")}
                      className="min-h-[40px] px-4 rounded-full border border-[#d93636]/45 text-[var(--kd-danger-text)] kd-label inline-flex items-center gap-1.5 disabled:opacity-60"
                    >
                      <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                      {t("Bloquear")}
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
