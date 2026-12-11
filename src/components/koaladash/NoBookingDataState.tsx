"use client";

import React from "react";
import { RefreshCw } from "./fa-icons";
import { BrandMarkIcon } from "./BrandLogo";
import { useI18n } from "@/lib/i18n";

interface NoBookingDataStateProps {
  onRetry?: () => void | Promise<void>;
  retrying?: boolean;
}

/**
 * Animated empty state shown when the Gmail account is connected but no
 * Booking Koala e-mail has been parsed yet.
 */
export function NoBookingDataState({ onRetry, retrying = false }: NoBookingDataStateProps) {
  const { t } = useI18n();

  return (
    <div
      role="status"
      aria-live="polite"
      className="kd-nodata-card kd-card px-5 py-8 flex flex-col items-center text-center gap-3"
    >
      <div className="relative w-24 h-24 flex items-center justify-center">
        <span className="kd-nodata-ring absolute inset-0 rounded-full border border-[#e8a33d]/45" />
        <span
          className="kd-nodata-ring absolute inset-0 rounded-full border border-[#e8a33d]/30"
          style={{ animationDelay: "1.2s" }}
        />
        <span className="kd-nodata-scan absolute inset-1 rounded-full" aria-hidden="true" />
        <span className="kd-nodata-float relative w-14 h-14 rounded-2xl bg-[var(--kd-surface-muted)] border border-[var(--kd-border)] flex items-center justify-center shadow-lg">
          <BrandMarkIcon className="w-9 h-9 rounded-lg" />
        </span>
      </div>

      <h2 className="kd-headline text-[var(--kd-ink)]">
        {t("Nenhum dado do Booking Koala foi encontrado.")}
      </h2>
      <p className="kd-body-sm text-[var(--kd-muted)] max-w-[280px]">
        {t("Confira se a conta certa do Gmail está conectada e tente sincronizar de novo.")}
      </p>

      {onRetry ? (
        <button
          type="button"
          disabled={retrying}
          onClick={() => void onRetry()}
          className="kd-btn-primary min-h-[44px] mt-1 disabled:opacity-60"
        >
          <RefreshCw className={`w-4 h-4 ${retrying ? "animate-spin" : ""}`} aria-hidden="true" />
          {retrying ? t("Buscando…") : t("Tentar novamente")}
        </button>
      ) : null}
    </div>
  );
}
