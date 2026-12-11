"use client";

import React from "react";
import { whatsAppLink } from "@/lib/brand";
import { useI18n } from "@/lib/i18n";
import { Lock, LogOut, MessageCircle } from "./fa-icons";
import { BrandMarkIcon } from "./BrandLogo";

interface TrialLockScreenProps {
  email: string;
  trialEndsAt: number;
  onSignOut: () => void | Promise<void>;
}

export function TrialLockScreen({ email, trialEndsAt, onSignOut }: TrialLockScreenProps) {
  const { t } = useI18n();
  const endedOn = trialEndsAt
    ? new Date(trialEndsAt).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : null;

  return (
    <div className="kd-login-screen h-[100dvh] w-full overflow-y-auto overscroll-y-contain kd-scroll-region relative overflow-x-hidden bg-gradient-to-b from-[#071f19] via-[#0b2921] to-[#103a2f] text-[var(--kd-ink)] px-4 pt-[max(16px,env(safe-area-inset-top))] pb-[max(24px,env(safe-area-inset-bottom))] flex flex-col justify-between">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-80 h-80 rounded-full bg-gradient-to-b from-[#e8a33d]/25 via-[#123d2f]/20 to-transparent blur-3xl"
      />

      <div className="h-4" />

      <main className="relative z-10 w-full max-w-[390px] mx-auto flex flex-col items-center gap-5 my-auto py-6 kd-screen-enter">
        <div className="relative w-28 h-28 flex items-center justify-center">
          <span className="kd-nodata-ring absolute inset-0 rounded-full border border-[#e8a33d]/40" />
          <span
            className="kd-nodata-ring absolute inset-0 rounded-full border border-[#e8a33d]/25"
            style={{ animationDelay: "1.2s" }}
          />
          <div className="kd-nodata-float relative w-20 h-20 rounded-[26px] bg-[var(--kd-surface-muted)] border border-[var(--kd-border)] flex items-center justify-center shadow-xl">
            <BrandMarkIcon className="w-14 h-14 rounded-[18px]" />
            <span className="absolute -bottom-1.5 -right-1.5 w-8 h-8 rounded-full bg-[#e8a33d] text-[#071f19] flex items-center justify-center shadow-lg">
              <Lock className="w-4 h-4" aria-hidden="true" />
            </span>
          </div>
        </div>

        <section className="w-full kd-glass-card p-6 flex flex-col items-center text-center gap-3">
          <h1 className="kd-headline text-[22px] leading-7 text-[var(--kd-ink)]">
            {t("Acesso pausado")}
          </h1>
          <p className="kd-body-sm text-[var(--kd-muted)]">
            {t("O período de teste desta conta terminou. Para continuar usando o KoalaDash, fale com o administrador.")}
          </p>

          <p className="kd-mono text-[var(--kd-soft)] break-all">{email}</p>
          {endedOn ? (
            <p className="kd-label text-[var(--kd-muted)]">
              {t("Encerrado em {date}", { date: endedOn })}
            </p>
          ) : null}

          <a
            href={whatsAppLink(
              "Hi! I'd like to keep using KoalaDash. My account is " + email + ".",
            )}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full min-h-[48px] rounded-full bg-[#1f9d5a] text-white font-bold text-sm flex items-center justify-center gap-2.5 shadow-md kd-press"
          >
            <MessageCircle className="w-5 h-5" aria-hidden="true" />
            {t("Falar no WhatsApp")}
          </a>

          <button
            type="button"
            onClick={() => void onSignOut()}
            className="kd-label-lg text-[var(--kd-muted)] min-h-[44px] inline-flex items-center gap-1.5"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            {t("Sair da conta")}
          </button>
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
