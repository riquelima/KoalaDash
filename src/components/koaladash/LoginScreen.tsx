"use client";

import React, { useEffect, useState } from "react";
import { Eye, EyeOff, Lock, Mail } from "./fa-icons";
import { BrandMarkIcon, GoogleLogoIcon } from "./BrandLogo";
import { useI18n } from "@/lib/i18n";

interface LoginScreenProps {
  onSuccess: (user: { email: string; role: "admin" | "team" }) => void;
  initialNotice?: string | null;
}

export function LoginScreen({ onSuccess, initialNotice }: LoginScreenProps) {
  const { t } = useI18n();
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(initialNotice || null);

  // Surface OAuth failures instead of silently bouncing back to this screen.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const gmailError = params.get("gmail_error");
    const authError = params.get("auth");
    if (gmailError) {
      setError(t("Erro na conexão Google: {error}", { error: gmailError }));
    } else if (authError) {
      setError(t("Entre como administrador para conectar o Gmail."));
    }
    if (gmailError || authError) {
      window.history.replaceState({}, "", window.location.pathname);
    }
  }, [t]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          password,
        }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        error?: string;
        user?: { email: string; role: "admin" | "team" };
      };
      if (!res.ok || !json.ok) {
        setError(json.error || t("Não foi possível entrar."));
        return;
      }
      onSuccess(json.user || { email: email.trim(), role: "team" });
    } catch {
      setError(t("Erro de conexão. Tente novamente."));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="kd-login-screen h-[100dvh] w-full overflow-y-auto overscroll-y-contain kd-scroll-region relative overflow-x-hidden bg-gradient-to-b from-[#071f19] via-[#0b2921] to-[#103a2f] text-[var(--kd-ink)] px-4 pt-[max(16px,env(safe-area-inset-top))] pb-[max(24px,env(safe-area-inset-bottom))] flex flex-col justify-between">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-80 h-80 rounded-full bg-gradient-to-b from-[#e8a33d]/25 via-[#123d2f]/20 to-transparent blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-12 -right-20 w-64 h-64 rounded-full bg-gradient-to-tr from-[#123d2f]/30 to-transparent blur-3xl"
      />

      <div className="h-4" />

      <main className="relative z-10 w-full max-w-[390px] mx-auto flex flex-col items-center gap-6 my-auto py-6 kd-screen-enter">
        <div className="flex flex-col items-center text-center gap-3">
          <div className="rounded-[22px] p-1.5 bg-gradient-to-b from-[#e8a33d]/25 to-[#17503f]/60 backdrop-blur-2xl border border-[#e8a33d]/35 shadow-[0_14px_36px_rgba(232, 163, 61,0.22),inset_0_1px_0_rgba(255,255,255,0.22)]">
            <BrandMarkIcon className="w-16 h-16 rounded-[18px]" />
          </div>
          <p className="kd-headline text-xl tracking-tight text-[var(--kd-ink)]">
            KoalaDash
          </p>
        </div>

        <section className="w-full kd-glass-card p-6 flex flex-col gap-4">
          <header className="text-center">
            <h1 className="kd-headline text-[22px] leading-7 text-[var(--kd-ink)]">
              {mode === "login" ? "KoalaDash" : t("Criar conta")}
            </h1>
            <p className="kd-body-sm text-[var(--kd-muted)] mt-1">
              {mode === "login"
                ? t("Central ao vivo de agenda, cleaners e pagamentos")
                : t("Entre com o Gmail para conectar seus dados do Booking Koala.")}
            </p>
          </header>

          <a
            href="/api/auth/google/signin"
            className="w-full min-h-[48px] rounded-full bg-white text-[#103a2f] font-bold text-sm flex items-center justify-center gap-2.5 shadow-md kd-press"
          >
            <GoogleLogoIcon className="w-5 h-5" />
            {mode === "login"
              ? t("Continuar com Google")
              : t("Criar conta com Gmail")}
          </a>

          {mode === "login" ? (
            <>
              <div className="flex items-center gap-3" aria-hidden="true">
                <span className="h-px flex-1 bg-[var(--kd-border)]" />
                <span className="kd-label text-[var(--kd-muted)]">
                  {t("ou entre com e-mail e senha")}
                </span>
                <span className="h-px flex-1 bg-[var(--kd-border)]" />
              </div>

              <form onSubmit={handleSubmit} className="flex flex-col gap-4">
                <label
                  htmlFor="login-email"
                  className="w-full flex flex-col gap-1"
                >
                  <span className="kd-label-lg text-[var(--kd-muted)]">{t("E-mail")}</span>
                  <div className="relative flex items-center">
                    <Mail
                      className="w-[18px] h-[18px] text-[#f2bd6b] absolute left-3.5 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="login-email"
                      type="email"
                      autoComplete="email"
                      inputMode="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder={t("seu@email.com")}
                      className="kd-input kd-input-icon"
                    />
                  </div>
                </label>

                <label
                  htmlFor="login-pass"
                  className="w-full flex flex-col gap-1"
                >
                  <span className="kd-label-lg text-[var(--kd-muted)]">{t("Senha")}</span>
                  <div className="relative flex items-center">
                    <Lock
                      className="w-[18px] h-[18px] text-[#f2bd6b] absolute left-3.5 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="login-pass"
                      type={showPassword ? "text" : "password"}
                      autoComplete="current-password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={t("Digite sua senha")}
                      className="kd-input kd-input-icon kd-input-icon-right"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? t("Ocultar senha") : t("Mostrar senha")}
                      aria-pressed={showPassword}
                      className="w-11 h-11 rounded-full flex items-center justify-center text-[var(--kd-muted)] hover:text-[var(--kd-ink)] absolute right-1 kd-press"
                    >
                      {showPassword ? (
                        <EyeOff className="w-[18px] h-[18px]" aria-hidden="true" />
                      ) : (
                        <Eye className="w-[18px] h-[18px]" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </label>

                {error ? (
                  <p
                    role="alert"
                    className="text-sm text-[#ffb4ab] bg-[#93000a]/30 border border-[#ffb4ab]/30 rounded-2xl px-3.5 py-2.5"
                  >
                    {error}
                  </p>
                ) : null}

                <button
                  type="submit"
                  disabled={loading}
                  className="kd-btn-primary w-full min-h-12 text-[14px] disabled:opacity-60"
                >
                  {loading ? t("Entrando…") : t("Entrar")}
                </button>
              </form>

              <p className="kd-body-sm text-[var(--kd-muted)] text-center text-pretty">
                {t("Entre com o e-mail e a senha cadastrados pelo administrador.")}
              </p>

              <button
                type="button"
                onClick={() => {
                  setMode("signup");
                  setError(null);
                }}
                className="kd-label-lg text-[var(--kd-bright)] text-center min-h-[44px]"
              >
                {t("Criar conta")}
              </button>
            </>
          ) : (
            <>
              <p className="kd-body-sm text-[var(--kd-muted)] text-center text-pretty">
                {t("Sua conta é criada com o Gmail. No primeiro acesso você autoriza a leitura dos e-mails do Booking Koala.")}
              </p>
              <button
                type="button"
                onClick={() => {
                  setMode("login");
                  setError(null);
                }}
                className="kd-label-lg text-[var(--kd-bright)] text-center min-h-[44px]"
              >
                {t("Já tenho conta · Entrar")}
              </button>
            </>
          )}
        </section>
      </main>

      <footer className="relative z-10 text-center pt-4">
        <p className="kd-label text-[var(--kd-muted)]">
          {t("KoalaDash · Painel de operações")}
        </p>
      </footer>
    </div>
  );
}
