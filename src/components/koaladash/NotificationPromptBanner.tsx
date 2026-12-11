"use client";

import React, { useState } from "react";
import { BellRing, PlusSquare, Share, X } from "./fa-icons";
import type { PushClientCapabilities } from "@/lib/client/push-client";
import { BrandMarkIcon } from "./BrandLogo";
import { useI18n } from "@/lib/i18n";

interface NotificationPromptBannerProps {
  caps: PushClientCapabilities;
  onEnablePush: () => Promise<{ ok: boolean; error?: string }>;
  onDismiss: () => void;
}

export function NotificationPromptBanner({
  caps,
  onEnablePush,
  onDismiss,
}: NotificationPromptBannerProps) {
  const { t } = useI18n();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  // Installed iPhone Web App (standalone) or browser ready to ask permission
  if (caps.supported && caps.permission === "default") {
    // When running as an installed iPhone PWA (standalone), show a clear iOS prompt card
    return (
      <div
        role="region"
        aria-label={t("Ativar notificações em tempo real")}
        className="rounded-3xl bg-[#103a2f] text-white p-4 shadow-lg border border-[#e8a33d]/40 space-y-3"
      >
        <div className="flex items-start justify-between gap-2.5">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#e8a33d]/15 border border-[#e8a33d]/35 text-[#e8a33d] flex items-center justify-center flex-none">
              <BellRing className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-sm font-bold leading-snug">
                {caps.isStandalone
                  ? t("Ative as notificações do KoalaDash")
                  : t("Receba alertas em tempo real")}
              </h2>
              <p className="text-xs text-[#d8e8df] mt-0.5 leading-relaxed">
                {t("Todo cancelamento, atraso, pagamento e mudança do Booking Koala aparece na hora no seu aparelho.")}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onDismiss}
            aria-label={t("Dispensar aviso de notificações")}
            className="w-9 h-9 rounded-xl flex items-center justify-center text-[#b9d1c6] hover:bg-white/10 flex-none"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {err ? (
          <p className="text-xs text-[#FFB4AB] bg-[#93000A]/30 rounded-xl px-3 py-2">
            {err}
          </p>
        ) : null}

        <button
          type="button"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            setErr(null);
            try {
              const res = await onEnablePush();
              if (!res.ok && res.error) setErr(res.error);
            } finally {
              setBusy(false);
            }
          }}
          className="w-full min-h-[46px] rounded-2xl bg-[#e8a33d] hover:bg-[#f2bd6b] text-[#0b2921] font-bold text-sm flex items-center justify-center gap-2 active:scale-[0.98] transition disabled:opacity-60"
        >
          <BellRing className="w-4 h-4" aria-hidden="true" />
          {busy ? t("Ativando notificações…") : t("Permitir Notificações Agora")}
        </button>
      </div>
    );
  }

  // On iPhone Safari before adding to Home Screen, explain how to install with the KoalaDash icon + enable iOS Web Push
  if (caps.isIos && !caps.isStandalone) {
    return (
      <div
        role="region"
        aria-label="Instalar Web App no iPhone"
        className="rounded-3xl bg-[var(--kd-surface)] border border-[#e8a33d]/45 p-4 shadow-sm space-y-2.5"
      >
        <div className="flex items-start justify-between gap-2.5">
          <div className="flex items-start gap-3">
            <BrandMarkIcon className="w-11 h-11 rounded-2xl flex-none shadow-xs" />
            <div>
              <h2 className="text-sm font-bold leading-snug">
                {t("Instale na Tela de Início para receber notificações no iPhone")}
              </h2>
              <p className="text-xs text-[var(--kd-muted)] mt-1 leading-relaxed">
                {t("O ícone oficial da KoalaDash fica salvo no seu iPhone e libera alertas em tempo real mesmo com a tela bloqueada.")}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onDismiss}
            aria-label={t("Fechar dica de instalação")}
            className="w-9 h-9 rounded-xl flex items-center justify-center text-[var(--kd-muted)] hover:bg-[var(--kd-surface-muted)] flex-none"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2 text-[11.5px] font-medium pt-0.5">
          <div className="rounded-xl bg-[var(--kd-surface-muted)] px-3 py-2 flex items-center gap-2">
            <Share className="w-4 h-4 text-[#2e8b6a] flex-none" aria-hidden="true" />
            <span>{t("1. Toque em Compartilhar")}</span>
          </div>
          <div className="rounded-xl bg-[var(--kd-surface-muted)] px-3 py-2 flex items-center gap-2">
            <PlusSquare className="w-4 h-4 text-[#2e8b6a] flex-none" aria-hidden="true" />
            <span>{t("2. Adicionar à Tela de Início")}</span>
          </div>
        </div>
      </div>
    );
  }

  return null;
}
