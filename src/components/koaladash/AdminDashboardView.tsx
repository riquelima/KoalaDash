"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import type { AuthEvent, TrialStatus } from "@/lib/koaladash/types";
import { etParts, relativeWhen } from "@/lib/koaladash/time";
import { useI18n } from "@/lib/i18n";
import {
  ChevronLeft,
  Lock,
  Megaphone,
  RefreshCw,
  Send,
  Users,
} from "./fa-icons";
import { EmptyCard, GlassHero, HeroStat } from "./MobileUI";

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

interface AdminDashboardViewProps {
  onBack?: () => void;
}

interface UsageSummary {
  total: number;
  uniqueUsers: number;
  tabs: Array<{ target: string; count: number; users: number }>;
  links: Array<{ target: string; count: number; users: number }>;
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

export function AdminDashboardView({ onBack }: AdminDashboardViewProps) {
  const { t, lang } = useI18n();
  const [accounts, setAccounts] = useState<AccountRow[]>([]);
  const [events, setEvents] = useState<AuthEvent[]>([]);
  const [usage, setUsage] = useState<UsageSummary | null>(null);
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
      const [accountsRes, eventsRes, usageRes] = await Promise.all([
        fetch("/api/admin/accounts", { cache: "no-store" }),
        fetch("/api/admin/auth-events?limit=100", { cache: "no-store" }),
        fetch("/api/admin/usage?days=7", { cache: "no-store" }),
      ]);
      if (!accountsRes.ok || !eventsRes.ok || !usageRes.ok) throw new Error("load_failed");
      const accountsJson = (await accountsRes.json()) as { accounts?: AccountRow[] };
      const eventsJson = (await eventsRes.json()) as { events?: AuthEvent[] };
      const usageJson = (await usageRes.json()) as UsageSummary;
      setAccounts(accountsJson.accounts || []);
      setEvents(eventsJson.events || []);
      setUsage(usageJson);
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

  const stats = useMemo(() => {
    const now = Date.now();
    const todayKey = etParts(now).key;
    const logins = events.filter((e) => e.type === "login" || e.type === "signup");
    const todayLogins = logins.filter((e) => etParts(e.at).key === todayKey);
    const todayUsers = new Set(
      [...todayLogins, ...events.filter((e) => e.type === "logout" && etParts(e.at).key === todayKey)].map(
        (e) => e.email,
      ),
    );

    const days: Array<{ key: string; label: string; count: number }> = [];
    for (let i = 6; i >= 0; i--) {
      const key = etParts(now - i * DAY_MS).key;
      const count = logins.filter((e) => etParts(e.at).key === key).length;
      const [m, d, y] = key.split("/");
      days.push({
        key,
        label: new Date(Number(y), Number(m) - 1, Number(d)).toLocaleDateString(
          locale,
          { weekday: "short" },
        ),
        count,
      });
    }

    const active = accounts.filter((a) => !a.trial.locked).length;
    return {
      total: accounts.length,
      active,
      locked: accounts.length - active,
      todayLogins: todayLogins.length,
      todayUsers: todayUsers.size,
      days,
      maxDay: Math.max(1, ...days.map((d) => d.count)),
    };
  }, [accounts, events, locale]);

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

  const tabLabel = (id: string) =>
    id === "agenda"
      ? t("Agenda")
      : id === "alertas"
        ? t("Alertas")
        : id === "pag"
          ? t("Caixa")
          : id === "admin"
            ? t("Admin")
            : id;

  const eventLabel = (event: AuthEvent) =>
    event.type === "logout"
      ? t("saiu do app")
      : event.type === "signup"
        ? t("criou conta")
        : t("entrou");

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
          <h1 className="kd-headline text-[var(--kd-ink)]">{t("Administração")}</h1>
          <div className="w-16" />
        </header>
      ) : null}

      <div className="flex items-end justify-between gap-2">
        <div>
          <h1 className="kd-display text-[var(--kd-ink)]">{t("Painel do proprietário")}</h1>
          <p className="kd-body-sm text-[var(--kd-muted)] mt-0.5">
            {t("Estatísticas de uso do KoalaDash")}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          aria-label={t("Atualizar")}
          className="kd-icon-btn"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
        </button>
      </div>

      <GlassHero>
        <div className="grid grid-cols-3 gap-2">
          <HeroStat label={t("Total")} value={stats.total} />
          <HeroStat label={t("Ativas")} value={stats.active} tone="primary" />
          <HeroStat label={t("Bloqueadas")} value={stats.locked} />
        </div>
        <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[var(--kd-border)]/60">
          <HeroStat label={t("Logins hoje")} value={stats.todayLogins} />
          <HeroStat label={t("Usuários hoje")} value={stats.todayUsers} />
        </div>
      </GlassHero>

      {/* Sign-ins per day */}
      <section className="kd-card p-4 flex flex-col gap-3">
        <h2 className="kd-title">{t("Logins nos últimos 7 dias")}</h2>
        {events.length === 0 && !loading ? (
          <p className="kd-body-sm text-[var(--kd-muted)]">
            {t("Nenhum login registrado ainda.")}
          </p>
        ) : (
          <div className="flex items-end gap-1.5 h-[92px]" role="img" aria-label={t("Logins nos últimos 7 dias")}>
            {stats.days.map((day) => (
              <div key={day.key} className="flex-1 h-full flex flex-col items-center justify-end gap-1">
                <span className="kd-label text-[var(--kd-muted)] tabular-nums leading-none">
                  {day.count || ""}
                </span>
                <div
                  className="w-full rounded-t-md bg-[var(--kd-fill)] transition-[height] duration-300"
                  style={{
                    height: `${Math.max(4, (day.count / stats.maxDay) * 54)}px`,
                    opacity: day.count ? 1 : 0.25,
                  }}
                />
                <span className="kd-label text-[var(--kd-muted)] leading-none">
                  {day.label}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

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

      {/* Link and tab usage */}
      <section className="kd-card p-4 flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="kd-title">{t("Cliques nos últimos 7 dias")}</h2>
          <span className="kd-label text-[var(--kd-muted)] tabular-nums">
            {t("{n} eventos · {users} usuários", {
              n: usage?.total ?? 0,
              users: usage?.uniqueUsers ?? 0,
            })}
          </span>
        </div>

        <div>
          <h3 className="kd-label uppercase tracking-wider text-[var(--kd-muted)] mb-1.5">
            {t("Links clicados")}
          </h3>
          {!usage?.links.length ? (
            <p className="kd-body-sm text-[var(--kd-muted)]">
              {t("Nenhum clique registrado ainda.")}
            </p>
          ) : (
            <div className="flex flex-col gap-1.5">
              {usage.links.map((row) => (
                <div key={row.target} className="flex items-center justify-between gap-2">
                  <span className="kd-body-sm truncate min-w-0">{row.target}</span>
                  <span className="kd-label text-[var(--kd-muted)] tabular-nums whitespace-nowrap flex-none">
                    {t("{n} cliques · {users} usuários", {
                      n: row.count,
                      users: row.users,
                    })}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="pt-2 border-t border-[var(--kd-border)]/60">
          <h3 className="kd-label uppercase tracking-wider text-[var(--kd-muted)] mb-1.5">
            {t("Aberturas por aba")}
          </h3>
          {!usage?.tabs.length ? (
            <p className="kd-body-sm text-[var(--kd-muted)]">
              {t("Nenhum clique registrado ainda.")}
            </p>
          ) : (
            <div className="flex flex-col gap-1.5">
              {usage.tabs.map((row) => (
                <div key={row.target} className="flex items-center justify-between gap-2">
                  <span className="kd-body-sm truncate min-w-0">{tabLabel(row.target)}</span>
                  <span className="kd-label text-[var(--kd-muted)] tabular-nums whitespace-nowrap flex-none">
                    {t("{n} cliques · {users} usuários", {
                      n: row.count,
                      users: row.users,
                    })}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Recent activity */}
      <section className="flex flex-col gap-2">
        <h2 className="kd-label uppercase tracking-wider text-[var(--kd-muted)] px-1">
          {t("Atividade recente")}
        </h2>
        {!events.length ? (
          <EmptyCard>{t("Nenhuma atividade registrada ainda.")}</EmptyCard>
        ) : (
          <div className="kd-card kd-divide overflow-hidden">
            {events.slice(0, 40).map((event) => (
              <div key={event.id} className="kd-row flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="kd-title break-all">{event.email}</p>
                  <p className="kd-body-sm text-[var(--kd-muted)]">
                    {eventLabel(event)} · {event.provider === "google" ? t("via Google") : t("via senha")}
                  </p>
                </div>
                <span className="kd-label text-[var(--kd-muted)] tabular-nums whitespace-nowrap flex-none">
                  {relativeWhen(event.at, Date.now(), {
                    today: t("hoje"),
                    yesterday: t("ontem"),
                  })}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Accounts */}
      <section className="flex flex-col gap-2">
        <h2 className="kd-label uppercase tracking-wider text-[var(--kd-muted)] px-1">
          {t("Usuários do aplicativo")} ({accounts.length})
        </h2>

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
      </section>
    </div>
  );
}
