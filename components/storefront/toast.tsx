"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Info } from "lucide-react";

const EVENT = "nodebn:toast";
type ToastMsg = { id: number; text: string; tone: "ok" | "info" };

/** Small message at the bottom of the screen; never blocks the page. */
export function toast(text: string, tone: ToastMsg["tone"] = "ok") {
  window.dispatchEvent(new CustomEvent(EVENT, { detail: { text, tone } }));
}

export function Toaster() {
  const [msg, setMsg] = useState<ToastMsg | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => {
    const on = (e: Event) => {
      const d = (e as CustomEvent<{ text: string; tone: ToastMsg["tone"] }>).detail;
      setMsg({ id: Date.now(), text: d.text, tone: d.tone });
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setMsg(null), 2200);
    };
    window.addEventListener(EVENT, on);
    return () => {
      window.removeEventListener(EVENT, on);
      clearTimeout(timer.current);
    };
  }, []);
  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 top-[calc(env(safe-area-inset-top)+4.25rem)] z-[70] flex justify-center px-4">
      {msg ? (
        <div
          key={msg.id}
          className="flex max-w-sm items-center gap-2 rounded-full bg-zinc-900/95 px-4 py-2.5 text-sm font-medium text-white shadow-xl shadow-black/20 animate-in fade-in slide-in-from-top-2 duration-200"
        >
          {msg.tone === "ok" ? (
            <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-emerald-500"><Check className="size-3.5" /></span>
          ) : (
            <Info className="size-4 shrink-0 text-amber-300" />
          )}
          <span className="line-clamp-2">{msg.text}</span>
        </div>
      ) : null}
    </div>
  );
}
