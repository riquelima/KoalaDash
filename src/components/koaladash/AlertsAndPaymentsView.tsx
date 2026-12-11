"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { ExternalLink, Mail, Megaphone, Send, Trash2 } from "./fa-icons";
import {
  ALERT_KIND_META,
  CRITICAL_ALERT_KINDS,
  computeDailyPaymentTotals,
  isBookingVisible,
  normalizeName,
} from "@/lib/koaladash/schedule-engine";
import {
  dayNumber,
  etParts,
  formatTime,
  relativeWhen,
  shortDate,
} from "@/lib/koaladash/time";
import type {
  AlertItem,
  ManualPaymentEntry,
  MessageKind,
  ScheduledBooking,
} from "@/lib/koaladash/types";
import { BOOKING_KOALA_ADMIN_URL } from "@/lib/brand";
import { useI18n } from "@/lib/i18n";
import { EmptyCard, GlassHero, ScreenTitle, Segmented, SolidChip } from "./MobileUI";

interface AlertsAndPaymentsViewProps {
  mode: "alertas" | "pag";
  alerts: AlertItem[];
  bookingsByKey: Record<string, ScheduledBooking>;
  hiddenBookings: Record<string, 1 | -1>;
  dismissedAlerts?: Record<string, 1>;
  onDismissAlert?: (id: string) => void;
  paidManual: Record<string, ManualPaymentEntry>;
  nowMs: number;
  isAdmin?: boolean;
  canBroadcastPlatform?: boolean;
  onSendBroadcast?: (payload: {
    title: string;
    message: string;
    audience: "team" | "all";
    scope?: "tenant" | "platform";
  }) => Promise<{
    sent: number;
    totalTargets: number;
    tenants?: number;
    whatsapp?: { configured: boolean; ok: boolean; error?: string };
  }>;
}

const formatUsd = (val: number) =>
  "$" +
  val.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

/** Only the newest cards mount at once; a week can hold hundreds of alerts. */
const PAGE_SIZE = 40;

const RESERVA_KINDS = new Set<MessageKind>([
  "newb",
  "unas",
  "movu",
  "mod",
  "post",
  "canc",
  "creq",
  "sreq",
  "bdec",
  "acc",
  "chk",
]);

const RECEIVED_KINDS = new Set<MessageKind>(["rcv", "dep", "pay", "ref", "tip"]);

type AlertGroup = "all" | "critical" | "bookings" | "received" | "pending";

interface SwipeableAlertCardProps {
  item: AlertItem;
  title: string;
  detail: string;
  label: string;
  hex: string;
  nowMs: number;
  onDismiss?: (id: string) => void;
}

