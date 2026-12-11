"use client";

import React, { useEffect, useState } from "react";
import {
  BellRing,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  LogOut,
  Plus,
  RefreshCw,
  Smartphone,
  Trash2,
  Users,
  X,
} from "./fa-icons";
import type { PushClientCapabilities } from "@/lib/client/push-client";
import { useSwipeBack } from "@/lib/client/use-swipe-back";
import { formatTime, relativeWhen } from "@/lib/koaladash/time";
import type { ManagedUserPublic, RecurringRule } from "@/lib/koaladash/types";
import { GoogleLogoIcon } from "./BrandLogo";
import { FlagIcon } from "./FlagIcon";
import { Moon, Sun } from "./fa-icons";
import { GlassHero, ScreenTitle } from "./MobileUI";
import { LANGUAGES, useI18n } from "@/lib/i18n";

interface SettingsViewProps {
  onBack: () => void;
  backLabel: string;
  userEmail: string;
  role: "admin" | "team";
  gmailConnected: boolean;
  gmailEmail: string | null;
  lastSyncAt: number | null;
  pushCaps: PushClientCapabilities;
  recurring: RecurringRule[];
  onEnablePush: (forceNew?: boolean) => Promise<{ ok: boolean; error?: string }>;
  onTestPush: () => Promise<void>;
  onTriggerFullSync: () => Promise<void>;
  onDisconnectGmail: () => Promise<void>;
  onSaveRecurring: (items: RecurringRule[]) => Promise<void>;
  onOpenAccounts?: () => void;
  onLogout: () => Promise<void>;
}

const WEEKDAY_NAMES = [
  "Domingo",
  "Segunda",
  "Terça",
  "Quarta",
  "Quinta",
  "Sexta",
  "Sábado",
];

const PWA_HINT_DISMISSED_KEY = "kd_pwa_hint_dismissed";

