"use client";

import { OrderAlertsCard } from "@/components/dashboard/order-alerts-card";
import { daysUntil, effectivePlanId, formatLimit, formatPlanDate, getPlan, hasOrderAlerts, hasSalesSummary, planLimits } from "@/lib/plans";
import { SalesSummary } from "@/components/dashboard/sales-summary";
import { FirstOrderChecklist } from "@/components/dashboard/first-order-checklist";
import { UpgradeMoment } from "@/components/dashboard/upgrade-moment";
import { OrderDatesCard } from "@/components/dashboard/order-dates-card";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, memo } from "react";

import { BRAND_NAME } from "@/lib/brand";
import { createBrowserSupabaseClient } from "@/lib/supabase/browser";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
import { AuthStatus } from "@/components/auth-status";
import { Bell } from "lucide-react";

// Simple loading component for tab content
const TabLoading = memo(() => (
  <div className="flex items-center justify-center py-12">
    <div className="flex items-center space-x-3">
      <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600"></div>
      <span className="text-muted-foreground">Loading...</span>
    </div>
  </div>
));

TabLoading.displayName = "TabLoading";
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
  const router = useRouter();
  const searchParams = useSearchParams();
  const [activeTab, setActiveTab] = useState(() => searchParams.get("tab") || "settings");

  const [tabStates, setTabStates] = useState<Record<string, 'idle' | 'loading' | 'success' | 'error'>>({
    settings: 'idle',
    categories: 'idle',
    products: 'idle',
    orders: 'idle',
    services: 'idle',
    promos: 'idle',
    payments: 'idle',
    upgrade: 'idle',
    sales: 'idle',
  });

  const handleTabChange = useCallback((value: string) => {
    if (activeTab === value) return; // Don't switch to same tab

    // Set loading state for new tab
    setTabStates(prev => ({ ...prev, [value]: 'loading' }));

    // Switch tab
    setActiveTab(value);
    router.push(`?tab=${value}`);

    // Simulate loading completion (in real app, this would be based on actual data loading)
    setTimeout(() => {
      setTabStates(prev => ({ ...prev, [value]: 'success' }));
      // Reset to idle after success animation
      setTimeout(() => {
        setTabStates(prev => ({ ...prev, [value]: 'idle' }));
      }, 2000);
    }, 600); // Simulate 600ms loading time
  }, [activeTab, router]);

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
    const handleUpgradeNavigation = () => {
      router.push('?tab=upgrade');
    };
    window.addEventListener('navigate-to-upgrade', handleUpgradeNavigation);

    return () => {
      window.removeEventListener('navigate-to-upgrade', handleUpgradeNavigation);
    };
  }, [store?.id, router]);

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

  return (
    <div className="space-y-6">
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
                {limitExceeded.services && <li>• Services: {counts.services} of {formatLimit(limits.services)} (remove {counts.services - limits.services} or upgrade)</li>}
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

      <div>
        <h1 className="text-2xl font-bold tracking-tight">
          {BRAND_NAME}{" "}
          <span className="font-semibold text-muted-foreground">Dashboard</span>
        </h1>
        <p className="text-sm text-muted-foreground">
          Signed in as {userEmail || "—"}
        </p>
        <div className="flex items-center gap-4">
          <AuthStatus />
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
              className="relative"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs rounded-full h-5 w-5 flex items-center justify-center">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </Button>
            {notificationOpen && (
              <div className="absolute right-0 mt-2 w-80 bg-white border rounded-lg shadow-lg z-50">
                <div className="p-4 border-b">
                  <h3 className="font-semibold">Notifications</h3>
                </div>
                <div className="max-h-64 overflow-y-auto">
                  {notifications.length === 0 ? (
                    <p className="p-4 text-gray-500">No notifications</p>
                  ) : (
                    notifications.map((notif) => (
                      <div key={notif.id} className={`p-3 border-b hover:bg-gray-50 ${highlightedIds.has(notif.id) ? 'bg-blue-50 border-l-4 border-l-blue-500' : ''}`}>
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
        {clientSubscription && (
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
            <p className="text-sm text-muted-foreground">
              Plan: <span className="font-medium text-foreground">
                {getPlan(clientSubscription.plan).name}{clientSubscription.is_trial && clientSubscription.plan !== 'free' ? ' trial' : ''}
              </span>
              {clientSubscription.plan !== 'free' && clientSubscription.end_date ? (
                <span className="text-muted-foreground"> · until {formatPlanDate(clientSubscription.end_date)}</span>
              ) : null}
              <span className={`ml-2 px-2 py-0.5 text-xs rounded-full ${
                clientSubscription.status === 'active'
                  ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200'
                  : 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200'
              }`}>
                {clientSubscription.status}
              </span>
            </p>
            {(clientSubscription.plan !== 'business' || clientSubscription.is_trial) && (
              <Button
                variant="outline"
                size="sm"
                className="h-7 px-3 text-xs border-blue-200 text-blue-700 hover:bg-blue-50 hover:border-blue-300 hover:scale-105 active:scale-95 transition-all duration-75 dark:border-blue-800 dark:text-blue-300 dark:hover:bg-blue-950"
                onClick={() => router.push('?tab=upgrade')}
              >
                <span>🚀</span>
                Upgrade
              </Button>
            )}
          </div>
        )}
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
        <UpgradeMoment
          storeId={store.id}
          plan={effectivePlan}
          ordersCount={ordersCount}
          newestOrderAt={newestOrderAt}
          counts={counts}
          countsLoaded={countsLoaded}
          onSeePlans={() => {
            handleTabChange('upgrade');
            document.querySelector('[role="tablist"]')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }}
        />
        <FirstOrderChecklist
          storeId={store.id}
          storeName={store.name}
          storeSlug={store.slug}
          hasLogo={Boolean(store.logo_url)}
          hasWhatsapp={Boolean(store.whatsapp_number?.trim())}
          productsCount={productsCount}
          activePayments={payments.filter((p) => p.is_active).length}
          ordersCount={ordersCount}
          onGo={(tab) => {
            handleTabChange(tab);
            document.querySelector('[role="tablist"]')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }}
        />
        <OrderAlertsCard allowed={isPaid} />
        <Tabs value={activeTab} onValueChange={handleTabChange} className="w-full" style={{ contain: 'layout' }}>
          <TabsList className="grid h-auto w-full max-w-4xl grid-cols-2 gap-1 p-1 sm:flex sm:flex-wrap sm:overflow-x-auto sm:scrollbar-hide lg:grid-cols-none lg:flex-nowrap">
            <TabsTrigger
              value="settings"
              className={`text-xs sm:text-sm transition-all duration-200 hover:bg-muted/50 active:scale-95 relative ${
                tabStates.settings === 'loading' ? 'border-blue-500 animate-pulse' :
                tabStates.settings === 'success' ? 'border-green-500' :
                tabStates.settings === 'error' ? 'border-red-500' : ''
              }`}
            >
              Store settings
              {tabStates.settings === 'loading' && <span className="ml-1 text-blue-500">⟳</span>}
              {tabStates.settings === 'success' && <span className="ml-1 text-green-500">✓</span>}
              {tabStates.settings === 'error' && <span className="ml-1 text-red-500">⚠</span>}
            </TabsTrigger>

            <TabsTrigger
              value="categories"
              className={`text-xs sm:text-sm transition-all duration-200 hover:bg-muted/50 active:scale-95 relative ${
                tabStates.categories === 'loading' ? 'border-blue-500 animate-pulse' :
                tabStates.categories === 'success' ? 'border-green-500' :
                tabStates.categories === 'error' ? 'border-red-500' : ''
              }`}
            >
              Categories
              {tabStates.categories === 'loading' && <span className="ml-1 text-blue-500">⟳</span>}
              {tabStates.categories === 'success' && <span className="ml-1 text-green-500">✓</span>}
              {tabStates.categories === 'error' && <span className="ml-1 text-red-500">⚠</span>}
            </TabsTrigger>

            <TabsTrigger
              value="products"
              className={`text-xs sm:text-sm transition-all duration-200 hover:bg-muted/50 active:scale-95 relative ${
                tabStates.products === 'loading' ? 'border-blue-500 animate-pulse' :
                tabStates.products === 'success' ? 'border-green-500' :
                tabStates.products === 'error' ? 'border-red-500' : ''
              }`}
            >
              Products
              {tabStates.products === 'loading' && <span className="ml-1 text-blue-500">⟳</span>}
              {tabStates.products === 'success' && <span className="ml-1 text-green-500">✓</span>}
              {tabStates.products === 'error' && <span className="ml-1 text-red-500">⚠</span>}
            </TabsTrigger>

            <TabsTrigger
              value="orders"
              className={`text-xs sm:text-sm transition-all duration-200 hover:bg-muted/50 active:scale-95 relative ${
                tabStates.orders === 'loading' ? 'border-blue-500 animate-pulse' :
                tabStates.orders === 'success' ? 'border-green-500' :
                tabStates.orders === 'error' ? 'border-red-500' : ''
              }`}
            >
              Orders
              {tabStates.orders === 'loading' && <span className="ml-1 text-blue-500">⟳</span>}
              {tabStates.orders === 'success' && <span className="ml-1 text-green-500">✓</span>}
              {tabStates.orders === 'error' && <span className="ml-1 text-red-500">⚠</span>}
            </TabsTrigger>

            <TabsTrigger
              value="services"
              className={`text-xs sm:text-sm transition-all duration-200 hover:bg-muted/50 active:scale-95 relative ${
                tabStates.services === 'loading' ? 'border-blue-500 animate-pulse' :
                tabStates.services === 'success' ? 'border-green-500' :
                tabStates.services === 'error' ? 'border-red-500' : ''
              }`}
            >
              Services
              {tabStates.services === 'loading' && <span className="ml-1 text-blue-500">⟳</span>}
              {tabStates.services === 'success' && <span className="ml-1 text-green-500">✓</span>}
              {tabStates.services === 'error' && <span className="ml-1 text-red-500">⚠</span>}
            </TabsTrigger>

            <TabsTrigger
              value="promos"
              className={`text-xs sm:text-sm transition-all duration-200 hover:bg-muted/50 active:scale-95 relative ${
                tabStates.promos === 'loading' ? 'border-blue-500 animate-pulse' :
                tabStates.promos === 'success' ? 'border-green-500' :
                tabStates.promos === 'error' ? 'border-red-500' : ''
              }`}
            >
              Promos
              {tabStates.promos === 'loading' && <span className="ml-1 text-blue-500">⟳</span>}
              {tabStates.promos === 'success' && <span className="ml-1 text-green-500">✓</span>}
              {tabStates.promos === 'error' && <span className="ml-1 text-red-500">⚠</span>}
            </TabsTrigger>

            <TabsTrigger
              value="payments"
              className={`text-xs sm:text-sm transition-all duration-200 hover:bg-muted/50 active:scale-95 relative ${
                tabStates.payments === 'loading' ? 'border-blue-500 animate-pulse' :
                tabStates.payments === 'success' ? 'border-green-500' :
                tabStates.payments === 'error' ? 'border-red-500' : ''
              }`}
            >
              Payments
              {tabStates.payments === 'loading' && <span className="ml-1 text-blue-500">⟳</span>}
              {tabStates.payments === 'success' && <span className="ml-1 text-green-500">✓</span>}
              {tabStates.payments === 'error' && <span className="ml-1 text-red-500">⚠</span>}
            </TabsTrigger>

            <TabsTrigger
              value="sales"
              className="text-xs sm:text-sm transition-all duration-200 hover:bg-muted/50 active:scale-95 relative"
            >
              Sales{salesAllowed ? '' : ' 🔒'}
            </TabsTrigger>

            <TabsTrigger
              value="upgrade"
              className={`text-xs sm:text-sm col-span-2 sm:col-span-1 transition-all duration-200 hover:bg-muted/50 active:scale-95 relative ${
                tabStates.upgrade === 'loading' ? 'border-blue-500 animate-pulse' :
                tabStates.upgrade === 'success' ? 'border-green-500' :
                tabStates.upgrade === 'error' ? 'border-red-500' : ''
              }`}
            >
              Upgrade Plan
              {tabStates.upgrade === 'loading' && <span className="ml-1 text-blue-500">⟳</span>}
              {tabStates.upgrade === 'success' && <span className="ml-1 text-green-500">✓</span>}
              {tabStates.upgrade === 'error' && <span className="ml-1 text-red-500">⚠</span>}
            </TabsTrigger>
          </TabsList>
          <TabsContent value="settings" className="mt-6 animate-in fade-in-0 slide-in-from-bottom-2 duration-300">
            {tabStates.settings === 'loading' ? <TabLoading /> : (
              <div className="space-y-6">
                <StoreSettingsForm store={store} ownerId={userId} />
                <OrderDatesCard scheduledProducts={products.filter((p) => p.enable_fulfilment_scheduling).length} />
              </div>
            )}
          </TabsContent>
          <TabsContent value="categories" className="mt-6 animate-in fade-in-0 slide-in-from-bottom-2 duration-300">
            {tabStates.categories === 'loading' ? <TabLoading /> : (
              <CategoryManager
                storeId={store.id}
                storeSlug={store.slug}
                plan={store.plan}
                initialCategories={categories}
                onCategoriesChange={() => {}}
                subscription={clientSubscription || undefined}
              />
            )}
          </TabsContent>
          <TabsContent value="products" className="mt-6 animate-in fade-in-0 slide-in-from-bottom-2 duration-300">
            {tabStates.products === 'loading' ? <TabLoading /> : (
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
            )}
           </TabsContent>
           <TabsContent value="orders" className="mt-6 animate-in fade-in-0 slide-in-from-bottom-2 duration-300">
             {tabStates.orders === 'loading' ? <TabLoading /> : (
               <>
                 {console.log('🔄 Rendering OrderManager for store:', store)}
                 <OrderManager storeId={store.id} />
               </>
             )}
           </TabsContent>
           <TabsContent value="services" className="mt-6 animate-in fade-in-0 slide-in-from-bottom-2 duration-300">
            {tabStates.services === 'loading' ? <TabLoading /> : (
              <ServiceManager
                storeId={store.id}
                initialServices={services}
                subscription={clientSubscription || undefined}
              />
            )}
          </TabsContent>
          <TabsContent value="promos" className="mt-6 animate-in fade-in-0 slide-in-from-bottom-2 duration-300">
            {tabStates.promos === 'loading' ? <TabLoading /> : (
              <PromoManager
                storeId={store.id}
                initialPromos={promos}
                subscription={clientSubscription || undefined}
              />
            )}
          </TabsContent>
          <TabsContent value="payments" className="mt-6 animate-in fade-in-0 slide-in-from-bottom-2 duration-300">
            {tabStates.payments === 'loading' ? <TabLoading /> : (
              <PaymentManager
                storeId={store.id}
                initialPayments={payments}
                subscription={clientSubscription || undefined}
              />
            )}
          </TabsContent>
          <TabsContent value="sales" className="mt-6 animate-in fade-in-0 slide-in-from-bottom-2 duration-300">
            {activeTab === 'sales' ? <SalesSummary storeId={store.id} allowed={salesAllowed} /> : null}
          </TabsContent>
          <TabsContent value="upgrade" className="mt-6 animate-in fade-in-0 slide-in-from-bottom-2 duration-300">
            {tabStates.upgrade === 'loading' ? <TabLoading /> : (
              <UpgradeManager
                subscription={clientSubscription || { plan: 'free', status: 'active' }}
                storeSlug={store.slug}
              />
            )}
          </TabsContent>
        </Tabs>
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
