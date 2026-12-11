"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createClient } from "@supabase/supabase-js";
import {
  AlertTriangle,
  ArrowDown,
  Banknote,
  Bell,
  CalendarDays,
  RefreshCw,
  Settings,
  Users,
  X,
} from "./fa-icons";
import {
  closeAlertNotifications,
  detectPushCapabilities,
  enablePushNotifications,
  ensureServiceWorkerRegistration,
  showForegroundBrowserNotification,
  syncAppBadge,
  syncExistingPushSubscription,
  type PushClientCapabilities,
} from "@/lib/client/push-client";
import { playNavClickSound, primeNavAudio } from "@/lib/client/ui-sound";
import { trackUsage } from "@/lib/client/usage";
import { useSwipeBack } from "@/lib/client/use-swipe-back";
import { notificationCopyForAlert } from "@/lib/koaladash/notification-copy";
import {
  ALERT_KIND_META,
  CRITICAL_ALERT_KINDS,
  isBookingVisible,
} from "@/lib/koaladash/schedule-engine";
import { etParts } from "@/lib/koaladash/time";
import type {
  AlertItem,
  BookingConfirmation,
  LeadItem,
  ManualPaymentEntry,
  RecurringRule,
  ScheduledBooking,
  StatusEvent,
  TrialStatus,
  UserSession,
} from "@/lib/koaladash/types";
import { SettingsView } from "./SettingsView";
import { AgendaView } from "./AgendaView";
import { AlertsAndPaymentsView } from "./AlertsAndPaymentsView";
import { BrandMarkIcon, GoogleLogoIcon } from "./BrandLogo";
import { FinancialHubView } from "./FinancialHubView";
import { LoginScreen } from "./LoginScreen";
import { NotificationPromptBanner } from "./NotificationPromptBanner";
import { SplashLaunchScreen } from "./SplashLaunchScreen";
import { TabErrorBoundary } from "./TabErrorBoundary";
import { TrialLockScreen } from "./TrialLockScreen";
import { AdminDashboardView } from "./AdminDashboardView";
import { useI18n } from "@/lib/i18n";

type TabId = "agenda" | "alertas" | "pag" | "admin";

interface LiveToastItem {
  id: string;
  title: string;
  body: string;
  color: string;
  targetTab: TabId;
}

interface LivePayload {
  user: { email: string; role: "admin" | "team"; tenant?: string };
  gmailConnected: boolean;
  gmailEmail: string | null;
  lastSyncAt: number | null;
  lastFullSyncAt: number | null;
  lastSyncStatus: "idle" | "syncing" | "ok" | "error";
  lastSyncError: string | null;
  messageCount?: number;
  oauthConfigured: boolean;
  oauthRedirectUri: string;
  storageMode: "supabase" | "local";
  O: Record<string, ScheduledBooking>;
  EV: StatusEvent[];
  AL: AlertItem[];
  LD: LeadItem[];
  commissionPct?: number;
  teams: Record<string, string>;
  recurring: RecurringRule[];
  paidManual: Record<string, ManualPaymentEntry>;
  hiddenBookings: Record<string, 1 | -1>;
  confirmations: Record<string, BookingConfirmation>;
}

interface KoalaDashAppProps {
  initialSession: Pick<UserSession, "email" | "role"> | null;
}

const DISMISSED_ALERTS_KEY = "kd_dismissed_alerts";
const GMAIL_CARD_DISMISSED_KEY = "kd_gmail_card_dismissed";

function readDismissedAlerts(): Record<string, 1> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(DISMISSED_ALERTS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (Array.isArray(parsed)) {
      const map: Record<string, 1> = {};
      for (const id of parsed) {
        if (typeof id === "string" && id) map[id] = 1;
      }
      return map;
    }
    if (parsed && typeof parsed === "object") {
      return parsed as Record<string, 1>;
    }
  } catch {
    /* ignore */
  }
  return {};
}

