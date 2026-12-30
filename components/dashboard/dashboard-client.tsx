"use client";

import { OrderAlertsCard } from "@/components/dashboard/order-alerts-card";
import { LowStockCard } from "@/components/dashboard/low-stock-card";
import { daysUntil, effectivePlanId, formatLimit, formatPlanDate, getPlan, hasOrderAlerts, hasSalesSummary, planLimits, showsBranding } from "@/lib/plans";
import { SalesSummary } from "@/components/dashboard/sales-summary";
import { FirstOrderChecklist } from "@/components/dashboard/first-order-checklist";
import { UpgradeMoment } from "@/components/dashboard/upgrade-moment";
import { VerifiedCard } from "@/components/dashboard/verified-card";
import { ColourCard } from "@/components/dashboard/colour-card";
import { VerifyEmailBanner } from "@/components/dashboard/verify-email-banner";
import { OrderDatesCard } from "@/components/dashboard/order-dates-card";
import { BottomNav } from "@/components/dashboard/nav/bottom-nav";
import { MoreSheet } from "@/components/dashboard/nav/more-sheet";
import { DEFAULT_SECTION, SECTION_TITLES, toSection, type Section } from "@/components/dashboard/nav/sections";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, memo } from "react";

import { BRAND_NAME } from "@/lib/brand";
import { createBrowserSupabaseClient } from "@/lib/supabase/browser";
import { Button } from "@/components/ui/button";

import { CreateStoreForm } from "@/components/dashboard/create-store-form";
import StoreSettingsForm from "@/components/dashboard/store-settings-form";
import ProductManager from "@/components/dashboard/product-manager";
import CategoryManager from "@/components/dashboard/category-manager";
import ServiceManager from "@/components/dashboard/service-manager";
import PromoManager from "@/components/dashboard/promo-manager";
import PaymentManager from "@/components/dashboard/payment-manager";
import { OrderManager } from "@/components/dashboard/order-manager";
import { UpgradeManager } from "@/components/dashboard/upgrade-manager";
import { Bell, Plus } from "lucide-react";

// Simple loading component for tab content

import type {
  DashboardProduct,
  DashboardStore,
  DashboardCategory,
  DashboardService,
  DashboardPromo,
  DashboardPayment,
} from "@/components/dashboard/types";

type Props = {
  userId: string;
  /** False only for sellers who signed up and haven't clicked the email link yet. */
  emailVerified?: boolean;
  userEmail: string;
  store: DashboardStore | null;
  products: DashboardProduct[];
  categories: DashboardCategory[];
  services: DashboardService[];
  promos: DashboardPromo[];
  payments: DashboardPayment[];
  subscription: { plan: string; status: string; end_date?: string | null; paid_plan?: string; is_trial?: boolean; free_alerts?: boolean };
  productsCount: number;
  ordersCount?: number;
  newestOrderAt?: string | null;
};