function SwipeableAlertCard({
  item,
  title,
  detail,
  label,
  hex,
  nowMs,
  onDismiss,
}: SwipeableAlertCardProps) {
  const { t } = useI18n();
  const [offsetX, setOffsetX] = useState(0);
  const [dismissing, setDismissing] = useState(false);
  const swipeRef = useRef<{ x: number; y: number; dragging: boolean } | null>(null);
  const suppressClickRef = useRef(false);

  function triggerDismiss(direction: number) {
    if (!onDismiss || dismissing) return;
    setDismissing(true);
    setOffsetX(direction >= 0 ? 360 : -360);
    window.setTimeout(() => {
      onDismiss(item.id);
    }, 180);
  }

  function startSwipe(clientX: number, clientY: number) {
    if (!onDismiss || dismissing) return;
    suppressClickRef.current = false;
    swipeRef.current = { x: clientX, y: clientY, dragging: false };
  }

  function moveSwipe(clientX: number, clientY: number) {
    const start = swipeRef.current;
    if (!start || dismissing) return;
    const dx = clientX - start.x;
    const dy = clientY - start.y;
    if (!start.dragging) {
      if (Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy) * 1.2) {
        start.dragging = true;
        suppressClickRef.current = true;
      } else if (Math.abs(dy) > 12) {
        swipeRef.current = null;
        setOffsetX(0);
        return;
      } else {
        return;
      }
    }
    setOffsetX(dx);
  }

  function endSwipe() {
    const start = swipeRef.current;
    swipeRef.current = null;
    if (!start || !start.dragging) {
      setOffsetX(0);
      return;
    }
    if (Math.abs(offsetX) >= 72) {
      triggerDismiss(offsetX >= 0 ? 1 : -1);
    } else {
      setOffsetX(0);
    }
    window.setTimeout(() => {
      suppressClickRef.current = false;
    }, 80);
  }

  const swipingActive = Math.abs(offsetX) > 4 || dismissing;

  return (
    <div
      style={{
        contentVisibility: "auto",
        containIntrinsicSize: "auto 120px",
      }}
      className="relative overflow-hidden rounded-[20px]"
    >
      {swipingActive ? (
        <div
          aria-hidden="true"
          className={`absolute inset-0 rounded-[20px] bg-[#d93636] text-white flex items-center px-4 text-xs font-bold gap-1.5 ${
            offsetX < 0 ? "justify-end" : "justify-start"
          }`}
        >
          <Trash2 className="w-4 h-4" />
          <span>{t("Limpar")}</span>
        </div>
      ) : null}

      <div
        onTouchStart={(e) => {
          if (e.touches[0]) startSwipe(e.touches[0].clientX, e.touches[0].clientY);
        }}
        onTouchMove={(e) => {
          if (e.touches[0]) moveSwipe(e.touches[0].clientX, e.touches[0].clientY);
        }}
        onTouchEnd={endSwipe}
        onTouchCancel={endSwipe}
        onPointerDown={(e) => {
          if (e.pointerType === "mouse" && e.button !== 0) return;
          startSwipe(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (e.pointerType === "mouse" && e.buttons === 0) return;
          moveSwipe(e.clientX, e.clientY);
        }}
        onPointerUp={endSwipe}
        onPointerCancel={endSwipe}
        onClickCapture={(e) => {
          if (suppressClickRef.current) {
            e.preventDefault();
            e.stopPropagation();
          }
        }}
        style={{
          borderLeftColor: hex,
          transform: `translate3d(${offsetX}px, 0, 0)`,
          opacity: dismissing ? 0 : Math.max(0.35, 1 - Math.abs(offsetX) / 280),
          transition: swipeRef.current?.dragging
            ? "none"
            : "transform 200ms cubic-bezier(0.22, 1, 0.36, 1), opacity 180ms ease",
        }}
        className="relative kd-card rounded-[20px] border-l-[5px] p-4 flex flex-col gap-2 touch-pan-y select-none cursor-grab active:cursor-grabbing"
      >
        <div className="flex items-center justify-between gap-2">
          <SolidChip hex={hex}>
            {label}
            {item.amt ? ` · ${item.amt}` : ""}
          </SolidChip>
          <span className="kd-mono text-[var(--kd-muted)] tabular-nums whitespace-nowrap">
            {item.b ? `#${item.b}` : relativeWhen(item.t, nowMs, { today: t("hoje"), yesterday: t("ontem") })}
          </span>
        </div>

        <h3 className="kd-title text-[var(--kd-ink)] break-words">{title}</h3>

        {detail ? (
          <p className="kd-body-sm text-[var(--kd-muted)] break-words">{detail}</p>
        ) : null}

        {item.k !== "notice" || item.b ? (
          <div className="flex flex-wrap gap-3 pt-1">
            {item.k !== "notice" ? (
              <a
                href={`https://mail.google.com/mail/u/0/#all/${encodeURIComponent(item.id)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 min-h-[44px] kd-label text-[var(--kd-bright)]"
              >
                <Mail className="w-3.5 h-3.5" aria-hidden="true" />
                {t("Ver e-mail")}
              </a>
            ) : null}
            {item.b ? (
              <a
                href={`${BOOKING_KOALA_ADMIN_URL}/admin/booking/reschedule/1/1/${encodeURIComponent(item.b)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 min-h-[44px] kd-label text-[var(--kd-bright)]"
              >
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                Booking #{item.b}
              </a>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}

export function AlertsAndPaymentsView({
  mode,
  alerts,
  bookingsByKey,
  hiddenBookings,
  dismissedAlerts,
  onDismissAlert,
  paidManual,
  nowMs,
  isAdmin = false,
  canBroadcastPlatform = false,
  onSendBroadcast,
}: AlertsAndPaymentsViewProps) {
  const { t } = useI18n();
  const [group, setGroup] = useState<AlertGroup>("all");
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [broadcastScope, setBroadcastScope] = useState<"tenant" | "platform">(
    "tenant",
  );
  const [noticeMessage, setNoticeMessage] = useState("");
  const [noticeSending, setNoticeSending] = useState(false);
  const [noticeFeedback, setNoticeFeedback] = useState<string | null>(null);
  const [noticeError, setNoticeError] = useState(false);
  const today = etParts(nowMs);
  const tabKey = mode === "alertas" ? "a" : "p";

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [mode, group]);

  const items = useMemo(() => {
    const cutoff = nowMs - 7 * 86_400_000;
    return alerts
      .filter((a) => {
        if (dismissedAlerts?.[a.id]) return false;
        const meta = ALERT_KIND_META[a.k];
        if (!meta) return false;
        const matchesTab = tabKey === "a" || meta.tab === tabKey;
        return matchesTab && a.t > cutoff;
      })
      .sort((a, b) => b.t - a.t);
  }, [alerts, dismissedAlerts, nowMs, tabKey]);

  const groupOptions = useMemo(() => {
    if (mode === "pag") {
      return [
        { id: "all" as const, label: t("Todos") },
        { id: "received" as const, label: t("Recebidos") },
        { id: "pending" as const, label: t("Pendentes") },
      ];
    }
    return [
      { id: "all" as const, label: t("Todos") },
      { id: "critical" as const, label: t("Críticos") },
      { id: "bookings" as const, label: t("Reservas") },
    ];
  }, [mode]);

  const visibleItems = useMemo(() => {
    return items.filter((a) => {
      if (group === "all") return true;
      if (group === "critical") return CRITICAL_ALERT_KINDS.has(a.k);
      if (group === "bookings") return RESERVA_KINDS.has(a.k);
      if (group === "received") return RECEIVED_KINDS.has(a.k);
      return !RECEIVED_KINDS.has(a.k);
    });
  }, [items, group]);

  const shownItems = visibleItems.slice(0, visibleCount);
  const remainingItems = visibleItems.length - shownItems.length;

  const dailyTotals = useMemo(
    () =>
      mode === "pag"
        ? computeDailyPaymentTotals(alerts, paidManual, today.key)
        : null,
    [alerts, mode, paidManual, today.key],
  );

  const allBookings = useMemo(() => Object.values(bookingsByKey), [bookingsByKey]);

  async function handleSendNotice() {
    const message = noticeMessage.trim();
    if (!message || !onSendBroadcast || noticeSending) return;
    setNoticeSending(true);
    setNoticeFeedback(null);
    setNoticeError(false);
    try {
      const res = await onSendBroadcast({
        title: "",
        message,
        audience: "all",
        scope: broadcastScope,
      });
      setNoticeMessage("");
      if (broadcastScope === "platform") {
        setNoticeFeedback(
          t("Aviso enviado para {n} aparelho(s) em {tenants} conta(s).", {
            n: res.sent,
            tenants: res.tenants || 0,
          }),
        );
        setNoticeError(false);
      } else {
        const waText = res.whatsapp?.ok
          ? t(" e no grupo do WhatsApp")
          : res.whatsapp?.configured
            ? t(" (WhatsApp falhou)")
            : "";
        setNoticeFeedback(
          res.sent > 0
            ? t("Aviso enviado para {n} aparelho(s){wa}.", { n: res.sent, wa: waText })
            : t("Aviso publicado nos Alertas{wa}.", { wa: waText }),
        );
        setNoticeError(Boolean(res.whatsapp && !res.whatsapp.ok));
      }
    } catch (err) {
      setNoticeError(true);
      setNoticeFeedback(
        err instanceof Error ? err.message : t("Não foi possível enviar o aviso."),
      );
    } finally {
      setNoticeSending(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <ScreenTitle
        title={mode === "alertas" ? t("Alertas") : t("Pagamentos")}
        meta={t("Últimos 7 dias")}
      />

      {mode === "alertas" && isAdmin && onSendBroadcast ? (
        <GlassHero>
          <div className="flex items-center justify-between gap-2">
            <h2 className="kd-headline text-[var(--kd-ink)]">{t("Enviar Aviso / Push")}</h2>
            <Megaphone className="w-5 h-5 text-[var(--kd-bright)]" aria-hidden="true" />
          </div>
          {canBroadcastPlatform ? (
            <Segmented
              options={[
                { id: "tenant" as const, label: t("Esta conta") },
                { id: "platform" as const, label: t("Todas as contas") },
              ]}
              value={broadcastScope}
              onChange={setBroadcastScope}
              ariaLabel={t("Destino do aviso")}
              className="grid-cols-2"
            />
          ) : null}
          <input
            type="text"
            maxLength={300}
            value={noticeMessage}
            onChange={(e) => setNoticeMessage(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") void handleSendNotice();
            }}
            placeholder={t("Escreva a notificação para a equipe…")}
            className="kd-input"
          />
          <div className="flex items-center justify-between gap-2">
            <span className="kd-body-sm text-[var(--kd-muted)]">
              {broadcastScope === "platform"
                ? t("Todas as contas conectadas")
                : t("App + grupo do WhatsApp")}
            </span>
            <button
              type="button"
              disabled={noticeSending || !noticeMessage.trim()}
              onClick={() => void handleSendNotice()}
              className="kd-btn-primary min-h-[40px] text-[11px] disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" aria-hidden="true" />
              {noticeSending ? t("Enviando…") : t("Enviar Agora")}
            </button>
          </div>
          {noticeFeedback ? (
            <p
              className={`kd-body-sm ${noticeError ? "text-[var(--kd-danger-text)]" : "text-[var(--kd-success-text)]"}`}
            >
              {noticeFeedback}
            </p>
          ) : null}
        </GlassHero>
      ) : null}

      {mode === "pag" && dailyTotals ? (
        <GlassHero>
          <div className="flex items-baseline justify-between gap-2">
            <span className="kd-label uppercase tracking-wider text-[var(--kd-soft)]">
              {t("Recebido hoje")}
            </span>
            <span className="kd-display text-[var(--kd-bright)] tabular-nums">
              {formatUsd(dailyTotals.total)}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[var(--kd-border)]/60 text-center">
            <div className="kd-kpi-tile">
              <span className="kd-label text-[var(--kd-muted)]">Square</span>
              <span className="block kd-title tabular-nums mt-0.5">
                {formatUsd(dailyTotals.square)}
              </span>
            </div>
            <div className="kd-kpi-tile">
              <span className="kd-label text-[var(--kd-muted)]">Venmo</span>
              <span className="block kd-title tabular-nums mt-0.5">
                {formatUsd(dailyTotals.venmo)}
              </span>
            </div>
            <div className="kd-kpi-tile">
              <span className="kd-label text-[var(--kd-muted)]">Zelle</span>
              <span className="block kd-title tabular-nums mt-0.5">
                {formatUsd(dailyTotals.zelle)}
              </span>
            </div>
          </div>
        </GlassHero>
      ) : null}

      <Segmented
        options={groupOptions}
        value={group}
        onChange={setGroup}
        ariaLabel={t("Filtrar {what}", { what: mode === "alertas" ? t("alertas") : t("pagamentos") })}
      />

      {!visibleItems.length ? (
        <EmptyCard>{t("Nada nos últimos 7 dias.")}</EmptyCard>
      ) : (
        <div className="flex flex-col gap-2.5">
          {shownItems.map((item) => {
            const meta = ALERT_KIND_META[item.k] || {
              label: item.k,
              tab: tabKey,
              hex: "#64748b",
            };
            const title =
              item.cu || (item.b ? t("Booking #{id}", { id: item.b }) : t(meta.label));
            let detail = item.d;
            if (item.k === "rcv") {
              const alertDay = Number.isFinite(item.t) ? etParts(item.t).key : "";
              const matched = alertDay
                ? allBookings.find(
                    (o) =>
                      isBookingVisible(o, hiddenBookings, nowMs) &&
                      normalizeName(o.cu) === normalizeName(item.cu) &&
                      /^\d{2}\/\d{2}\/\d{4}$/.test(o.day) &&
                      Math.abs(dayNumber(o.day) - dayNumber(alertDay)) <= 3,
                  )
                : undefined;
              if (matched) {
                detail = `${item.d} · ${t("limpeza de")} ${shortDate(matched.day)} ${formatTime(matched.st)}`;
              }
            }

            return (
              <SwipeableAlertCard
                key={item.id}
                item={item}
                title={title}
                detail={detail}
                label={t(meta.label)}
                hex={meta.hex}
                nowMs={nowMs}
                onDismiss={onDismissAlert}
              />
            );
          })}
          {remainingItems > 0 ? (
            <button
              type="button"
              onClick={() => setVisibleCount((count) => count + PAGE_SIZE)}
              className="w-full min-h-[44px] rounded-full border border-[var(--kd-border)] bg-[var(--kd-surface)] kd-label text-[var(--kd-ink)] kd-press"
            >
              {t("Mostrar mais {shown} · restam {remaining}", { shown: Math.min(PAGE_SIZE, remainingItems), remaining: remainingItems })}
            </button>
          ) : null}
        </div>
      )}
    </div>
  );
}