export function KoalaDashApp({ initialSession }: KoalaDashAppProps) {
  const { t } = useI18n();
  const [session, setSession] = useState(initialSession);
  const [data, setData] = useState<LivePayload | null>(null);
  const [loading, setLoading] = useState(Boolean(initialSession));
  const [syncing, setSyncing] = useState(false);
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [bannerInfo, setBannerInfo] = useState<string | null>(null);

  const [tab, setTab] = useState<TabId>("agenda");
  const [screen, setScreen] = useState<"tabs" | "settings">("tabs");
  const [trialLock, setTrialLock] = useState<TrialStatus | null>(null);
  const [navDir, setNavDir] = useState<"forward" | "back">("forward");
  const [selectedDay, setSelectedDay] = useState<string>(() => etParts(Date.now()).key);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [splashActive, setSplashActive] = useState(false);
  const [pushBannerDismissed, setPushBannerDismissed] = useState(false);
  const [gmailCardDismissed, setGmailCardDismissed] = useState(false);
  const [dismissedAlerts, setDismissedAlerts] = useState<Record<string, 1>>({});
  const [liveToasts, setLiveToasts] = useState<LiveToastItem[]>([]);
  const [pullDistance, setPullDistance] = useState(0);
  const [pullRefreshing, setPullRefreshing] = useState(false);
  const [pushCaps, setPushCaps] = useState<PushClientCapabilities>({
    supported: false,
    isIos: false,
    isStandalone: false,
    permission: "unsupported",
  });

  const lastPollRef = useRef<number>(0);
  const mainScrollRef = useRef<HTMLElement | null>(null);
  const pullStartRef = useRef<{ y: number } | null>(null);
  const pullDistanceRef = useRef(0);
  const pullRefreshingRef = useRef(false);
  const bootedForRef = useRef<string | null>(null);
  const seenAlertIdsRef = useRef<Set<string>>(new Set());
  const hasSeededAlertsRef = useRef(false);
  const sessionEmail = session?.email ?? null;
  const sessionRole = session?.role ?? null;

  const pushToast = useCallback((toast: LiveToastItem) => {
    setLiveToasts((prev) => {
      if (prev.some((t) => t.id === toast.id)) return prev;
      return [toast, ...prev].slice(0, 3);
    });
    setTimeout(() => {
      setLiveToasts((prev) => prev.filter((t) => t.id !== toast.id));
    }, 9000);
  }, []);

  const fetchLive = useCallback(
    async (poll = true) => {
      try {
        const res = await fetch(`/api/live${poll ? "?poll=1" : ""}`, {
          cache: "no-store",
        });
        if (res.status === 401) {
          bootedForRef.current = null;
          setSession(null);
          setData(null);
          return;
        }
        if (res.status === 403) {
          const locked = (await res.json().catch(() => null)) as {
            locked?: boolean;
            trial?: TrialStatus;
          } | null;
          if (locked?.locked && locked.trial) {
            setTrialLock(locked.trial);
            setData(null);
            return;
          }
          return;
        }
        if (!res.ok) return;
        const json = (await res.json()) as LivePayload;
        setTrialLock(null);

        // Detect newly arrived alerts in real time & raise in-app + OS notifications
        const incomingAlerts = json.AL || [];
        if (!hasSeededAlertsRef.current) {
          for (const a of incomingAlerts) seenAlertIdsRef.current.add(a.id);
          hasSeededAlertsRef.current = true;
        } else {
          const fresh = incomingAlerts
            .filter((a) => !seenAlertIdsRef.current.has(a.id))
            .sort((a, b) => b.t - a.t);
          for (const a of fresh) seenAlertIdsRef.current.add(a.id);

          for (const a of fresh.slice(0, 3)) {
            const meta = ALERT_KIND_META[a.k];
            const copy = notificationCopyForAlert(a);
            const targetTab: TabId =
              copy.tab === "pag"
                ? json.user.role === "team"
                  ? "agenda"
                  : "pag"
                : copy.tab === "agenda"
                  ? "agenda"
                  : "alertas";
            pushToast({
              id: a.id,
              title: copy.title,
              body: copy.body,
              color: meta?.hex || "#e8a33d",
              targetTab,
            });
            void showForegroundBrowserNotification({
              title: copy.title,
              body: copy.body,
              url: `/?tab=${targetTab}`,
              tag: `kd-fg-${a.id}`,
            });
          }
        }

        setData(json);
        setSession((prev) =>
          prev && prev.email === json.user.email && prev.role === json.user.role
            ? prev
            : json.user,
        );
        lastPollRef.current = Date.now();
      } catch {
        /* retain last state on transient network error */
      } finally {
        setLoading(false);
      }
    },
    [pushToast],
  );

  const triggerSync = useCallback(
    async (full = false) => {
      setSyncing(true);
      setBannerError(null);
      try {
        const res = await fetch("/api/sync", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ full }),
        });
        const json = (await res.json()) as { error?: string };
        if (!res.ok) {
          setBannerError(json.error || t("Falha ao sincronizar Gmail."));
          return;
        }
        await fetchLive(false);
      } catch {
        setBannerError(t("Erro de rede ao sincronizar Gmail."));
      } finally {
        setSyncing(false);
      }
    },
    [fetchLive],
  );

  const setPull = useCallback((value: number) => {
    pullDistanceRef.current = value;
    setPullDistance(value);
  }, []);

  const runPullRefresh = useCallback(async () => {
    if (pullRefreshingRef.current) return;
    pullRefreshingRef.current = true;
    setPullRefreshing(true);
    setPull(64);

    try {
      await fetchLive(true);
    } finally {
      pullRefreshingRef.current = false;
      setPullRefreshing(false);
      setPull(0);
    }
  }, [fetchLive, setPull]);

  const handlePullStart = useCallback(
    (event: React.TouchEvent<HTMLElement>) => {
      const main = mainScrollRef.current;
      if (!main || pullRefreshingRef.current || syncing || event.touches.length !== 1) {
        return;
      }
      if (main.scrollTop > 0) return;
      pullStartRef.current = { y: event.touches[0].clientY };
    },
    [syncing],
  );

  const handlePullMove = useCallback(
    (event: React.TouchEvent<HTMLElement>) => {
      const start = pullStartRef.current;
      const main = mainScrollRef.current;
      if (!start || !main || pullRefreshingRef.current) return;
      if (main.scrollTop > 0) {
        pullStartRef.current = null;
        setPull(0);
        return;
      }
      if (event.touches.length !== 1) return;
      const delta = event.touches[0].clientY - start.y;
      if (delta <= 0) {
        setPull(0);
        return;
      }
      setPull(Math.min(96, delta * 0.6));
    },
    [setPull],
  );

  const handlePullEnd = useCallback(() => {
    if (!pullStartRef.current) return;
    pullStartRef.current = null;
    if (pullRefreshingRef.current) return;
    if (pullDistanceRef.current >= 64) {
      void runPullRefresh();
    } else {
      setPull(0);
    }
  }, [runPullRefresh, setPull]);

  const handlePullCancel = useCallback(() => {
    pullStartRef.current = null;
    if (!pullRefreshingRef.current) setPull(0);
  }, [setPull]);

  type ViewSnapshot = { screen: "tabs" | "settings"; tab: TabId };
  const viewStackRef = useRef<ViewSnapshot[]>([]);
  const viewRef = useRef<ViewSnapshot>({ screen, tab });
  viewRef.current = { screen, tab };

  const pushView = useCallback(() => {
    viewStackRef.current = [
      ...viewStackRef.current.slice(-19),
      viewRef.current,
    ];
  }, []);

  const goBack = useCallback(() => {
    const prev = viewStackRef.current.pop();
    if (prev) {
      setNavDir("back");
      setScreen(prev.screen);
      setTab(prev.tab);
      mainScrollRef.current?.scrollTo({ top: 0 });
      return;
    }
    if (viewRef.current.screen !== "tabs") {
      setNavDir("back");
      setScreen("tabs");
      mainScrollRef.current?.scrollTo({ top: 0 });
    }
  }, []);

  useSwipeBack(goBack);

  const openSettings = useCallback(() => {
    pushView();
    setNavDir("forward");
    setScreen("settings");
    mainScrollRef.current?.scrollTo({ top: 0 });
  }, [pushView]);

  const switchTab = useCallback(
    (id: TabId) => {
      if (id !== tab) pushView();
      const order: TabId[] = ["agenda", "alertas", "pag", "admin"];
      setNavDir(order.indexOf(id) >= order.indexOf(tab) ? "forward" : "back");
      setTab(id);
      setScreen("tabs");
      mainScrollRef.current?.scrollTo({ top: 0 });
      trackUsage("tab", id);
    },
    [pushView, tab],
  );

  // Usage analytics: count every link the user taps.
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      const anchor = (event.target as HTMLElement | null)?.closest?.(
        "a[href]",
      ) as HTMLAnchorElement | null;
      if (!anchor) return;
      const href = anchor.getAttribute("href") || "";
      if (!href || href.startsWith("#")) return;
      let target = href;
      try {
        target = href.startsWith("http") ? new URL(href).host : href.split("?")[0];
      } catch {
        /* keep the raw href */
      }
      trackUsage("link", target);
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  // Boot + handle OAuth callback & notification deep-links (`?tab=...`, `?gmail=connected`)
  useEffect(() => {
    setPushCaps(detectPushCapabilities());
    void ensureServiceWorkerRegistration().then(() => syncExistingPushSubscription());

    if (!sessionEmail) {
      bootedForRef.current = null;
      return;
    }
    if (bootedForRef.current === sessionEmail) return;
    bootedForRef.current = sessionEmail;

    const params = new URLSearchParams(window.location.search);
    const gmailParam = params.get("gmail");
    const gmailError = params.get("gmail_error");
    const tabParam = params.get("tab") as TabId | null;

    if (
      tabParam &&
      (sessionRole === "team"
        ? ["agenda", "alertas"].includes(tabParam)
        : ["agenda", "alertas", "pag", "admin"].includes(tabParam))
    ) {
      setTab(tabParam);
    }

    if (gmailParam || gmailError || tabParam) {
      window.history.replaceState({}, "", window.location.pathname);
    }

    if (gmailError) {
      setBannerError(t("Erro na conexão Google: {error}", { error: gmailError }));
    }

    if (Date.now() - lastPollRef.current < 5000 && gmailParam !== "connected") {
      return;
    }

    void fetchLive(false).then(async () => {
      if (gmailParam === "connected") {
        setBannerInfo(t("Gmail conectado! Subindo histórico completo dos últimos 60 dias…"));
        await triggerSync(true);
        setBannerInfo(null);
      }
    });
  }, [sessionEmail, sessionRole, fetchLive, triggerSync]);

  // Real-time stream: SSE (/api/events) + Supabase Realtime + Service Worker message bridge + 15s live poll
  useEffect(() => {
    if (!sessionEmail) return;

    // 1. SSE real-time stream
    const sse = new EventSource("/api/events");
    sse.addEventListener("update", () => {
      void fetchLive(false);
    });

    // 2. Supabase Realtime WebSocket subscription (works across Vercel serverless instances)
    const supaUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supaAnon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    const tenant = data?.user.tenant;
    const supaClient =
      supaUrl && supaAnon ? createClient(supaUrl, supaAnon) : null;
    const supaChannel = supaClient
      ? supaClient
          .channel("kd-sync-realtime")
          .on(
            "postgres_changes",
            {
              event: "*",
              schema: "public",
              table: "kd_sync_events",
              ...(tenant ? { filter: `id=eq.${tenant}` } : {}),
            },
            () => {
              void fetchLive(false);
            },
          )
          .subscribe()
      : null;

    // 3. Service Worker push bridge
    const onSwMessage = (ev: MessageEvent) => {
      if (ev.data?.type === "KD_PUSH_RECEIVED") {
        const p = ev.data.payload as { title?: string; body?: string; url?: string; tag?: string };
        const rawTab: TabId = p?.url?.includes("tab=pag")
          ? "pag"
          : p?.url?.includes("tab=agenda")
            ? "agenda"
            : "alertas";
        const targetTab: TabId =
          sessionRole === "team" && rawTab === "pag" ? "agenda" : rawTab;
        if (p?.title) {
          pushToast({
            id: p.tag || `sw-${Date.now()}`,
            title: p.title,
            body: p.body || "",
            color: "#e8a33d",
            targetTab,
          });
        }
        void fetchLive(false);
      } else if (ev.data?.type === "KD_NOTIFICATION_CLICK") {
        const urlStr = String(ev.data.url || "");
        if (urlStr.includes("tab=pag")) setTab(sessionRole === "team" ? "agenda" : "pag");
        else if (urlStr.includes("tab=agenda")) setTab("agenda");
        else setTab("alertas");
      }
    };
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.addEventListener("message", onSwMessage);
    }

    // 4. Active 60s foreground Gmail poll + 15s live cleaning timer tick
    const timer = setInterval(() => {
      const now = Date.now();
      setNowMs(now);
      if (
        document.visibilityState === "visible" &&
        data?.gmailConnected &&
        !syncing &&
        now - lastPollRef.current >= 60_000
      ) {
        void fetchLive(true);
      }
    }, 15_000);

    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        const now = Date.now();
        setNowMs(now);
        setPushCaps(detectPushCapabilities());
        if (now - lastPollRef.current > 20_000) {
          void fetchLive(Boolean(data?.gmailConnected));
        }
      }
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      sse.close();
      if (supaClient && supaChannel) {
        void supaClient.removeChannel(supaChannel);
      }
      if ("serviceWorker" in navigator) {
        navigator.serviceWorker.removeEventListener("message", onSwMessage);
      }
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [sessionEmail, sessionRole, data?.gmailConnected, data?.user.tenant, syncing, fetchLive, pushToast]);

  const todayParts = etParts(nowMs);

  useEffect(() => {
    setDismissedAlerts(readDismissedAlerts());
    try {
      setGmailCardDismissed(
        window.localStorage.getItem(GMAIL_CARD_DISMISSED_KEY) === "1",
      );
    } catch {
      /* storage unavailable */
    }
  }, []);

  // A new connection starts fresh: if Gmail is connected, forget an old dismissal.
  useEffect(() => {
    if (!data?.gmailConnected) return;
    try {
      window.localStorage.removeItem(GMAIL_CARD_DISMISSED_KEY);
    } catch {
      /* storage unavailable */
    }
    setGmailCardDismissed(false);
  }, [data?.gmailConnected]);

  const dismissGmailCard = useCallback(() => {
    setGmailCardDismissed(true);
    try {
      window.localStorage.setItem(GMAIL_CARD_DISMISSED_KEY, "1");
    } catch {
      /* storage unavailable */
    }
  }, []);

  const { alertBadgeCount, payBadgeCount } = useMemo(() => {
    if (!data) return { alertBadgeCount: 0, payBadgeCount: 0 };
    let aCount = 0;
    let pCount = 0;
    for (const item of data.AL) {
      if (dismissedAlerts[item.id]) continue;
      if (etParts(item.t).key !== todayParts.key) continue;
      if (!CRITICAL_ALERT_KINDS.has(item.k)) continue;
      const meta = ALERT_KIND_META[item.k];
      if (meta) aCount++;
      if (meta?.tab === "p") pCount++;
    }
    return { alertBadgeCount: aCount, payBadgeCount: pCount };
  }, [data, dismissedAlerts, todayParts.key]);

  useEffect(() => {
    if (!data) return;
    const badgeTotal = session?.role === "team" ? alertBadgeCount : alertBadgeCount + payBadgeCount;
    syncAppBadge(badgeTotal);
  }, [data, session?.role, alertBadgeCount, payBadgeCount]);

  useEffect(() => {
    if (session?.role === "team" && tab === "pag") {
      setTab("agenda");
    }
  }, [session?.role, tab]);

  // The platform admin lands on the owner dashboard, not on the schedule.
  const landedRef = useRef(false);
  useEffect(() => {
    if (landedRef.current || !data) return;
    landedRef.current = true;
    if (data.user.role === "admin" && (data.user.tenant || "default") === "default") {
      setTab("admin");
    }
  }, [data]);

  // The Admin tab only exists for the platform administrator.
  const platformTenant = (data?.user.tenant || "default") === "default";
  useEffect(() => {
    if (tab === "admin" && !platformTenant) {
      setTab("agenda");
    }
  }, [tab, platformTenant]);

  const handleDismissAlert = useCallback(
    (alertId: string) => {
      if (!alertId) return;
      setDismissedAlerts((prev) => {
        if (prev[alertId]) return prev;
        const keys = Object.keys(prev);
        const trimmed =
          keys.length >= 450
            ? Object.fromEntries(keys.slice(-400).map((k) => [k, 1 as const]))
            : { ...prev };
        const next: Record<string, 1> = { ...trimmed, [alertId]: 1 };
        try {
          window.localStorage.setItem(DISMISSED_ALERTS_KEY, JSON.stringify(Object.keys(next)));
        } catch {
          /* ignore */
        }

        let remaining = 0;
        if (data) {
          const todayKey = etParts(nowMs).key;
          for (const item of data.AL) {
            if (next[item.id]) continue;
            if (etParts(item.t).key !== todayKey) continue;
            if (!CRITICAL_ALERT_KINDS.has(item.k)) continue;
            const meta = ALERT_KIND_META[item.k];
            if (meta) remaining++;
          }
        }
        syncAppBadge(remaining);
        void closeAlertNotifications(alertId, remaining === 0);
        return next;
      });
    },
    [data, nowMs],
  );

  async function handleSaveManualPay(key: string, entry: ManualPaymentEntry | null) {
    const res = await fetch("/api/ops/pay", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ key, entry }),
    });
    if (res.ok) {
      const json = (await res.json()) as {
        paidManual: Record<string, ManualPaymentEntry>;
      };
      setData((prev) => (prev ? { ...prev, paidManual: json.paidManual } : prev));
    }
  }

  async function handleToggleHide(key: string, hide: boolean) {
    const res = await fetch("/api/ops/hide", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ key, hide }),
    });
    if (res.ok) {
      const json = (await res.json()) as {
        hiddenBookings: Record<string, 1 | -1>;
      };
      setData((prev) =>
        prev ? { ...prev, hiddenBookings: json.hiddenBookings } : prev,
      );
    }
  }

  async function handleSetConfirmation(
    key: string,
    status: "pending" | "confirmed" | "cancelled",
  ) {
    const previous = data?.confirmations ?? {};
    const optimistic = { ...previous };
    if (status === "pending") {
      delete optimistic[key];
    } else {
      optimistic[key] = {
        status,
        by: session?.email ?? "",
        at: Date.now(),
      };
    }
    setData((prev) => (prev ? { ...prev, confirmations: optimistic } : prev));

    const res = await fetch("/api/ops/confirm", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ key, status }),
    });
    if (!res.ok) {
      setData((prev) => (prev ? { ...prev, confirmations: previous } : prev));
      pushToast({
        id: `confirm-err-${Date.now()}`,
        title: t("Não foi possível salvar"),
        body: t("A confirmação voltou ao estado anterior. Tente de novo."),
        color: "#D93636",
        targetTab: "agenda",
      });
      return;
    }

    const json = (await res.json()) as {
      confirmation: BookingConfirmation | null;
    };
    setData((prev) => {
      if (!prev) return prev;
      const next = { ...prev.confirmations };
      if (json.confirmation) next[key] = json.confirmation;
      else delete next[key];
      return { ...prev, confirmations: next };
    });
  }

  async function handleSaveRecurring(items: RecurringRule[]) {
    const res = await fetch("/api/config/recurring", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ items }),
    });
    if (!res.ok) throw new Error(t("Erro ao salvar recorrentes"));
    await fetchLive(false);
  }

  async function handleUpdateCommission(commissionPct: number) {
    const res = await fetch("/api/ops/crm", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ commissionPct }),
    });
    if (res.ok) {
      const json = (await res.json()) as { commissionPct: number };
      setData((prev) => (prev ? { ...prev, commissionPct: json.commissionPct } : prev));
    }
  }

  async function handleDisconnectGmail() {
    await fetch("/api/auth/google/disconnect", { method: "POST" });
    await fetchLive(false);
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    viewStackRef.current = [];
    setScreen("tabs");
    setSession(null);
    setData(null);
  }

  async function handleEnablePush(forceNew = false) {
    const res = await enablePushNotifications(forceNew);
    setPushCaps(detectPushCapabilities());
    if (res.ok) {
      setPushBannerDismissed(true);
      pushToast({
        id: `push-ok-${Date.now()}`,
        title: forceNew
          ? t("Push reativado neste aparelho")
          : t("Notificações em tempo real ativadas"),
        body: forceNew
          ? t("A inscrição foi renovada e volta a receber alertas.")
          : t("Todo novo alerta ou pagamento aparecerá automaticamente aqui e no seu aparelho."),
        color: "#1F9D5A",
        targetTab: "alertas",
      });
    }
    return res;
  }

  async function handleTestPush() {
    await fetch("/api/push/test", { method: "POST" });
  }

  async function handleSendBroadcast(payload: {
    title: string;
    message: string;
    audience: "team" | "all";
    scope?: "tenant" | "platform";
  }): Promise<{
    sent: number;
    totalTargets: number;
    tenants?: number;
    whatsapp?: { configured: boolean; ok: boolean; error?: string };
  }> {
    const res = await fetch("/api/push/broadcast", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = (await res.json()) as {
      ok?: boolean;
      error?: string;
      sent?: number;
      totalTargets?: number;
      tenants?: number;
      whatsapp?: { configured: boolean; ok: boolean; error?: string };
    };
    if (!res.ok || !json.ok) {
      throw new Error(json.error || t("Não foi possível enviar o aviso."));
    }
    await fetchLive(false);
    return {
      sent: json.sent || 0,
      totalTargets: json.totalTargets || 0,
      tenants: json.tenants,
      whatsapp: json.whatsapp,
    };
  }

  const handleSplashComplete = useCallback(() => {
    setSplashActive(false);
  }, []);

  if (splashActive) {
    return (
      <SplashLaunchScreen durationMs={3000} onComplete={handleSplashComplete} />
    );
  }

  if (!session) {
    return (
      <LoginScreen
        onSuccess={(user) => {
          setSession(user);
          setTab("agenda");
          viewStackRef.current = [];
          setScreen("tabs");
          setNavDir("forward");
          setLoading(true);
          setSplashActive(true);
          void fetchLive(true);
        }}
      />
    );
  }

  if (trialLock?.locked) {
    return (
      <TrialLockScreen
        email={session.email}
        trialEndsAt={trialLock.trialEndsAt}
        onSignOut={handleLogout}
      />
    );
  }

  const isAdmin = session.role === "admin";
  const isPlatformAdmin =
    isAdmin && (data?.user.tenant || "default") === "default";
  const allBookings = data ? Object.values(data.O) : [];
  const gmailConnected = Boolean(data?.gmailConnected);
  const headerStatus = isPlatformAdmin
    ? t("Painel do proprietário")
    : !isAdmin
      ? t("Ao vivo")
      : syncing
        ? t("Sincronizando Gmail…")
        : data?.lastSyncStatus === "error"
          ? t("Falha ao sincronizar")
          : gmailConnected
            ? t("Ao vivo")
            : t("Gmail pendente");

  const tabLabels: Record<TabId, string> = {
    agenda: t("Agenda"),
    alertas: t("Alertas"),
    pag: t("Caixa"),
    admin: t("Admin"),
  };

  return (
    <div className="kd-app-shell h-[100dvh] w-full overflow-hidden kd-app-bg text-[var(--kd-ink)] flex flex-col">
      <div className="w-full max-w-[520px] mx-auto h-full flex flex-col bg-transparent sm:shadow-2xl sm:border-x sm:border-[var(--kd-border)] overflow-hidden relative">
        <div className="kd-atmosphere" aria-hidden="true" />

        {screen === "tabs" ? (
          <header className="kd-app-header relative flex-none z-30 kd-glass-header text-white pt-[max(10px,env(safe-area-inset-top))] pb-3">
            <div className="px-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 min-w-0">
                  <BrandMarkIcon className="w-9 h-9 rounded-[8px] shrink-0 shadow-sm" />
                  <div className="min-w-0">
                    <span className="kd-headline block text-lg leading-none text-white">
                      KoalaDash
                    </span>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      {!isAdmin ? (
                        <span className="px-1.5 py-0.5 rounded-full bg-[#e8a33d]/20 border border-[#e8a33d]/40 text-[#f2bd6b] text-[9px] font-extrabold uppercase tracking-wider leading-none">
                          {t("Equipe")}
                        </span>
                      ) : null}
                      <p className="kd-label text-[#f7d9a8] truncate">{headerStatus}</p>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 flex-none">
                  <button
                    type="button"
                    onClick={openSettings}
                    aria-label={t("Abrir configurações")}
                    className="kd-icon-btn relative"
                  >
                    <Settings className="w-[19px] h-[19px]" aria-hidden="true" />
                    {!gmailConnected && isAdmin ? (
                      <span className="w-2.5 h-2.5 rounded-full bg-[#e2701a] border-2 border-[#071f19] absolute -top-0.5 -right-0.5" />
                    ) : null}
                  </button>
                </div>
              </div>
            </div>
          </header>
        ) : null}

        <main
          ref={mainScrollRef}
          onTouchStart={handlePullStart}
          onTouchMove={handlePullMove}
          onTouchEnd={handlePullEnd}
          onTouchCancel={handlePullCancel}
          className={`kd-main-scroll relative flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-x-none overscroll-y-contain kd-scroll-region px-4 pb-6 ${screen === "tabs" ? "pt-4" : "pt-0"}`}
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 z-10 flex justify-center"
            style={{
              opacity: pullRefreshing ? 1 : Math.min(1, pullDistance / 64),
              transform: `translate3d(0, ${pullDistance - 48}px, 0)`,
              transition: pullStartRef.current
                ? "none"
                : "transform 220ms cubic-bezier(0.22, 1, 0.36, 1), opacity 180ms ease",
            }}
          >
            <span className="w-9 h-9 rounded-full bg-[var(--kd-surface)] border border-[var(--kd-border)] shadow-md flex items-center justify-center text-[#f2bd6b]">
              {pullRefreshing ? (
                <RefreshCw className="w-4 h-4 animate-spin" />
              ) : (
                <ArrowDown
                  className={`w-4 h-4 transition-transform duration-200 ${
                    pullDistance >= 64 ? "rotate-180" : ""
                  }`}
                />
              )}
            </span>
          </div>
          <span role="status" aria-live="polite" className="sr-only">
            {pullRefreshing ? t("Atualizando…") : ""}
          </span>
          <div
            className="space-y-4"
            style={{
              transform: `translate3d(0, ${pullDistance}px, 0)`,
              transition: pullStartRef.current
                ? "none"
                : "transform 220ms cubic-bezier(0.22, 1, 0.36, 1)",
              willChange: pullDistance > 0 ? "transform" : undefined,
            }}
          >
            {liveToasts.length > 0 ? (
              <div role="status" aria-live="polite" className="space-y-2">
                {liveToasts.map((toast) => (
                  <div
                    key={toast.id}
                    style={{ borderLeftColor: toast.color }}
                    className="kd-toast-enter rounded-[20px] bg-[#103a2f] text-white border border-[#e8a33d]/40 border-l-[6px] p-3.5 shadow-xl flex items-start justify-between gap-2.5"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        switchTab(toast.targetTab);
                        setLiveToasts((prev) => prev.filter((t) => t.id !== toast.id));
                      }}
                      className="flex-1 text-left min-w-0"
                    >
                      <div className="min-w-0">
                        <b className="block text-xs font-bold leading-snug">
                          {toast.title}
                        </b>
                        {toast.body ? (
                          <span className="block text-[11.5px] text-[#d8e8df] mt-0.5">
                            {toast.body}
                          </span>
                        ) : null}
                      </div>
                    </button>
                    <button
                      type="button"
                      aria-label={t("Dispensar alerta")}
                      onClick={() =>
                        setLiveToasts((prev) => prev.filter((t) => t.id !== toast.id))
                      }
                      className="w-11 h-11 -mr-1 -mt-1 rounded-full flex items-center justify-center text-[#9fc0b1] flex-none"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            ) : null}

            {!pushBannerDismissed ? (
              <NotificationPromptBanner
                caps={pushCaps}
                onEnablePush={handleEnablePush}
                onDismiss={() => setPushBannerDismissed(true)}
              />
            ) : null}

            {bannerInfo ? (
              <div className="rounded-[20px] bg-[#103a2f] text-white px-4 py-3 text-xs font-semibold flex items-center gap-2.5 shadow-sm border border-[#e8a33d]/40">
                <RefreshCw className="w-4 h-4 text-[#e8a33d] animate-spin flex-none" />
                <span>{bannerInfo}</span>
              </div>
            ) : null}

            {bannerError || data?.lastSyncError ? (
              <div className="rounded-[20px] bg-[#d93636]/10 border border-[#d93636]/30 text-[#ffb4ab] px-3.5 py-2.5 text-xs font-medium flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <AlertTriangle className="w-4 h-4 flex-none" aria-hidden="true" />
                  <span className="truncate">{bannerError || data?.lastSyncError}</span>
                </div>
                {session.role === "admin" ? (
                  <button
                    type="button"
                    onClick={openSettings}
                    className="flex-none font-bold underline"
                  >
                    {t("Configurar")}
                  </button>
                ) : null}
              </div>
            ) : null}

            {!loading && session.role === "admin" && !isPlatformAdmin && !gmailConnected && !gmailCardDismissed ? (
              <div className="kd-glass-card p-5 space-y-3 relative">
                <button
                  type="button"
                  onClick={dismissGmailCard}
                  aria-label={t("Dispensar aviso do Gmail")}
                  className="absolute top-1.5 right-1.5 w-10 h-10 rounded-full flex items-center justify-center text-[var(--kd-muted)] hover:text-[var(--kd-ink)] kd-press"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
                <div className="flex items-start gap-3 pr-8">
                  <BrandMarkIcon className="w-10 h-10 rounded-xl flex-none" />
                  <div>
                    <h2 className="kd-headline text-[var(--kd-ink)]">
                      {t("Conecte o Gmail para subir os dados ao vivo")}
                    </h2>
                    <p className="kd-body-sm text-[var(--kd-muted)] mt-1">
                      {t("Autorize a conta Gmail da sua empresa com o Google uma única vez. Assim que conectar, todas as limpezas, alertas, Square, Venmo e reviews sobem automaticamente.")}
                    </p>
                  </div>
                </div>
                <a
                  href="/api/auth/google"
                  className="w-full min-h-[48px] rounded-full bg-white text-[#103a2f] font-bold text-sm flex items-center justify-center gap-2.5 shadow-md kd-press"
                >
                  <GoogleLogoIcon className="w-5 h-5" />
                  {t("Logar com Google e Sincronizar")}
                </a>
              </div>
            ) : null}

            {loading ? (
              <div className="space-y-2.5">
                {[1, 2, 3, 4].map((i) => (
                  <div
                    key={i}
                    className="h-24 rounded-[20px] bg-[var(--kd-surface)] border border-[var(--kd-border)] animate-pulse"
                  />
                ))}
              </div>
            ) : data ? (
              <TabErrorBoundary
                resetKey={screen === "tabs" ? tab : screen}
                onReset={() => switchTab("agenda")}
              >
                <div
                  key={`${screen}-${screen === "tabs" ? tab : ""}`}
                  className={navDir === "back" ? "kd-screen-enter-back" : "kd-screen-enter"}
                >
                  {screen === "tabs" ? (
                    <>
                      {tab === "agenda" ? (
                        <AgendaView
                          role={session.role}
                          selectedDay={selectedDay}
                          bookingsByKey={data.O}
                          events={data.EV}
                          alerts={data.AL}
                          teams={data.teams}
                          paidManual={data.paidManual}
                          hiddenBookings={data.hiddenBookings}
                          confirmations={data.confirmations}
                          gmailConnected={gmailConnected}
                          nowMs={nowMs}
                          onSaveManualPay={handleSaveManualPay}
                          onToggleHide={handleToggleHide}
                          onSetConfirmation={handleSetConfirmation}
                          onRetrySync={() => triggerSync(true)}
                          syncing={syncing}
                          hasMessages={(data.messageCount ?? 0) > 0}
                        />
                      ) : null}

                      {tab === "alertas" ? (
                        <AlertsAndPaymentsView
                          mode="alertas"
                          alerts={data.AL}
                          bookingsByKey={data.O}
                          hiddenBookings={data.hiddenBookings}
                          dismissedAlerts={dismissedAlerts}
                          onDismissAlert={handleDismissAlert}
                          paidManual={data.paidManual}
                          nowMs={nowMs}
                          isAdmin={isAdmin}
                          canBroadcastPlatform={isPlatformAdmin}
                          onSendBroadcast={handleSendBroadcast}
                        />
                      ) : null}

                      {isAdmin && tab === "pag" ? (
                        <FinancialHubView
                          alerts={data.AL}
                          bookingsByKey={data.O}
                          events={data.EV}
                          teams={data.teams}
                          hiddenBookings={data.hiddenBookings}
                          dismissedAlerts={dismissedAlerts}
                          onDismissAlert={handleDismissAlert}
                          paidManual={data.paidManual}
                          commissionPct={data.commissionPct ?? 50}
                          nowMs={nowMs}
                          onSaveManualPay={handleSaveManualPay}
                          onUpdateCommission={handleUpdateCommission}
                        />
                      ) : null}

                      {isPlatformAdmin && tab === "admin" ? (
                        <AdminDashboardView />
                      ) : null}

                    </>
                  ) : screen === "settings" ? (
                    <SettingsView
                      onBack={goBack}
                      backLabel={tabLabels[tab]}
                      userEmail={session.email}
                      role={session.role}
                      gmailConnected={gmailConnected}
                      gmailEmail={data.gmailEmail}
                      lastSyncAt={data.lastSyncAt}
                      canConnectGmail={!isPlatformAdmin}
                      pushCaps={pushCaps}
                      recurring={data.recurring}
                      onEnablePush={handleEnablePush}
                      onTestPush={handleTestPush}
                      onTriggerFullSync={() => triggerSync(true)}
                      onDisconnectGmail={handleDisconnectGmail}
                      onSaveRecurring={handleSaveRecurring}
                      onLogout={handleLogout}
                    />
                  ) : null}
                </div>
              </TabErrorBoundary>
            ) : null}
          </div>
        </main>

        {screen === "tabs" ? (
          <nav
            aria-label={t("Seções")}
            onPointerDown={primeNavAudio}
            className="kd-bottom-nav relative flex-none z-40 w-full px-3 pt-1 pb-[max(10px,env(safe-area-inset-bottom))]"
          >
            <div
              data-tabs={isPlatformAdmin ? "1" : isAdmin ? "3" : "2"}
              className={`mx-auto max-w-[358px] grid ${isPlatformAdmin ? "grid-cols-1" : isAdmin ? "grid-cols-3" : "grid-cols-2"} gap-0.5 p-1.5 rounded-full border border-[#2a7159]/55 bg-[#103a2f]/85 backdrop-blur-2xl shadow-[0_14px_34px_rgba(0,10,16,0.6),inset_0_1px_0_rgba(255,255,255,0.18)]`}
            >
              {(isPlatformAdmin
                ? ([
                    { id: "admin", label: t("Admin"), Icon: Users, badge: 0 },
                  ] as const)
                : isAdmin
                  ? ([
                      { id: "agenda", label: t("Agenda"), Icon: CalendarDays, badge: 0 },
                      { id: "alertas", label: t("Alertas"), Icon: Bell, badge: alertBadgeCount },
                      { id: "pag", label: t("Caixa"), Icon: Banknote, badge: payBadgeCount },
                    ] as const)
                  : ([
                      { id: "agenda", label: t("Agenda"), Icon: CalendarDays, badge: 0 },
                      { id: "alertas", label: t("Alertas"), Icon: Bell, badge: alertBadgeCount },
                    ] as const)
              ).map(({ id, label, Icon, badge }) => {
                const active = tab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    aria-current={active ? "page" : undefined}
                    onClick={() => {
                      playNavClickSound();
                      switchTab(id);
                      mainScrollRef.current?.scrollTo({ top: 0, behavior: "smooth" });
                    }}
                    className={`kd-tab-button relative min-h-[48px] py-1.5 px-1 flex flex-col items-center justify-center gap-0.5 rounded-full border kd-label kd-tap-sm transition-colors ${
                      active
                        ? "bg-[#e8a33d]/20 text-[#f2bd6b] border-[#e8a33d]/35"
                        : "text-[#9fc0b1] border-transparent"
                    }`}
                  >
                    <div
                      className={`relative transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                        active ? "scale-105" : "scale-100"
                      }`}
                    >
                      <Icon className="w-5 h-5" aria-hidden="true" />
                      {badge > 0 ? (
                        <span className="absolute -top-1.5 -right-2.5 min-w-[17px] h-[17px] px-1 rounded-full bg-[#d93636] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                          {badge}
                        </span>
                      ) : null}
                    </div>
                    <span className="kd-tab-label">{label}</span>
                  </button>
                );
              })}
            </div>
          </nav>
        ) : null}
      </div>
    </div>
  );
}
