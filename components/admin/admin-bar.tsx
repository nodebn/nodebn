"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Download, LogOut, Share } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createBrowserSupabaseClient } from "@/lib/supabase/browser";

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

/**
 * Top of the admin page: install it as its own "NodeBN Admin" app, and sign
 * out (for a shared or lost phone). Installing only saves a shortcut with the
 * admin icon; every visit still checks the login and admin list on the server.
 */
export function AdminBar() {
  const router = useRouter();
  const [installEvent, setInstallEvent] = useState<InstallEvent | null>(null);
  const [standalone, setStandalone] = useState(true);
  const [ios, setIos] = useState(false);
  const [showIosHelp, setShowIosHelp] = useState(false);

  useEffect(() => {
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
    setStandalone(
      window.matchMedia("(display-mode: standalone)").matches ||
        (navigator as Navigator & { standalone?: boolean }).standalone === true,
    );
    const ua = navigator.userAgent;
    setIos(/iPhone|iPad|iPod/.test(ua) || (ua.includes("Mac") && navigator.maxTouchPoints > 1));
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setInstallEvent(e as InstallEvent);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);

  const signOut = async () => {
    await createBrowserSupabaseClient().auth.signOut();
    router.replace("/login?next=/admin");
    router.refresh();
  };

  const canInstall = !standalone && (installEvent || ios);

  return (
    <div className="mb-4">
      <div className="flex items-center justify-between gap-2">
        <span className="rounded-full bg-neutral-900 px-3 py-1 text-xs font-semibold text-white dark:bg-neutral-100 dark:text-neutral-900">
          NodeBN Admin
        </span>
        <div className="flex gap-2">
          {canInstall && (
            <Button
              size="sm"
              variant="outline"
              onClick={async () => {
                if (installEvent) {
                  await installEvent.prompt();
                  setInstallEvent(null);
                } else {
                  setShowIosHelp((v) => !v);
                }
              }}
            >
              <Download className="mr-1 h-4 w-4" /> Install app
            </Button>
          )}
          <Button size="sm" variant="outline" onClick={signOut}>
            <LogOut className="mr-1 h-4 w-4" /> Sign out
          </Button>
        </div>
      </div>
      {showIosHelp && (
        <p className="mt-2 rounded-md border bg-muted/40 p-2 text-sm">
          In <strong>Safari</strong>, tap <Share className="inline h-4 w-4 -translate-y-0.5" aria-label="Share" /> then{" "}
          <strong>Add to Home Screen</strong>. It appears as <strong>NodeBN Admin</strong> with an orange ADMIN icon.
        </p>
      )}
    </div>
  );
}