export function SettingsView({
  onBack,
  backLabel,
  userEmail,
  role,
  gmailConnected,
  gmailEmail,
  lastSyncAt,
  pushCaps,
  recurring,
  onEnablePush,
  onTestPush,
  onTriggerFullSync,
  onDisconnectGmail,
  onSaveRecurring,
  onOpenAccounts,
  onLogout,
}: SettingsViewProps) {
  const isAdmin = role === "admin";
  const { lang, setLang, t } = useI18n();
  const [view, setView] = useState<"main" | "users">("main");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [feedbackIsError, setFeedbackIsError] = useState(false);

  const [newCustomer, setNewCustomer] = useState("");
  const [newWd, setNewWd] = useState(1);
  const [newTime, setNewTime] = useState("09:00");
  const [pwaHintDismissed, setPwaHintDismissed] = useState(false);
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  useSwipeBack(() => setView("main"), { enabled: view === "users" });

  const [managedUsers, setManagedUsers] = useState<ManagedUserPublic[]>([]);
  const [usersBusy, setUsersBusy] = useState(false);
  const [usersFeedback, setUsersFeedback] = useState<string | null>(null);
  const [usersFeedbackError, setUsersFeedbackError] = useState(false);
  const [newUserEmail, setNewUserEmail] = useState("");
  const [newUserPassword, setNewUserPassword] = useState("");

  useEffect(() => {
    try {
      if (window.localStorage.getItem(PWA_HINT_DISMISSED_KEY) === "1") {
        setPwaHintDismissed(true);
      }
    } catch {
      // Ignore storage restrictions.
    }
    setTheme(document.documentElement.dataset.theme === "light" ? "light" : "dark");
  }, []);

  function applyTheme(next: "dark" | "light") {
    setTheme(next);
    if (next === "light") {
      document.documentElement.dataset.theme = "light";
    } else {
      delete document.documentElement.dataset.theme;
    }
    try {
      window.localStorage.setItem("kd_theme", next);
    } catch {
      // Ignore storage restrictions.
    }
  }

  useEffect(() => {
    if (view === "users" && isAdmin) {
      void loadUsers();
    }
    document.querySelector("main")?.scrollTo({ top: 0 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, isAdmin]);

  async function loadUsers() {
    try {
      const res = await fetch("/api/config/users", { cache: "no-store" });
      if (!res.ok) return;
      const json = (await res.json()) as { users?: ManagedUserPublic[] };
      setManagedUsers(json.users || []);
    } catch {
      // Keep the last known list.
    }
  }

  async function handleCreateUser(e: React.FormEvent) {
    e.preventDefault();
    setUsersBusy(true);
    setUsersFeedback(null);
    try {
      const res = await fetch("/api/config/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: newUserEmail.trim(),
          password: newUserPassword,
        }),
      });
      const json = (await res.json()) as { error?: string; users?: ManagedUserPublic[] };
      if (!res.ok) {
        setUsersFeedbackError(true);
        setUsersFeedback(json.error || t("Não foi possível criar o usuário."));
        return;
      }
      setManagedUsers(json.users || []);
      setNewUserEmail("");
      setNewUserPassword("");
      setUsersFeedbackError(false);
      setUsersFeedback(t("Acesso criado com sucesso."));
    } catch {
      setUsersFeedbackError(true);
      setUsersFeedback(t("Erro de conexão."));
    } finally {
      setUsersBusy(false);
    }
  }

  async function handleDeleteUser(email: string) {
    if (!window.confirm(t("Remover o acesso de {email}?", { email }))) return;
    setUsersBusy(true);
    setUsersFeedback(null);
    try {
      const res = await fetch("/api/config/users", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const json = (await res.json()) as { error?: string; users?: ManagedUserPublic[] };
      if (!res.ok) {
        setUsersFeedbackError(true);
        setUsersFeedback(json.error || t("Não foi possível remover."));
        return;
      }
      setManagedUsers(json.users || []);
      setUsersFeedbackError(false);
      setUsersFeedback(t("Acesso removido."));
    } catch {
      setUsersFeedbackError(true);
      setUsersFeedback(t("Erro de conexão."));
    } finally {
      setUsersBusy(false);
    }
  }

  function dismissPwaHint() {
    setPwaHintDismissed(true);
    try {
      window.localStorage.setItem(PWA_HINT_DISMISSED_KEY, "1");
    } catch {
      // Ignore storage restrictions.
    }
  }

  async function handleAddRecurring() {
    const cu = newCustomer.trim();
    if (!cu) return;
    const [hStr, mStr] = newTime.split(":");
    const st = Number(hStr) * 60 + Number(mStr);
    if (Number.isNaN(st)) return;

    setBusy(true);
    setFeedback(null);
    try {
      const next: RecurringRule[] = [
        ...recurring,
        {
          id: `rec-${Date.now()}`,
          cu,
          wd: newWd,
          st,
          en: Math.min(st + 60, 1439),
        },
      ];
      await onSaveRecurring(next);
      setNewCustomer("");
      setFeedbackIsError(false);
      setFeedback("Recorrente adicionada!");
    } catch (err) {
      setFeedbackIsError(true);
      setFeedback(err instanceof Error ? err.message : "Erro ao salvar.");
    } finally {
      setBusy(false);
    }
  }

  if (view === "users") {
    return (
      <div className="flex flex-col gap-4 kd-screen-enter">
        <header className="sticky top-0 z-20 -mx-4 px-4 pt-[max(16px,env(safe-area-inset-top))] pb-2 kd-glass-header kd-subpage-header flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setView("main")}
            className="kd-back-pill kd-press"
            aria-label={t("Voltar para Configurações")}
          >
            <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            {t("Ajustes")}
          </button>
          <h1 className="kd-headline text-[var(--kd-ink)]">{t("Usuários com Acesso")}</h1>
          <div className="w-16" />
        </header>

        <ScreenTitle title={t("Acessos")} meta={t("{n} ativos", { n: managedUsers.length + 1 })} />

        <GlassHero>
          <div className="flex items-center justify-between gap-2">
            <h2 className="kd-headline text-[var(--kd-ink)]">{t("Novo acesso")}</h2>
            <Users className="w-5 h-5 text-[var(--kd-bright)]" aria-hidden="true" />
          </div>

          <form onSubmit={handleCreateUser} className="flex flex-col gap-3">
            <label className="w-full flex flex-col gap-1">
              <span className="kd-label text-[var(--kd-muted)]">{t("E-mail do usuário")}</span>
              <input
                type="email"
                required
                autoComplete="off"
                placeholder={t("equipe@koaladash.app")}
                value={newUserEmail}
                onChange={(e) => setNewUserEmail(e.target.value)}
                className="kd-input"
              />
            </label>

            <label className="w-full flex flex-col gap-1">
              <span className="kd-label text-[var(--kd-muted)]">
                {t("Senha (mín. 6 caracteres)")}
              </span>
              <input
                type="password"
                required
                minLength={6}
                autoComplete="new-password"
                placeholder={t("Digite uma senha")}
                value={newUserPassword}
                onChange={(e) => setNewUserPassword(e.target.value)}
                className="kd-input"
              />
            </label>

            <div className="grid grid-cols-2 kd-seg" role="group" aria-label="Tipo de conta">
              <button type="button" aria-pressed="true" className="kd-seg-btn">
                {t("Conta da Equipe")}
              </button>
              <button
                type="button"
                aria-pressed="false"
                disabled
                className="kd-seg-btn opacity-45"
                title={t("Somente o administrador principal tem acesso total.")}
              >
                Admin
              </button>
            </div>
            <p className="kd-body-sm text-[var(--kd-muted)] -mt-1">
              {t("Novos acessos entram como conta da equipe. Só o administrador principal conecta o Gmail e vê o financeiro completo.")}
            </p>

            <button
              type="submit"
              disabled={usersBusy || !newUserEmail.trim() || newUserPassword.length < 6}
              className="kd-btn-primary w-full min-h-12 disabled:opacity-50"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              {usersBusy ? t("Criando…") : t("Criar acesso")}
            </button>
          </form>

          {usersFeedback ? (
            <p
              className={`kd-body-sm font-semibold ${
                usersFeedbackError ? "text-[var(--kd-danger-text)]" : "text-[var(--kd-success-text)]"
              }`}
            >
              {usersFeedback}
            </p>
          ) : null}
        </GlassHero>

        <section className="flex flex-col gap-2" aria-label={t("Usuários cadastrados")}>
          <h2 className="kd-label uppercase tracking-wider text-[var(--kd-muted)] px-1">
            {t("Acessos ativos ({n})", { n: managedUsers.length + 1 })}
          </h2>
          <div className="kd-card kd-divide overflow-hidden">
            <div className="kd-row flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="kd-title break-words">{userEmail}</p>
                <p className="kd-body-sm text-[var(--kd-soft)]">{t("Administrador · Acesso total")}</p>
              </div>
              <span className="px-2.5 py-0.5 rounded-full bg-[var(--kd-fill)]/20 border border-[var(--kd-primary)]/40 text-[var(--kd-bright)] kd-label">
                Admin
              </span>
            </div>

            {managedUsers.map((u) => (
              <div key={u.email} className="kd-row flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="kd-title break-words">{u.email}</p>
                  <p className="kd-body-sm text-[var(--kd-muted)]">{t("Conta da Equipe")}</p>
                </div>
                <button
                  type="button"
                  disabled={usersBusy}
                  aria-label={t("Remover {email}", { email: u.email })}
                  onClick={() => void handleDeleteUser(u.email)}
                  className="min-h-[36px] px-3 rounded-full bg-[#d93636] text-white kd-label kd-press disabled:opacity-50"
                >
                  {t("Remover")}
                </button>
              </div>
            ))}
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 kd-screen-enter">
      <header className="sticky top-0 z-20 -mx-4 px-4 pt-[max(16px,env(safe-area-inset-top))] pb-2 kd-glass-header kd-subpage-header flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="kd-back-pill kd-press"
          aria-label={t("Voltar para {label}", { label: backLabel })}
        >
          <ChevronLeft className="w-4 h-4" aria-hidden="true" />
          {backLabel}
        </button>
        <h1 className="kd-headline text-[var(--kd-ink)]">{t("Configurações")}</h1>
        <div className="w-16" />
      </header>

      {/* Admin & Google */}
      {isAdmin ? (
        <section className="kd-card p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h2 className="kd-title text-[var(--kd-ink)]">{t("Admin & Conexão Google")}</h2>
              <p className="kd-body-sm text-[var(--kd-muted)] break-words">
                {gmailEmail || userEmail}
              </p>
              {lastSyncAt ? (
                <p className="kd-label text-[var(--kd-muted)] mt-0.5">
                  {t("Última atualização: {when}", {
                    when: relativeWhen(lastSyncAt, Date.now(), {
                      today: t("hoje"),
                      yesterday: t("ontem"),
                    }),
                  })}
                </p>
              ) : null}
            </div>
            {gmailConnected ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#1f9d5a] text-[#232323] kd-label whitespace-nowrap">
                <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                {t("Conectado")}
              </span>
            ) : (
              <span className="px-2.5 py-0.5 rounded-full bg-[#e2701a] text-[#292929] kd-label whitespace-nowrap">
                {t("Pendente")}
              </span>
            )}
          </div>

          <a
            href="/api/auth/google"
            className="w-full min-h-[48px] rounded-full bg-white text-[var(--kd-ink)] font-bold text-sm flex items-center justify-center gap-2.5 shadow-md kd-press"
          >
            <GoogleLogoIcon className="w-5 h-5" />
            {gmailConnected ? t("Reconectar Google") : t("Conectar Gmail")}
          </a>

          {gmailConnected ? (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  setFeedback(null);
                  setFeedbackIsError(false);
                  try {
                    await onTriggerFullSync();
                    setFeedback(t("Histórico completo sincronizado!"));
                  } catch (e) {
                    setFeedbackIsError(true);
                    setFeedback(e instanceof Error ? e.message : t("Erro ao sincronizar."));
                  } finally {
                    setBusy(false);
                  }
                }}
                className="kd-btn-soft min-h-[44px] disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${busy ? "animate-spin" : ""}`} />
                {t("Sincronizar histórico")}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  try {
                    await onDisconnectGmail();
                    setFeedbackIsError(false);
                    setFeedback(t("Gmail desconectado."));
                  } finally {
                    setBusy(false);
                  }
                }}
                className="min-h-[44px] rounded-full bg-[#d93636]/15 border border-[#d93636]/35 text-[var(--kd-danger-text)] kd-label kd-press disabled:opacity-60"
              >
                {t("Desconectar")}
              </button>
            </div>
          ) : null}
        </section>
      ) : (
        <GlassHero>
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h2 className="kd-headline text-[var(--kd-ink)]">{t("Conta da Equipe")}</h2>
              <p className="kd-body-sm text-[var(--kd-muted)] break-words">{userEmail}</p>
            </div>
            <span className="px-2.5 py-0.5 rounded-full bg-[var(--kd-fill)]/20 border border-[var(--kd-primary)]/40 text-[var(--kd-bright)] kd-label">
              {t("Equipe")}
            </span>
          </div>
          <p className="kd-body-sm text-[var(--kd-muted)]">
            {t("Sua conta vê a agenda e os alertas. O financeiro completo e a conexão Google ficam com o administrador.")}
          </p>
        </GlassHero>
      )}

      {/* Grouped rows */}
      <section className="kd-card kd-divide overflow-hidden">
        <div className="kd-row flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h3 className="kd-title">{t("Tema do aplicativo")}</h3>
            <p className="kd-body-sm text-[var(--kd-muted)]">
              {theme === "light" ? t("Modo claro") : t("Modo escuro")}
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={theme === "light"}
            aria-label={t("Alternar modo claro")}
            onClick={() => applyTheme(theme === "light" ? "dark" : "light")}
            className={`relative w-[64px] h-10 flex-none rounded-full border kd-press transition-colors duration-200 ${
              theme === "light"
                ? "bg-[#e8a33d]/35 border-[#e8a33d]/55"
                : "bg-[#071f19]/70 border-[#2a7159]/60"
            }`}
          >
            <span
              className={`absolute top-1/2 -translate-y-1/2 w-8 h-8 rounded-full flex items-center justify-center transition-[transform,background-color,color] duration-200 ${
                theme === "light"
                  ? "translate-x-[28px] bg-[#e8a33d] text-[#071f19]"
                  : "translate-x-1 bg-[#17503f] text-[#f7d9a8]"
              }`}
            >
              {theme === "light" ? (
                <Sun className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Moon className="w-4 h-4" aria-hidden="true" />
              )}
            </span>
          </button>
        </div>

        <div className="kd-row flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h3 className="kd-title">{t("Notificações em Tempo Real")}</h3>
            <p className="kd-body-sm text-[var(--kd-muted)]">
              {t("Push para cancelamentos e atrasos")}
            </p>
          </div>
          <span
            className={`px-2.5 py-0.5 rounded-full kd-label whitespace-nowrap ${
              pushCaps.permission === "granted"
                ? "bg-[#1f9d5a] text-[#232323]"
                : pushCaps.permission === "denied"
                  ? "bg-[#d93636] text-white"
                  : "bg-[var(--kd-fill)]/20 border border-[var(--kd-primary)]/40 text-[var(--kd-bright)]"
            }`}
          >
            {pushCaps.permission === "granted"
              ? t("Ativadas")
              : pushCaps.permission === "denied"
                ? t("Bloqueadas")
                : pushCaps.isIos && !pushCaps.isStandalone
                  ? t("Instale na Tela")
                  : t("Pendente")}
          </span>
        </div>

        {isAdmin ? (
          <button
            type="button"
            onClick={() => setView("users")}
            className="w-full kd-row flex items-center justify-between gap-3 text-left kd-press"
          >
            <span className="min-w-0">
              <span className="kd-title block">{t("Usuários com Acesso")}</span>
              <span className="kd-body-sm text-[var(--kd-muted)]">
                {userEmail} (Admin)
              </span>
            </span>
            <ChevronRight className="w-5 h-5 text-[var(--kd-soft)] flex-none" aria-hidden="true" />
          </button>
        ) : null}

        {onOpenAccounts ? (
          <button
            type="button"
            onClick={onOpenAccounts}
            className="w-full kd-row flex items-center justify-between gap-3 text-left kd-press"
          >
            <span className="min-w-0">
              <span className="kd-title block">{t("Contas Gmail")}</span>
              <span className="kd-body-sm text-[var(--kd-muted)]">
                {t("Ver contas, dias de teste e bloqueios")}
              </span>
            </span>
            <ChevronRight className="w-5 h-5 text-[var(--kd-soft)] flex-none" aria-hidden="true" />
          </button>
        ) : null}
      </section>

      {/* Interface language */}
      <section className="kd-card p-4 flex flex-col gap-2.5">
        <div>
          <h3 className="kd-title">{t("Idioma do aplicativo")}</h3>
          <p className="kd-body-sm text-[var(--kd-muted)]">
            {t("O padrão é inglês. A escolha vale para este aparelho.")}
          </p>
        </div>
        <div
          className="grid grid-cols-3 kd-seg"
          role="group"
          aria-label={t("Idioma do aplicativo")}
        >
          {LANGUAGES.map((language) => (
            <button
              key={language.id}
              type="button"
              aria-pressed={lang === language.id}
              onClick={() => setLang(language.id)}
              className="kd-seg-btn gap-1.5"
            >
              <FlagIcon code={language.id} className="w-5 h-3.5 rounded-[2px] flex-none" />
              {language.native}
            </button>
          ))}
        </div>
      </section>

      {/* Push controls */}
      <section className="kd-card p-4 flex flex-col gap-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BellRing className="w-4 h-4 text-[var(--kd-bright)]" aria-hidden="true" />
            <h3 className="kd-title">{t("Push neste aparelho")}</h3>
          </div>
        </div>
        <p className="kd-body-sm text-[var(--kd-muted)]">
          {pushCaps.isIos && !pushCaps.isStandalone
            ? t("No iPhone, adicione o app à Tela de Início para habilitar notificações push com a tela bloqueada.")
            : t("Receba push na hora para cancelamentos, atrasos, pagamentos e novos alertas.")}
        </p>
        {pushCaps.supported ? (
          pushCaps.permission !== "granted" ? (
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                setFeedback(null);
                setFeedbackIsError(false);
                try {
                  const r = await onEnablePush();
                  setFeedbackIsError(!r.ok);
                  setFeedback(r.ok ? t("Notificações ativadas!") : r.error || t("Não foi possível ativar."));
                } finally {
                  setBusy(false);
                }
              }}
              className="kd-btn-primary w-full disabled:opacity-60"
            >
              {t("Permitir Notificações")}
            </button>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  setFeedback(null);
                  setFeedbackIsError(false);
                  try {
                    await onTestPush();
                    setFeedback(t("Notificação de teste enviada!"));
                  } finally {
                    setBusy(false);
                  }
                }}
                className="kd-btn-soft min-h-[44px] disabled:opacity-60"
              >
                {t("Testar notificação")}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  setFeedback(null);
                  setFeedbackIsError(false);
                  try {
                    const r = await onEnablePush(true);
                    setFeedbackIsError(!r.ok);
                    setFeedback(
                      r.ok ? t("Push reativado neste aparelho.") : r.error || t("Não foi possível reativar."),
                    );
                  } finally {
                    setBusy(false);
                  }
                }}
                className="kd-btn-soft min-h-[44px] disabled:opacity-60"
              >
                {t("Reativar push")}
              </button>
            </div>
          )
        ) : null}
      </section>

      {/* Fixed recurring bookings */}
      {isAdmin ? (
        <section className="kd-card p-4 flex flex-col gap-2.5">
          <div>
            <h3 className="kd-title">{t("Recorrentes Fixas (Semana)")}</h3>
            <p className="kd-body-sm text-[var(--kd-muted)]">
              {t("Mostra clientes fixos nos próximos dias até chegar o lembrete da véspera.")}
            </p>
          </div>

          <div className="flex flex-col gap-1.5">
            {recurring.map((rule) => (
              <div
                key={rule.id}
                className="flex items-center justify-between gap-2 rounded-[14px] bg-[var(--kd-bg)]/45 border border-[var(--kd-border)] px-3 py-2"
              >
                <div className="min-w-0">
                  <b className="kd-body-sm block break-words">{rule.cu}</b>
                  <span className="kd-label text-[var(--kd-muted)]">
                    {t(WEEKDAY_NAMES[rule.wd])} · {formatTime(rule.st)}
                  </span>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  aria-label={t("Remover {name}", { name: rule.cu })}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      await onSaveRecurring(recurring.filter((r) => r.id !== rule.id));
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="w-11 h-11 rounded-full flex items-center justify-center text-[var(--kd-danger-text)] hover:bg-[#d93636]/10"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>

          <div className="flex flex-col gap-2 pt-1">
            <input
              type="text"
              placeholder={t("Cliente recorrente (ex.: Guadalupe Zamudio)")}
              value={newCustomer}
              onChange={(e) => setNewCustomer(e.target.value)}
              className="kd-input"
            />
            <div className="grid grid-cols-[minmax(0,1fr)_104px] gap-2">
              <select
                value={newWd}
                onChange={(e) => setNewWd(Number(e.target.value))}
                className="kd-input px-2.5 w-full"
              >
                {WEEKDAY_NAMES.map((day, idx) => (
                  <option key={day} value={idx}>
                    {t(day)}
                  </option>
                ))}
              </select>
              <input
                type="time"
                value={newTime}
                onChange={(e) => setNewTime(e.target.value)}
                className="kd-input px-2.5 w-full"
              />
              <button
                type="button"
                disabled={busy || !newCustomer.trim()}
                onClick={() => void handleAddRecurring()}
                className="col-span-2 w-full min-h-[44px] rounded-full bg-[var(--kd-fill)]/15 border border-[var(--kd-primary)]/40 text-[var(--kd-soft)] kd-label inline-flex items-center justify-center gap-1 disabled:opacity-50"
              >
                <Plus className="w-4 h-4" />
                {t("Adicionar recorrente")}
              </button>
            </div>
          </div>
        </section>
      ) : null}

      {/* Install hint */}
      {!pwaHintDismissed ? (
        <section className="relative kd-card p-4 pr-12 flex items-start gap-3">
          <button
            type="button"
            onClick={dismissPwaHint}
            aria-label={t("Descartar aviso de instalação")}
            className="absolute top-0 right-0 w-11 h-11 rounded-full flex items-center justify-center text-[var(--kd-muted)] kd-press"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
          <Smartphone className="w-5 h-5 text-[var(--kd-bright)] flex-none mt-0.5" aria-hidden="true" />
          <div className="kd-body-sm text-[var(--kd-muted)]">
            <b className="text-[var(--kd-ink)] block mb-0.5">{t("Instalar no iPhone como App")}</b>
            {t("No Safari, toque em Compartilhar e escolha Adicionar à Tela de Início para abrir o KoalaDash em tela cheia.")}
          </div>
        </section>
      ) : null}

      {feedback ? (
        <p
          className={`kd-body-sm text-center font-semibold ${
            feedbackIsError ? "text-[var(--kd-danger-text)]" : "text-[var(--kd-success-text)]"
          }`}
        >
          {feedback}
        </p>
      ) : null}

      <button
        type="button"
        onClick={() => void onLogout()}
        className="w-full min-h-[48px] rounded-full bg-[#d93636] text-white kd-label-lg shadow-md inline-flex items-center justify-center gap-2 kd-press"
      >
        <LogOut className="w-4 h-4" aria-hidden="true" />
        {t("Sair da conta")}
      </button>
    </div>
  );
}
