"use client";

import React, { useCallback, useEffect, useState } from "react";
import type { TrialStatus } from "@/lib/koaladash/types";
import { useI18n } from "@/lib/i18n";
import {
  ChevronLeft,
  Lock,
  Megaphone,
  RefreshCw,
  Send,
  Users,
} from "./fa-icons";
import { EmptyCard, GlassHero, HeroStat, ScreenTitle } from "./MobileUI";

interface AccountRow {
  tenant: string;
  email: string;
  name?: string;
  picture?: string;
  createdAt: number;
  trialEndsAt: number;
  blocked?: 0 | 1;
  lastLoginAt?: number;
  trial: TrialStatus;
}

interface AccountsAdminViewProps {
  onBack?: () => void;
}

const DAY_MS = 86_400_000;

function AccountAvatar({ account }: { account: AccountRow }) {
  const label = (account.name || account.email || "?").trim();
  const initials = label
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();

  if (account.picture) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={account.picture}
        alt=""
        referrerPolicy="no-referrer"
        className="w-11 h-11 rounded-full object-cover border border-[var(--kd-border)] flex-none"
      />
    );
  }

  return (
    <span className="w-11 h-11 rounded-full bg-[var(--kd-surface-high)] text-[var(--kd-bright)] kd-label flex items-center justify-center flex-none">
      {initials || "?"}
    </span>
  );
}

export function AccountsAdminView({ onBack }: AccountsAdminViewProps) {
  const { t, lang } = useI18n();
  const [accounts, setAccounts] = useState<AccountRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [broadcastFeedback, setBroadcastFeedback] = useState<string | null>(null);
  const [broadcastError, setBroadcastError] = useState(false);

  const locale = lang === "pt" ? "pt-BR" : lang === "es" ? "es-ES" : "en-US";
  const fmtDate = (ms: number) =>
    new Date(ms).toLocaleDateString(locale, {
      month: "short",
      day: "numeric",
      year: "numeric",
    });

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

  async function sendBroadcast() {
    const text = message.trim();
    if (!text || sending) return;
    setSending(true);
    setBroadcastFeedback(null);
    setBroadcastError(false);
    try {
      const res = await fetch("/api/push/broadcast", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: "",
          message: text,
          audience: "all",
          scope: "platform",
        }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        error?: string;
        sent?: number;
        tenants?: number;
      };
      if (!res.ok || !json.ok) {
        throw new Error(json.error || "broadcast_failed");
      }
      setMessage("");
      setBroadcastFeedback(
        t("Aviso enviado para {n} aparelho(s) em {tenants} conta(s).", {
          n: json.sent || 0,
          tenants: json.tenants || 0,
        }),
      );
    } catch (err) {
      setBroadcastError(true);
      setBroadcastFeedback(
        err instanceof Error ? err.message : t("Não foi possível enviar o aviso."),
      );
    } finally {
      setSending(false);
    }
  }

  const activeCount = accounts.filter((a) => !a.trial.locked).length;
  const lockedCount = accounts.length - activeCount;

  return (
    <div className="flex flex-col gap-4">
      {onBack ? (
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
      ) : null}

      <ScreenTitle
        title={t("Administração")}
        meta={t("{n} contas", { n: accounts.length })}
      />

      <GlassHero>
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="kd-headline text-[var(--kd-ink)]">{t("Usuários do aplicativo")}</h2>
            <p className="kd-body-sm text-[var(--kd-muted)] mt-0.5">
              {t("Contas que entraram com o Google, com os dados do perfil.")}
            </p>
          </div>
          <Users className="w-5 h-5 text-[var(--kd-bright)] flex-none" aria-hidden="true" />
        </div>
        <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[var(--kd-border)]/60">
          <HeroStat label={t("Total")} value={accounts.length} />
          <HeroStat label={t("Ativas")} value={activeCount} tone="primary" />
          <HeroStat label={t("Bloqueadas")} value={lockedCount} />
        </div>
      </GlassHero>

      {/* Notify every logged user */}
      <section className="kd-card p-4 flex flex-col gap-2.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="kd-title">{t("Enviar aviso para todos")}</h2>
          <Megaphone className="w-4 h-4 text-[var(--kd-bright)]" aria-hidden="true" />
        </div>
        <p className="kd-body-sm text-[var(--kd-muted)]">
          {t("O aviso aparece nos Alertas e vai por push para todos os aparelhos inscritos de todas as contas.")}
        </p>
        <input
          type="text"
          maxLength={300}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") void sendBroadcast();
          }}
          placeholder={t("Escreva a notificação para todos os usuários…")}
          className="kd-input"
        />
        <button
          type="button"
          disabled={sending || !message.trim()}
          onClick={() => void sendBroadcast()}
          className="kd-btn-primary min-h-[44px] disabled:opacity-50"
        >
          <Send className="w-3.5 h-3.5" aria-hidden="true" />
          {sending ? t("Enviando…") : t("Enviar para todos")}
        </button>
        {broadcastFeedback ? (
          <p
            className={`kd-body-sm ${
              broadcastError
                ? "text-[var(--kd-danger-text)]"
                : "text-[var(--kd-success-text)]"
            }`}
          >
            {broadcastFeedback}
          </p>
        ) : null}
      </section>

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
                <div className="flex items-start gap-3">
                  <AccountAvatar account={account} />
                  <div className="min-w-0 flex-1">
                    <h2 className="kd-title break-words">
                      {account.name || account.email}
                    </h2>
                    <p className="kd-body-sm text-[var(--kd-muted)] break-all">
                      {account.email}
                    </p>
                    <p className="kd-label text-[var(--kd-muted)] mt-0.5">
                      {t("Criada em {date} · {n} dias", {
                        date: fmtDate(account.createdAt),
                        n: createdDaysAgo,
                      })}
                      {account.lastLoginAt
                        ? ` · ${t("último acesso {date}", { date: fmtDate(account.lastLoginAt) })}`
                        : ""}
                    </p>
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded-full kd-label whitespace-nowrap ${
                      locked ? "bg-[#d93636] text-white" : "bg-[#1f9d5a] text-[#232323]"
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