function DashboardClientComponent({
  userId,
  emailVerified = true,
  userEmail,
  store,
  products,
  categories,
  productsCount,
  ordersCount = 0,
  newestOrderAt = null,
  services,
  promos,
  payments,
  subscription: serverSubscription,
}: Props) {
  const searchParams = useSearchParams();
  const [activeTab, setActiveTab] = useState<Section>(() => toSection(searchParams.get("tab")) ?? DEFAULT_SECTION);
  // Sections load the first time they're opened, then stay ready (hidden),
  // so switching back is instant and keeps filters, forms and scroll.
  const [visited, setVisited] = useState<Set<Section>>(() => new Set([toSection(searchParams.get("tab")) ?? DEFAULT_SECTION]));
  const [moreOpen, setMoreOpen] = useState(false);
  const scrollBySection = useRef<Partial<Record<Section, number>>>({});
  const activeRef = useRef(activeTab);
  activeRef.current = activeTab;

  const show = useCallback((section: Section) => {
    scrollBySection.current[activeRef.current] = window.scrollY;
    setActiveTab(section);
    setVisited((v) => (v.has(section) ? v : new Set(v).add(section)));
    requestAnimationFrame(() => window.scrollTo({ top: scrollBySection.current[section] ?? 0 }));
  }, []);

  /** Switch section without asking the server: only the address bar changes. */
  const handleTabChange = useCallback((value: string) => {
    const section = toSection(value);
    if (!section) return;
    setMoreOpen(false);
    if (section === activeRef.current) {
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    show(section);
    window.history.pushState(null, "", `/dashboard?tab=${section}`);
  }, [show]);

  // Phone/browser back and forward move between sections.
  useEffect(() => {
    const onPop = () => {
      const section = toSection(new URLSearchParams(window.location.search).get("tab")) ?? DEFAULT_SECTION;
      setMoreOpen(false);
      if (section !== activeRef.current) show(section);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [show]);

  // Links to /dashboard?tab=… inside the dashboard switch sections instantly
  // instead of reloading the page.
  const onLinkClick = useCallback((e: React.MouseEvent) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = (e.target as HTMLElement).closest("a");
    if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
    const url = new URL(a.href, window.location.href);
    if (url.origin !== window.location.origin || url.pathname !== "/dashboard") return;
    const section = toSection(url.searchParams.get("tab"));
    if (!section) return;
    e.preventDefault();
    handleTabChange(section);
  }, [handleTabChange]);

  const openOrderDates = useCallback(() => {
    handleTabChange("settings");
    setTimeout(() => document.getElementById("order-dates")?.scrollIntoView({ behavior: "smooth", block: "start" }), 80);
  }, [handleTabChange]);

  const [clientSubscription, setClientSubscription] = useState<typeof serverSubscription | null>(null);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notificationOpen, setNotificationOpen] = useState(false);
  const [highlightedIds, setHighlightedIds] = useState<Set<string>>(new Set());

  // "isPaid" gates the in-page new-order alert: plans with order alerts, plus
  // sellers who had alerts before they became a paid feature.
  const subNow = clientSubscription ?? serverSubscription;
  const isPaid = hasOrderAlerts(subNow?.plan, subNow?.free_alerts);
  const salesAllowed = hasSalesSummary(subNow?.plan);


  const [counts, setCounts] = useState<{
    products: number;
    services: number;
    promos: number;
    categories: number;
    payments: number;
  }>({ products: 0, services: 0, promos: 0, categories: 0, payments: 0 });
  const [countsLoaded, setCountsLoaded] = useState(false);




  // Latest plan flag for the live-order handler below, without re-running it.
  const isPaidRef = useRef(isPaid);
  isPaidRef.current = isPaid;

  // Load the plan and recent notifications once, and keep one live connection
  // for new orders. This used to depend on clientSubscription, which it also
  // set, so it re-ran in a loop: about 6 requests a second while the
  // dashboard was open, and the live connection was rebuilt each time.
  useEffect(() => {
    const supabase = createBrowserSupabaseClient();

    const fetchSubscription = async () => {
      const { data: subRow } = await supabase
        .from("subscriptions")
        .select("plan, status, end_date, is_trial, free_alerts")
        .eq("user_id", userId)
        .maybeSingle();

      if (subRow) {
        // An expired or ended paid plan counts as Free.
        const next = {
          plan: effectivePlanId(subRow),
          status: subRow.status as string,
          end_date: (subRow.end_date as string | null) ?? null,
          paid_plan: subRow.plan as string,
          is_trial: Boolean(subRow.is_trial),
          free_alerts: Boolean(subRow.free_alerts),
        };
        setClientSubscription((prev) =>
          prev && prev.plan === next.plan && prev.status === next.status && prev.end_date === next.end_date
            && prev.is_trial === next.is_trial && prev.free_alerts === next.free_alerts
            ? prev
            : next,
        );
      }
    };

    const fetchNotifications = async () => {
      const { data } = await supabase
        .from('notifications')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(20);
      setNotifications(data || []);
      setUnreadCount((data || []).filter(n => !n.read).length);
    };

    // Re-check the plan when the seller comes back (they may have just paid),
    // at most once a minute.
    let lastCheck = Date.now();
    const handleFocus = () => {
      if (Date.now() - lastCheck < 60_000) return;
      lastCheck = Date.now();
      fetchSubscription();
    };

    fetchSubscription();
    fetchNotifications();

    // Live notifications for new orders
    const notificationChannel = supabase
      .channel(`notifications-${userId}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${userId}` }, (payload: any) => {
        setNotifications(prev => [payload.new, ...prev]);
        setUnreadCount(prev => prev + 1);

        // Play sound on order arrival (like WooCommerce)
        const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
        audioContext.resume().then(() => {
          const oscillator = audioContext.createOscillator();
          const gainNode = audioContext.createGain();

          oscillator.connect(gainNode);
          gainNode.connect(audioContext.destination);

          oscillator.type = 'triangle';
          oscillator.frequency.setValueAtTime(1500, audioContext.currentTime); // Sharp ding
          oscillator.frequency.setValueAtTime(1200, audioContext.currentTime + 0.1); // Bell ring
          oscillator.frequency.setValueAtTime(800, audioContext.currentTime + 0.3); // Sustain
          oscillator.frequency.setValueAtTime(600, audioContext.currentTime + 0.6); // Tail
          gainNode.gain.setValueAtTime(0.7, audioContext.currentTime); // Loud attack
          gainNode.gain.exponentialRampToValueAtTime(0.1, audioContext.currentTime + 1.2); // Fade out

          oscillator.start(audioContext.currentTime);
          oscillator.stop(audioContext.currentTime + 1.2); // 1.2s duration
        }).catch(err => console.warn('Audio on arrival failed:', err));

        // Desktop notification while the dashboard is open, unless this device
        // already gets push order alerts (which would show the same order twice).
        if (isPaidRef.current && 'Notification' in window && Notification.permission === 'granted') {
          const show = () => new Notification(payload.new.title, { body: payload.new.message, icon: '/icons/icon-192.png' });
          if ('serviceWorker' in navigator) {
            navigator.serviceWorker.getRegistration()
              .then(reg => reg?.pushManager.getSubscription())
              .then(sub => { if (!sub) show(); })
              .catch(show);
          } else {
            show();
          }
        }
      })
      .subscribe();

    window.addEventListener('focus', handleFocus);

    return () => {
      window.removeEventListener('focus', handleFocus);
      supabase.removeChannel(notificationChannel);
    };
  }, [userId]);

  useEffect(() => {
    // Check if current usage exceeds subscription limits
    const checkLimits = async () => {
      if (!store?.id) return;

      const supabase = createBrowserSupabaseClient();

      // Fetch current counts
      const [productsRes, servicesRes, promosRes, categoriesRes, paymentsRes] = await Promise.all([
        supabase.from('products').select('id', { count: 'exact', head: true }).eq('store_id', store.id),
        supabase.from('services').select('id', { count: 'exact', head: true }).eq('store_id', store.id),
        supabase.from('promo_codes').select('id', { count: 'exact', head: true }).eq('store_id', store.id),
        supabase.from('categories').select('id', { count: 'exact', head: true }).eq('store_id', store.id),
        supabase.from('payments').select('id', { count: 'exact', head: true }).eq('store_id', store.id),
      ]);

      setCounts({
        products: productsRes.count || 0,
        services: servicesRes.count || 0,
        promos: promosRes.count || 0,
        categories: categoriesRes.count || 0,
        payments: paymentsRes.count || 0,
      });
      setCountsLoaded(true);
    };

    checkLimits();

    // Listen for upgrade navigation events
    const handleUpgradeNavigation = () => handleTabChange('upgrade');
    window.addEventListener('navigate-to-upgrade', handleUpgradeNavigation);

    return () => {
      window.removeEventListener('navigate-to-upgrade', handleUpgradeNavigation);
    };
  }, [store?.id, handleTabChange]);

  const subscription = clientSubscription || serverSubscription;

  // Limits come from lib/plans.ts, the same source as the upgrade page.
  const effectivePlan = (clientSubscription ?? serverSubscription)?.plan || 'free';
  const limits = planLimits(effectivePlan);
  const limitExceeded = useMemo(() => {
    if (!clientSubscription) return {};
    return {
      products: counts.products > limits.products,
      services: counts.services > limits.services,
      promos: counts.promos > limits.promos,
      categories: counts.categories > limits.categories,
      payments: counts.payments > limits.payments,
    };
  }, [counts, clientSubscription, limits]);

  const hasExceededLimits = Object.values(limitExceeded).some(exceeded => exceeded);
  const newOrderAlerts = useMemo(() => notifications.filter((n) => !n.read && n.type === 'new_order').length, [notifications]);
  const closeMore = useCallback(() => setMoreOpen(false), []);

  return (
    <div className="space-y-6 pb-28" onClickCapture={onLinkClick}>
      {(() => {
        // Renewal notices: last 7 days of a paid plan, or a paid plan that has ended.
        const sub = clientSubscription;
        if (!sub) return null;
        const paidName = getPlan(sub.paid_plan).name;
        const what = sub.is_trial ? `${paidName} trial` : `${paidName} plan`;
        const left = daysUntil(sub.end_date);
        if (sub.plan !== 'free' && sub.end_date && left !== null && left <= 7) {
          return (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 dark:border-amber-800 dark:bg-amber-950">
              <h3 className="font-semibold text-amber-900 dark:text-amber-100">
                Your {what} ends {left <= 0 ? 'today' : left === 1 ? 'tomorrow' : `in ${left} days`} ({formatPlanDate(sub.end_date)})
              </h3>
              <p className="mt-1 text-sm text-amber-800 dark:text-amber-200">
                {sub.is_trial ? 'Upgrade' : 'Renew'} to keep order alerts on your phone, your sales summary and no &ldquo;Powered by NodeBN&rdquo; branding. Your store keeps taking orders either way.
              </p>
              <Button size="sm" className="mt-3" asChild>
                <a href="/dashboard?tab=upgrade">{sub.is_trial ? 'See plans' : 'Renew plan'}</a>
              </Button>
            </div>
          );
        }
        if (sub.plan === 'free' && sub.paid_plan && sub.paid_plan !== 'free') {
          return (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-900">
              <h3 className="font-semibold">
                Your {what} has ended{sub.end_date ? ` (${formatPlanDate(sub.end_date)})` : ''}
              </h3>
              <p className="mt-1 text-sm text-muted-foreground">
                Your store is on the Free plan now and still takes orders. {sub.is_trial ? 'Upgrade' : 'Renew'} to get your {paidName} features back.
              </p>
              <Button size="sm" className="mt-3" asChild>
                <a href="/dashboard?tab=upgrade">{sub.is_trial ? 'See plans' : 'Renew plan'}</a>
              </Button>
            </div>
          );
        }
        return null;
      })()}

      {store && !emailVerified ? <VerifyEmailBanner email={userEmail} /> : null}

      {store && !services.some((sv) => sv.is_active) && (
        <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-4 dark:border-red-900 dark:bg-red-950/50">
          <p className="font-semibold text-red-900 dark:text-red-100">🚚 Customers can&apos;t order yet</p>
          <p className="mt-1 text-sm text-red-800 dark:text-red-200">
            Add at least one way customers get their order (pickup, delivery or online delivery). Checkout can&apos;t finish without one.
          </p>
          {activeTab !== 'services' && (
            <Button size="sm" className="mt-3" asChild>
              <a href="/dashboard?tab=services">Add delivery or pickup</a>
            </Button>
          )}
        </div>
      )}

      {clientSubscription && hasExceededLimits && (
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 dark:bg-amber-950 dark:border-amber-800">
          <div className="flex items-start gap-3">
            <div className="text-amber-600 dark:text-amber-400">
              <span className="text-2xl">⚠️</span>
            </div>
            <div className="flex-1">
              <h3 className="text-lg font-semibold text-amber-900 dark:text-amber-100">
                You&apos;re over your {getPlan(effectivePlan).name} plan&apos;s limits
              </h3>
              <p className="text-amber-800 dark:text-amber-200 mb-3">
                Your store still takes orders as normal. You can&apos;t add more of these until you remove some or upgrade:
              </p>
              <ul className="space-y-1 text-sm text-amber-800 dark:text-amber-200">
                {limitExceeded.products && <li>• Products: {counts.products} of {formatLimit(limits.products)} (remove {counts.products - limits.products} or upgrade)</li>}
                {limitExceeded.services && <li>• Delivery options: {counts.services} of {formatLimit(limits.services)} (remove {counts.services - limits.services} or upgrade)</li>}
                {limitExceeded.promos && <li>• Promo codes: {counts.promos} of {formatLimit(limits.promos)} (remove {counts.promos - limits.promos} or upgrade)</li>}
                {limitExceeded.categories && <li>• Categories: {counts.categories} of {formatLimit(limits.categories)} (remove {counts.categories - limits.categories} or upgrade)</li>}
                {limitExceeded.payments && <li>• Payment methods: {counts.payments} of {formatLimit(limits.payments)} (remove {counts.payments - limits.payments} or upgrade)</li>}
              </ul>
              <div className="mt-3">
                <Button variant="outline" size="sm" asChild>
                  <a href="/dashboard?tab=upgrade">See plans</a>
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-sm text-muted-foreground">
            {store?.name ?? BRAND_NAME}
            {clientSubscription ? (
              <span className="ml-2 rounded-full bg-zinc-900 px-2 py-0.5 text-[11px] font-semibold text-white dark:bg-white dark:text-zinc-900">
                {getPlan(clientSubscription.plan).name}{clientSubscription.is_trial && clientSubscription.plan !== 'free' ? ' trial' : ''}
              </span>
            ) : null}
          </p>
          <h1 className="text-3xl font-extrabold tracking-tight">{SECTION_TITLES[activeTab]}</h1>
        </div>
          <div className="relative">
            <Button
              variant="ghost"
              size="sm"
              onClick={async () => {
                const opening = !notificationOpen;
                setNotificationOpen(opening);
                if (opening) {
                  // Request permission if needed
                  if (isPaid && 'Notification' in window && Notification.permission === 'default') {
                    Notification.requestPermission();
                  }

                  // Mark all as read
                  const supabase = createBrowserSupabaseClient();
                  await supabase.from('notifications').update({ read: true }).eq('user_id', userId).eq('read', false);
                  setUnreadCount(0);
                  setNotifications(prev => prev.map(n => ({ ...n, read: true })));

                  // Highlight unread (new) for 5 seconds
                  const unreadIds = notifications.filter(n => !n.read).map(n => n.id);
                  setHighlightedIds(new Set(unreadIds));
                  setTimeout(() => setHighlightedIds(new Set()), 5000);

                  // Play sound if there were unread notifications
                  if (unreadIds.length > 0) {
                    try {
                      const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
                      audioContext.resume().then(() => {
                        const oscillator = audioContext.createOscillator();
                        const gainNode = audioContext.createGain();

                        oscillator.connect(gainNode);
                        gainNode.connect(audioContext.destination);

                        oscillator.type = 'triangle'; // Cash register ka-ching
                        oscillator.frequency.setValueAtTime(1500, audioContext.currentTime); // Sharp ding
                        oscillator.frequency.setValueAtTime(1200, audioContext.currentTime + 0.1); // Bell ring
                        oscillator.frequency.setValueAtTime(800, audioContext.currentTime + 0.3); // Sustain
                        oscillator.frequency.setValueAtTime(600, audioContext.currentTime + 0.6); // Tail
                        gainNode.gain.setValueAtTime(0.7, audioContext.currentTime); // Loud attack
                        gainNode.gain.exponentialRampToValueAtTime(0.1, audioContext.currentTime + 1.2); // Fade out

                        oscillator.start(audioContext.currentTime);
                        oscillator.stop(audioContext.currentTime + 1.2); // 1.2s duration
                      }).catch(err => console.warn('Audio resume failed:', err));
                    } catch (error) {
                      console.warn('Audio not supported:', error);
                    }
                  }
                }
              }}
              className="relative h-10 w-10 rounded-full border bg-white p-0 shadow-sm dark:bg-zinc-900"
              aria-label={unreadCount > 0 ? `Notifications, ${unreadCount} new` : "Notifications"}
            >
              <Bell className="h-5 w-5" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs rounded-full h-5 w-5 flex items-center justify-center">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </Button>
            {notificationOpen && (
              <div className="absolute right-0 z-50 mt-2 w-[min(20rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border bg-white shadow-xl dark:bg-zinc-900">
                <div className="p-4 border-b">
                  <h3 className="font-semibold">Notifications</h3>
                </div>
                <div className="max-h-64 overflow-y-auto">
                  {notifications.length === 0 ? (
                    <p className="p-4 text-gray-500">No notifications</p>
                  ) : (
                    notifications.map((notif) => (
                      <div
                        key={notif.id}
                        role={notif.type === 'low_stock' ? 'button' : undefined}
                        tabIndex={notif.type === 'low_stock' ? 0 : undefined}
                        onClick={notif.type === 'low_stock' ? () => { setNotificationOpen(false); handleTabChange('products'); } : undefined}
                        onKeyDown={notif.type === 'low_stock' ? (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setNotificationOpen(false); handleTabChange('products'); } } : undefined}
                        className={`p-3 border-b hover:bg-gray-50 ${notif.type === 'low_stock' ? 'cursor-pointer' : ''} ${highlightedIds.has(notif.id) ? 'bg-blue-50 border-l-4 border-l-blue-500' : ''}`}
                      >
                        <h4 className="font-medium">{notif.title}</h4>
                        <p className="text-sm text-gray-600">{notif.message}</p>
                        <p className="text-xs text-gray-400">{new Date(notif.created_at).toLocaleString()}</p>
                        {highlightedIds.has(notif.id) && <span className="text-xs text-blue-600 font-semibold">New</span>}
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
      </div>

      {!store ? (
        <div className="rounded-lg border border-red-200 bg-red-50 p-6 text-center dark:border-red-800 dark:bg-red-950">
          <h2 className="text-lg font-semibold text-red-800 dark:text-red-200">Store Not Found</h2>
          <p className="mt-2 text-red-700 dark:text-red-300">
            We couldn't find your store. This may be due to a registration issue.
            Please contact support for assistance.
          </p>
          <p className="mt-4 text-sm text-red-600 dark:text-red-400">
            Support: WhatsApp +6738824395 or email support@nodebn.com
          </p>
        </div>
      ) : (
        <>
        {(() => {
          const section = (key: Section, node: React.ReactNode) =>
            visited.has(key) ? (
              <section key={key} hidden={activeTab !== key} aria-label={SECTION_TITLES[key]}>
                {node}
              </section>
            ) : null;
          return (
            <div className="space-y-6">
              {section("orders", (
                <div className="space-y-4">
                  <LowStockCard storeId={store.id} onGo={() => handleTabChange('products')} />
                  <ColourCard
                    storeId={store.id}
                    storeName={store.name}
                    storeSlug={store.slug}
                    ownerId={userId}
                    themeColor={store.theme_color}
                  />
                  <VerifiedCard
                    storeId={store.id}
                    storeName={store.name}
                    storeSlug={store.slug}
                    verified={store.is_verified === true}
                    paid={!showsBranding(effectivePlan)}
                  />
                  <UpgradeMoment
                    storeId={store.id}
                    plan={effectivePlan}
                    ordersCount={ordersCount}
                    newestOrderAt={newestOrderAt}
                    counts={counts}
                    countsLoaded={countsLoaded}
                    onSeePlans={() => handleTabChange('upgrade')}
                  />
                  <FirstOrderChecklist
                    storeId={store.id}
                    storeName={store.name}
                    storeSlug={store.slug}
                    hasLogo={Boolean(store.logo_url)}
                    hasWhatsapp={Boolean(store.whatsapp_number?.trim())}
                    productsCount={productsCount}
                    activePayments={payments.filter((p) => p.is_active).length}
                    activeServices={services.filter((sv) => sv.is_active).length}
                    ordersCount={ordersCount}
                    onGo={(tab) => handleTabChange(tab)}
                  />
                  <OrderAlertsCard allowed={isPaid} />
                  <OrderManager storeId={store.id} />
                </div>
              ))}
              {section("products", (
                <ProductManager
                  storeId={store.id}
                  storeSlug={store.slug}
                  plan={subscription.plan}
                  initialProducts={products}
                  categories={categories}
                  subscription={clientSubscription || undefined}
                  productsCount={productsCount}
                  onCategoriesChange={() => {}}
                />
              ))}
              {section("sales", <SalesSummary storeId={store.id} allowed={salesAllowed} />)}
              {section("settings", (
                <div className="space-y-6">
                  <StoreSettingsForm store={store} ownerId={userId} />
                  <div id="order-dates" className="scroll-mt-4">
                    <OrderDatesCard scheduledProducts={products.filter((p) => p.enable_fulfilment_scheduling).length} />
                  </div>
                </div>
              ))}
              {section("categories", (
                <CategoryManager
                  storeId={store.id}
                  storeSlug={store.slug}
                  plan={store.plan}
                  initialCategories={categories}
                  onCategoriesChange={() => {}}
                  subscription={clientSubscription || undefined}
                />
              ))}
              {section("services", (
                <ServiceManager storeId={store.id} initialServices={services} subscription={clientSubscription || undefined} />
              ))}
              {section("promos", (
                <PromoManager storeId={store.id} initialPromos={promos} subscription={clientSubscription || undefined} />
              ))}
              {section("payments", (
                <PaymentManager storeId={store.id} initialPayments={payments} subscription={clientSubscription || undefined} />
              ))}
              {section("upgrade", (
                <UpgradeManager
                  subscription={clientSubscription || { plan: 'free', status: 'active' }}
                  storeSlug={store.slug}
                />
              ))}
            </div>
          );
        })()}

        {activeTab === 'products' && (
          <button
            type="button"
            onClick={() => window.dispatchEvent(new CustomEvent('nodebn:add-product'))}
            className="fixed right-4 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-orange-500 text-white shadow-[0_10px_24px_rgba(249,115,22,0.45)] transition active:scale-95"
            style={{ bottom: 'calc(env(safe-area-inset-bottom, 0px) + 92px)' }}
            aria-label="Add product"
          >
            <Plus className="h-7 w-7" strokeWidth={2.4} aria-hidden />
          </button>
        )}

        <BottomNav
          active={activeTab}
          onGo={handleTabChange}
          onMore={() => setMoreOpen((o) => !o)}
          moreOpen={moreOpen}
          newOrders={newOrderAlerts}
        />
        <MoreSheet
          open={moreOpen}
          onClose={closeMore}
          active={activeTab}
          onGo={handleTabChange}
          onOrderDates={openOrderDates}
          info={{
            categories: counts.categories || categories.length,
            services: counts.services || services.length,
            promos: counts.promos || promos.length,
            payments: payments.filter((p) => p.is_active).map((p) => (p.bank_name === 'Bank Islam Brunei Darussalam' ? 'BIBD' : p.bank_name === 'Cash Upon Delivery' ? 'Cash' : p.bank_name)).join(', '),
          }}
          plan={{
            name: `${getPlan(subscription.plan).name}${clientSubscription?.is_trial && subscription.plan !== 'free' ? ' trial' : ''} plan`,
            detail: subscription.plan === 'free'
              ? 'Upgrade for order alerts, sales summary and more'
              : clientSubscription?.end_date ? `Until ${formatPlanDate(clientSubscription.end_date)}` : 'Active',
            cta: subscription.plan === 'free' || clientSubscription?.is_trial ? 'Upgrade' : 'Manage',
          }}
          storeSlug={store.slug}
          email={userEmail}
        />
        </>
      )}


    </div>
  );
}

const DashboardClientMemo = memo(DashboardClientComponent);

/**
 * Exported as a plain component (not the memo object) so router.refresh()
 * after a save keeps the dashboard's state (open tab, forms, scroll) instead
 * of rebuilding the whole dashboard.
 */
export function DashboardClient(props: Props) {
  return <DashboardClientMemo {...props} />;
}
