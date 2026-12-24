"use client";

import { useState } from "react";
import { MailCheck } from "lucide-react";

/** Reminder for sellers who haven't clicked the link in their sign-up email yet. */
export function VerifyEmailBanner({ email }: { email: string }) {
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [note, setNote] = useState<string | null>(null);
  const resend = async () => {
    setState("sending");
    const res = await fetch("/api/seller-register/resend", { method: "POST" }).catch(() => null);
    const data = res ? await res.json().catch(() => ({})) : {};
    if (res?.ok) {
      setState("sent");
      setNote(data.alreadyVerified ? "Your email is already verified. Refresh the page." : `Sent! Check ${email} (and your spam folder).`);
    } else {
      setState("error");
      setNote(data.error || "Could not send. Please try again.");
    }
  };
  return (
    <div className="flex items-start gap-3 rounded-2xl border border-sky-200 bg-sky-50 p-4 dark:border-sky-900 dark:bg-sky-950/40">
      <MailCheck className="mt-0.5 size-5 shrink-0 text-sky-700 dark:text-sky-300" aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="font-semibold text-sky-950 dark:text-sky-100">Please verify your email</p>
        <p className="mt-0.5 text-sm text-sky-900/80 dark:text-sky-200/80">
          We sent a link to <b>{email}</b>. It helps keep your store safe and lets us reach you about your orders and plan.
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => void resend()}
            disabled={state === "sending" || state === "sent"}
            className="inline-flex h-9 items-center rounded-lg bg-sky-700 px-3 text-sm font-semibold text-white disabled:opacity-60"
          >
            {state === "sending" ? "Sending…" : state === "sent" ? "Sent ✓" : "Resend email"}
          </button>
          {note ? <span className="text-xs text-sky-900/80 dark:text-sky-200/80">{note}</span> : null}
        </div>
      </div>
    </div>
  );
}
